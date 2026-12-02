import type { Finding, Item, Parameters, PlotBreak, Result, ZeroPoint } from '../core/types'
import { clockLabel } from '../core/time'
import { prepare } from './datums'
import { below, gaps } from './intervals'

const safe = (value: unknown) => Math.max(0, Number(value) || 0)

export function evaluate(items: Item[], config: Parameters, zeroPoints: ZeroPoint[]): Result {
  const threshold = safe(config.bridge) - safe(config.clearance)
  const open = safe(config.open)
  const close = safe(config.close)
  const buffer = safe(config.buffer)
  const minWindow = Math.max(1, safe(config.minWindow))
  const slope = safe(config.slope)
  const allowedSlope = safe(config.slopeLimit)
  const maxGap = Math.max(1, safe(config.maxGap))
  const prepared = prepare(items, zeroPoints)
  const warnings: Finding[] = []
  const breaks: PlotBreak[] = [...prepared.breaks]

  // 超出相邻读数间隔的样点也断开，两侧不连算。
  const segments: { samples: typeof prepared.samples }[] = []
  for (const run of prepared.runs) {
    let start = 0
    for (const pair of gaps(run, maxGap)) {
      const cut = run.indexOf(pair.right)
      const id = `break-gap-${pair.left.time}-${pair.right.time}`
      if (!breaks.some(item => item.id === id)) breaks.push({
        id, title: '读数间隔过宽', label: clockLabel(pair.right.time),
        reason: `${clockLabel(pair.left.time)}–${clockLabel(pair.right.time)} 间隔超过 ${maxGap} 分钟，两侧不连算。`,
        time: pair.right.time, tone: 'warn',
      })
      segments.push({ samples: run.slice(start, cut) })
      start = cut
    }
    segments.push({ samples: run.slice(start) })
  }
  breaks.sort((left, right) => left.time - right.time)

  const waterWindows = segments.flatMap(segment => below(segment.samples, threshold))
  const intervals = waterWindows.map(span => ({
    start: Math.ceil(Math.max(span.start, open) + buffer),
    end: Math.floor(Math.min(span.end, close) - buffer),
  })).filter(span => span.end - span.start >= minWindow)
  const valid = close > open && slope <= allowedSlope
  const windows = valid ? intervals : []
  if (slope > allowedSlope) warnings.push({ id: 'slope', title: '坡板超出训练坡比', detail: `实测 ${slope}% 超出训练上限 ${allowedSlope}%。`, value: '改用其他坡板', tone: 'warn' })
  if (close <= open) warnings.push({ id: 'schedule', title: '服务时段倒置', detail: '志愿岗收班时刻须晚于到位时刻。', value: '复核排班', tone: 'warn' })

  for (const reading of prepared.pending) warnings.push({
    id: `pending-${reading.itemId}`, title: '待核读数', detail: reading.reason, value: reading.name, tone: 'warn',
  })
  for (const item of breaks) warnings.push({ id: `break-${item.id}`, title: item.title, detail: item.reason, value: `断开于 ${item.label}`, tone: 'warn' })
  for (const sample of prepared.samples) {
    if (Number(sample.offset) === 0) continue
    warnings.push({
      id: `datum-${sample.itemId}`, title: '读数已换算零点',
      detail: `第 ${sample.time} 分钟按${sample.staff}零点换算 ${sample.offset > 0 ? '+' + sample.offset : sample.offset} cm，置于桥面基准。`,
      value: `${sample.level} cm`, tone: 'neutral',
    })
  }

  const findings: Finding[] = windows.map((span, index) => ({
    id: `window-${index}`, title: `练习区间 ${index + 1}`, detail: `${clockLabel(span.start)}–${clockLabel(span.end)} · 两端各预留 ${buffer} 分钟`, value: `${span.end - span.start} 分钟`, tone: 'good',
  }))
  const total = windows.reduce((sum, span) => sum + span.end - span.start, 0)
  const pendingCount = prepared.pending.length
  const blocked = close <= open || slope > allowedSlope
  return {
    headline: prepared.samples.length < 2 ? '需补足潮尺读数' : !windows.length && blocked ? '暂无符合条件的训练窗口' : !windows.length && pendingCount ? '待核读数未清，暂无可练窗口' : !windows.length ? '暂无符合条件的训练窗口' : windows.length === 1 ? `仅余 ${total} 分钟训练窗口` : `共 ${windows.length} 段训练窗口`,
    summary: `训练水位需 ≤ ${threshold} cm，读数按测量时刻匹配零点后换算到桥面基准。遇到零点切换、待核读数或间隔过宽即断开。实际通行由现场值班方核对。`,
    metrics: [
      { label: '训练窗口', value: `${windows.length} 段`, detail: '服务、坡比和训练潮尺条件的交集' },
      { label: '可练总时长', value: `${total} 分钟`, detail: '每端交接留时已扣除' },
      { label: '最低样点', value: prepared.samples.length ? `${Math.min(...prepared.samples.map(sample => sample.level))} cm` : '—', detail: '采用桥面基准' },
      { label: '待核读数', value: `${pendingCount} 笔`, detail: pendingCount ? '补登零点或核定前不参与插值' : '全部读数已可演算' },
    ],
    findings: [...findings, ...warnings],
    plot: {
      title: '各段潮尺与训练净空线', unit: 'cm', variant: 'line',
      marks: prepared.samples.map(sample => ({
        label: clockLabel(sample.time), value: sample.level, limit: threshold, time: sample.time,
        group: `${sample.staff} · ${sample.zeroId}${sample.offset ? ` · 换算 ${sample.offset > 0 ? '+' + sample.offset : sample.offset} cm` : ''}`,
      })),
      breaks,
    },
  }
}
