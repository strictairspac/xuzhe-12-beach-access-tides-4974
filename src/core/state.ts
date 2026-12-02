import { fields, seedRecords, seedZeroPoints, zeroFields } from '../domain/records'
import { controls } from '../domain/controls'
import { normalizeZeroRange, zeroFor } from '../domain/datums'
import { readState, writeState } from './storage'
import { createSnapshot } from './snapshots'
import { validateFields } from './validation'
import { clockLabel } from './time'
import type { Item, Parameters, Role, State, ZeroDraft, ZeroPoint } from './types'

function zeroId(zeroPoints: ZeroPoint[], staff: string) {
  const used = new Set(zeroPoints.map(zero => zero.id))
  let index = zeroPoints.length + 1
  let id: string
  const prefix = staff.slice(0, 2) || 'Z'
  do {
    id = `${prefix}-${String(index).padStart(2, '0')}`
    index += 1
  } while (used.has(id))
  return id
}

function overlapError(zeroPoints: ZeroPoint[], next: ZeroPoint) {
  const range = normalizeZeroRange(Number(next.from), Number(next.to))
  for (const zero of zeroPoints) {
    if (zero.id === next.id || zero.staff !== next.staff) continue
    const other = normalizeZeroRange(zero.from, zero.to)
    // 时段相接（前一段的失效时刻等于后一段的生效时刻）不算重叠。
    if (range.from < other.to && other.from < range.to) {
      return `${next.staff}的零点 ${clockLabel(range.from)}–${clockLabel(range.to)} 与 ${zero.id}（${clockLabel(other.from)}–${clockLabel(other.to)}）重叠，请调整生效时段。`
    }
  }
  return ''
}

export function createWorkspace() {
  let current: State = readState() ?? { items: structuredClone(seedRecords), zeroPoints: structuredClone(seedZeroPoints), runs: [], handoffs: [], role: 'operator' }
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可录入和修改原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) {
        // 同一笔读数重试不新增：同尺、同刻、同值视为同一笔。
        const retry = current.items.find(existing =>
          existing.values.minute === item.values.minute &&
          existing.values.staff === item.values.staff &&
          existing.values.height === item.values.height)
        if (retry) return ''
        return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      }
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可录入和修改原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    saveZero(source: ZeroDraft) {
      if (current.role !== 'operator') return '当前身份仅可登记潮尺零点。'
      for (const field of zeroFields) {
        const raw = source[field.key as keyof ZeroDraft]
        if (typeof raw === 'string' && !raw.trim()) return '请填写' + field.label + '。'
      }
      const zero = { ...source, staff: String(source.staff).trim(), note: source.note.trim(), from: Number(source.from), to: Number(source.to), offset: Number(source.offset) }
      const error = validateFields(zeroFields, { staff: zero.staff, from: zero.from, to: zero.to, offset: zero.offset })
      if (error) return error
      const range = normalizeZeroRange(zero.from, zero.to)
      if (range.from === range.to) return '零点生效与失效时刻需覆盖一段时段。'
      const overlap = overlapError(current.zeroPoints, { ...zero, ...range, id: zero.id })
      if (overlap) return overlap
      const next: ZeroPoint = { ...zero, ...range }
      if (!zero.id) return commit({ ...current, zeroPoints: [...current.zeroPoints, { ...next, id: zeroId(current.zeroPoints, zero.staff) }] })
      return commit({ ...current, zeroPoints: current.zeroPoints.map(existing => existing.id === zero.id ? next : existing) })
    },
    removeZero(id: string) {
      if (current.role !== 'operator') return '当前身份仅可登记潮尺零点。'
      const zero = current.zeroPoints.find(item => item.id === id)
      if (!zero) return '这条零点已经不存在。'
      const used = current.items.some(item => {
        const time = Number(item.values.minute)
        const staff = String(item.values.staff ?? '')
        return staff === zero.staff && zeroFor(current.zeroPoints, staff, time)?.id === id
      })
      if (used) return '这条零点仍覆盖现有读数，请先补登替代零点或调整读数时刻。'
      return commit({ ...current, zeroPoints: current.zeroPoints.filter(item => item.id !== id) })
    },
    review(id: string, status: 'kept' | 'rejected', note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后核对读数。'
      const item = current.items.find(row => row.id === id)
      if (!item) return '这条读数已经不存在。'
      if (!note.trim()) return '请填写核对说明。'
      const review = { status, at: new Date().toISOString(), note: note.trim() }
      return commit({ ...current, items: current.items.map(row => row.id === id ? { ...row, review } : row) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run = createSnapshot(items, parameters, scenario, current.zeroPoints)
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      if (!current.runs.some(run => run.id === runId)) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
  }
}

export const workspace = createWorkspace()
