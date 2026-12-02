import { chartScale } from '../core/plot'
import type { Plot } from '../core/types'
import { numberLabel } from '../core/workspace'

type Row = { kind: 'mark'; key: string; index: number } | { kind: 'break'; key: string; index: number }

export default function PlotPanel({ plot }: { plot: Plot }) {
  const scale = chartScale(plot)
  const start = scale(0) * 100
  // 断开位置按时间插进样点序列，图上标清断开发生在哪两个读数之间、为什么断。
  const breaks = plot.breaks ?? []
  const rows: Row[] = []
  let cursor = 0
  plot.marks.forEach((mark, index) => {
    while (cursor < breaks.length && (mark.time ?? Number.POSITIVE_INFINITY) >= breaks[cursor].time) {
      rows.push({ kind: 'break', key: 'b-' + breaks[cursor].id, index: cursor })
      cursor += 1
    }
    rows.push({ kind: 'mark', key: 'm-' + index, index })
  })
  while (cursor < breaks.length) {
    rows.push({ kind: 'break', key: 'b-' + breaks[cursor].id, index: cursor })
    cursor += 1
  }
  const shown = rows.filter(row => row.kind === 'break' || row.index < 12)
  return <figure className="plot" data-variant={plot.variant}>
    <figcaption>{plot.title}<span className="chart-unit">{plot.unit}</span></figcaption>
    {!plot.marks.length && <p>当前输入没有可绘制的数据。</p>}
    <ol className="plot-list">{shown.map((row, position) => {
      if (row.kind === 'break') {
        const item = breaks[row.index]
        return <li className="plot-break" key={row.key} data-tone={item.tone}>
          <span className="break-tag" title={item.reason}>断开</span>
          <span className="break-body"><strong>{item.label} · {item.title}</strong><small>{item.reason}</small></span>
        </li>
      }
      const mark = plot.marks[row.index]
      const markPosition = scale(mark.value) * 100
      return <li className="plot-row" key={row.key}>
        <span title={[mark.label, mark.group].filter(Boolean).join(' · ')}>{mark.label}</span>
        <span className="track" aria-hidden="true"><span className="track-fill" style={{ left: Math.min(start, markPosition) + '%', width: Math.abs(markPosition - start) + '%' }} />
          {mark.limit !== undefined && <span className="track-limit" style={{ left: 'min(calc(100% - 2px), ' + (scale(mark.limit) * 100) + '%)' }} />}
        </span><output>{numberLabel(mark.value)}</output>
      </li>
    })}</ol>
    {plot.marks.length > 12 && <small>展示前 12 项，完整发现见下方和导出文件。</small>}
  </figure>
}
