import { seedZeroPoints } from '../domain/records'
import { meta } from './workspace'
import type { Item, State, ZeroPoint } from './types'

const key = meta.slug + ':workspace:v1'
const legacyKey = meta.slug + ':workspace:v0'

function normalizeItems(items: unknown): Item[] {
  if (!Array.isArray(items)) return []
  return items.filter((item): item is Item => Boolean(item) && typeof item === 'object')
    .map(item => ({ ...item, values: { ...item.values, staff: item.values?.staff ?? '北滩尺' } }))
}

function normalizeZeros(zeroPoints: unknown): ZeroPoint[] {
  if (!Array.isArray(zeroPoints)) return structuredClone(seedZeroPoints)
  return zeroPoints.filter((zero): zero is ZeroPoint => Boolean(zero) && typeof zero === 'object')
}

function parse(raw: string | null): State | undefined {
  try {
    const data = JSON.parse(raw ?? 'null')
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
    if (!['operator', 'reviewer', 'reader'].includes(data.role)) return
    const runs = (data.runs as State['runs']).map(run => ({ ...run, datums: Array.isArray(run.datums) ? run.datums : [] }))
    return { ...data, items: normalizeItems(data.items), zeroPoints: normalizeZeros(data.zeroPoints), runs }
  } catch {
    return undefined
  }
}

export function readState(): State | undefined {
  return parse(localStorage.getItem(key)) ?? parse(localStorage.getItem(legacyKey))
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
