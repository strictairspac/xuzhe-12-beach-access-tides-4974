import type { Item, PlotBreak, ZeroPoint } from '../core/types'
import { clockLabel } from '../core/time'
import type { Sample } from './intervals'

export type RecordState = {
  status: 'ready' | 'kept' | 'missing-zero' | 'conflict' | 'rejected' | 'duplicate' | 'excluded'
  label: string
  pending: boolean
  conflict: boolean
}

export type PendingReading = { itemId: string; name: string; time: number; reason: string }

export type DatumSample = Sample & {
  itemId: string
  staff: string
  zeroId: string
  zeroFrom: number
  offset: number
}

export type Prepared = {
  samples: DatumSample[]
  runs: DatumSample[][]
  pending: PendingReading[]
  breaks: PlotBreak[]
  states: Map<string, RecordState>
}

/** 按测量时刻找潮尺的零点：同一潮尺取生效起点最晚的一条有效零点。 */
export function zeroFor(zeroPoints: ZeroPoint[], staff: string, time: number): ZeroPoint | undefined {
  let found: ZeroPoint | undefined
  for (const zero of zeroPoints) {
    if (zero.staff !== staff) continue
    if (zero.from <= time && time <= zero.to && (!found || zero.from > found.from)) found = zero
  }
  return found
}

/** 输入时段允许倒着填，保存前整理成先后顺序。 */
export function normalizeZeroRange(from: number, to: number) {
  return from <= to ? { from, to } : { from: to, to: from }
}

type Member = { item: Item; time: number; height: number; staff: string; zero?: ZeroPoint }

const sameLevel = (left: number, right: number) => Math.abs(left - right) < 1e-9

