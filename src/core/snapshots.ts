import { evaluate } from '../domain/analysis'
import { clockLabel } from './time'
import type { Item, Parameters, Snapshot, ZeroPoint } from './types'

export function createSnapshot(items: Item[], values: Parameters, scenario: string, zeroPoints: ZeroPoint[]): Snapshot {
  const inputs = items.map(item => item.name + ' · ' + item.id)
  const datums = zeroPoints.map(zero => `${zero.staff} ${clockLabel(zero.from)}–${clockLabel(zero.to)} · 换算 ${zero.offset > 0 ? '+' + zero.offset : zero.offset} cm · ${zero.id}`)
  const parameters = { ...values }
  return {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    scenario, parameters, inputs, datums,
    result: evaluate(items, parameters, zeroPoints)
  }
}
