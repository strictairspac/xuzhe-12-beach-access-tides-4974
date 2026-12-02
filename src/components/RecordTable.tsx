import type { Field, Item, Role } from '../core/types'
import type { RecordState } from '../domain/datums'
import { Button, StatusPill } from '../library'

const tone = (status: RecordState['status']) =>
  status === 'ready' || status === 'kept' ? 'good' : status === 'missing-zero' || status === 'conflict' ? 'warn' : 'neutral'

export default function RecordTable({ items, fields, role, states, onEdit, onReview }: {
  items: Item[]; fields: Field[]; role: Role; states: Map<string, RecordState>
  onEdit: (item: Item) => void; onReview: (item: Item) => void
}) {
  if (!items.length) return <div className="empty">没有符合条件的记录。请调整搜索或分组。</div>
  const manageable = role === 'operator'
  const reviewable = role === 'reviewer'
  return <div className="table-scroll"><table aria-label="业务记录">
    <thead><tr><th scope="col">记录名称</th><th scope="col">分组</th>
      {fields.map(field => <th scope="col" key={field.key}>{field.label} {field.unit && <small>{field.unit}</small>}</th>)}
      <th scope="col">状态</th><th scope="col">备注</th>{(manageable || reviewable) && <th scope="col">操作</th>}
    </tr></thead>
    <tbody>{items.map(item => {
      const state = states.get(item.id)
      const actionable = manageable || (reviewable && state?.pending)
      return <tr key={item.id}>
        <th scope="row">{item.name}</th><td>{item.group}</td>
        {fields.map(field => <td key={field.key}>{item.values[field.key]}</td>)}
        <td>{state ? <StatusPill tone={tone(state.status)}>{state.label}</StatusPill> : '—'}
          {item.review && <small className="review-note" title={item.review.note}>{item.review.status === 'kept' ? '核定保留' : '核定剔除'} · {item.review.note}</small>}</td>
        <td>{item.note || '—'}</td>
        {actionable && <td className="row-actions">
          {manageable && <Button className="small-button" onClick={() => onEdit(item)} aria-label={'编辑 ' + item.name}>编辑</Button>}
          {reviewable && state?.pending && <Button className="small-button" onClick={() => onReview(item)} aria-label={'核对 ' + item.name}>核对</Button>}
        </td>}
      </tr>
    })}</tbody>
  </table></div>
}