/** 把原始读数按零点换算到桥面基准，并整理成可插值的样点、待核项和断开位置。 */
export function prepare(items: Item[], zeroPoints: ZeroPoint[]): Prepared {
  const states = new Map<string, RecordState>()
  const groups = new Map<string, Member[]>()

  for (const item of items) {
    const time = Number(item.values.minute)
    const height = Number(item.values.height)
    const staff = String(item.values.staff ?? '')
    if (!Number.isFinite(time) || time < 0 || !Number.isFinite(height) || !staff) {
      states.set(item.id, { status: 'excluded', label: '读数不完整，未参与演算', pending: false, conflict: false })
      continue
    }
    if (item.review?.status === 'rejected') {
      states.set(item.id, { status: 'rejected', label: '已核定剔除', pending: false, conflict: false })
      continue
    }
    const key = staff + '|' + time
    const zero = zeroFor(zeroPoints, staff, time)
    groups.set(key, [...(groups.get(key) ?? []), { item, time, height, staff, zero }])
  }

  const samples: DatumSample[] = []
  const pending: PendingReading[] = []
  const breaks: PlotBreak[] = []

  for (const group of groups.values()) {
    const kept = group.filter(member => member.item.review?.status === 'kept')
    const levels = group.map(member => member.height)
    const distinct = !levels.every(level => sameLevel(level, levels[0]))
    let chosen: Member
    if (distinct && kept.length > 1) {
      // 两笔同刻不同值都被核定保留，仍无法判定，继续待核。
      for (const member of kept) {
        const reason = `第 ${clockLabel(member.time)} 同尺同刻两笔读数均被核定保留，仍需核对`
        states.set(member.item.id, { status: 'conflict', label: '同刻两笔均在保留，待核对', pending: true, conflict: true })
        pending.push({ itemId: member.item.id, name: member.item.name, time: member.time, reason })
      }
      const at = group[0].time
      const id = `break-conflict-${at}`
      if (!breaks.some(item => item.id === id)) breaks.push({
        id, title: '同尺同刻待核对', label: clockLabel(at),
        reason: `${clockLabel(at)} 同尺同刻两笔读数均被保留，核清前断开。`, time: at, tone: 'warn',
      })
      continue
    }
    if (distinct && kept.length !== 1) {
      // 同尺同刻数值不同：两笔都留下待核对，不进入插值。
      for (const member of group) {
        const reason = `第 ${member.time} 分钟同尺同刻读数不一致，待核对`
        states.set(member.item.id, { status: 'conflict', label: '同尺同刻读数不一致，待核对', pending: true, conflict: true })
        pending.push({ itemId: member.item.id, name: member.item.name, time: member.time, reason })
      }
      const at = group[0].time
      const id = `break-conflict-${at}`
      if (!breaks.some(item => item.id === id)) breaks.push({
        id, title: '同尺同刻待核对', label: clockLabel(at),
        reason: `第 ${at} 分钟同尺同刻有两笔不同读数，核清前断开。`, time: at, tone: 'warn',
      })
      continue
    }
    if (distinct) {
      chosen = kept[0]
      for (const member of group) {
        if (member === chosen) continue
        states.set(member.item.id, { status: 'excluded', label: '同刻冲突的另一读数，已按核定剔除', pending: false, conflict: true })
      }
    } else {
      chosen = kept[0] ?? group[0]
      for (const member of group) {
        if (member === chosen) continue
        states.set(member.item.id, { status: 'duplicate', label: '同刻重复读数，已合并', pending: false, conflict: false })
      }
    }

    if (!chosen.zero) {
      const reason = `第 ${clockLabel(chosen.time)} 读数缺零点，待补登后参与演算`
      states.set(chosen.item.id, { status: 'missing-zero', label: '读数缺零点，待补登', pending: true, conflict: false })
      pending.push({ itemId: chosen.item.id, name: chosen.item.name, time: chosen.time, reason })
      const at = chosen.time
      const id = `break-zero-${at}`
      const existing = breaks.find(item => item.id === id)
      if (existing) existing.reason = `${existing.reason.replace(/。$/, '')}；${chosen.item.name} 缺零点。`
      else breaks.push({
        id, title: '读数缺零点', label: clockLabel(at),
        reason: `${chosen.item.name}在 ${clockLabel(at)} 缺零点，补登前断开。`, time: at, tone: 'warn',
      })
      continue
    }

    if (!states.has(chosen.item.id)) {
      states.set(chosen.item.id, {
        status: chosen.item.review?.status === 'kept' ? 'kept' : 'ready',
        label: chosen.item.review?.status === 'kept' ? '已核定保留' : '可参与演算',
        pending: false, conflict: false,
      })
    }
    samples.push({
      time: chosen.time,
      level: chosen.height + chosen.zero.offset,
      itemId: chosen.item.id,
      staff: chosen.staff,
      zeroId: chosen.zero.id,
      zeroFrom: chosen.zero.from,
      offset: chosen.zero.offset,
    })
  }

  samples.sort((left, right) => left.time - right.time)

  // 不同潮尺落在同一时刻时只取较高值，避免同一时刻出现两个样点。
  const merged: DatumSample[] = []
  for (const sample of samples) {
    const previous = merged.at(-1)
    if (!previous || previous.time !== sample.time) {
      merged.push(sample)
      continue
    }
    const chosen = sample.level >= previous.level ? sample : previous
    const dropped = sample.level >= previous.level ? previous : sample
    if (!states.has(dropped.itemId)) {
      states.set(dropped.itemId, { status: 'duplicate', label: '同刻另一潮尺的读数，按较高值取用', pending: false, conflict: false })
    }
    merged[merged.length - 1] = chosen
  }

  // 同一潮尺相邻样点跨越零点切换时断开，两侧不连算。
  for (let index = 1; index < merged.length; index++) {
    const left = merged[index - 1]
    const right = merged[index]
    if (left.staff !== right.staff || left.zeroId === right.zeroId) continue
    const at = right.zeroFrom > left.time && right.zeroFrom <= right.time ? right.zeroFrom : right.time
    const signed = right.offset > 0 ? '+' + right.offset : String(right.offset)
    breaks.push({
      id: `break-switch-${right.staff}-${at}`,
      title: '零点切换',
      label: clockLabel(at),
      reason: `${right.staff}零点于 ${clockLabel(at)} 起切换（换算 ${signed} cm），两侧读数不连算。`,
      time: at,
      tone: 'warn',
    })
  }

  breaks.sort((left, right) => left.time - right.time)
  const barriers = breaks.map(item => item.time)
  const runs: DatumSample[][] = []
  let current: DatumSample[] = []
  for (const sample of merged) {
    const previous = current.at(-1)
    if (previous && barriers.some(time => time > previous.time && time <= sample.time)) {
      runs.push(current)
      current = [sample]
    } else current.push(sample)
  }
  if (current.length) runs.push(current)

  return { samples: merged, runs, pending, breaks, states }
}

export function audit(items: Item[], zeroPoints: ZeroPoint[]) {
  return prepare(items, zeroPoints).states
}
