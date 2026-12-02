import { useMemo, useState } from 'react'
import { meta } from '../core/workspace'
import { groupNames, matchingRecords } from '../core/records'
import { clockLabel } from '../core/time'
import { emptyRecord, emptyZero } from '../core/validation'
import { fields, zeroFields } from '../domain/records'
import { audit } from '../domain/datums'
import type { Item, ZeroDraft, ZeroPoint } from '../core/types'
import { Button, StatusPill } from '../library'
import { useWorkspace, workspace } from '../store'
import SectionHead from '../components/SectionHead'
import RecordTable from '../components/RecordTable'
import RecordEditor from '../components/RecordEditor'
import ZeroEditor from '../components/ZeroEditor'
import ReviewDialog from '../components/ReviewDialog'

const zeroToDraft = (zero: ZeroPoint): ZeroDraft => ({ ...zero })

export default function Records() {
  const { items, zeroPoints, role } = useWorkspace()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('')
  const [edited, setEdited] = useState<Item>()
  const [zeroDraft, setZero] = useState<ZeroDraft>()
  const [reviewed, setReviewed] = useState<Item>()
  const states = useMemo(() => audit(items, zeroPoints), [items, zeroPoints])
  const visible = matchingRecords(items, query, group)
  const pending = [...states.values()].filter(state => state.pending).length
  return <main>
    <SectionHead title={meta.modules[1]} hint="筛选本批资料，登记潮尺零点。演算可直接引用这里的记录。">
      {role === 'operator' && <Button primary onClick={() => setEdited(emptyRecord(fields))}>新增记录</Button>}
    </SectionHead>
    <section className="panel zero-panel">
      <div className="section-inline">
        <h2>潮尺零点</h2>
        {role === 'operator' && <Button onClick={() => setZero(emptyZero())}>登记零点</Button>}
      </div>
      <p className="muted">晚到读数按测量时刻匹配有效零点并换算到桥面基准。同一时段同一潮尺只保留一条零点。</p>
      <div className="table-scroll"><table aria-label="潮尺零点">
        <thead><tr><th scope="col">编号</th><th scope="col">潮尺</th><th scope="col">生效</th><th scope="col">失效</th><th scope="col">换算</th><th scope="col">说明</th>{role === 'operator' && <th scope="col">操作</th>}</tr></thead>
        <tbody>{zeroPoints.length ? zeroPoints.map(zero => <tr key={zero.id}>
          <th scope="row">{zero.id}</th><td>{zero.staff}</td><td>{clockLabel(zero.from)}</td><td>{clockLabel(zero.to)}</td>
          <td>{zero.offset > 0 ? '+' + zero.offset : zero.offset} cm</td><td>{zero.note || '—'}</td>
          {role === 'operator' && <td><Button className="small-button" onClick={() => setZero(zeroToDraft(zero))} aria-label={'编辑零点 ' + zero.id}>编辑</Button></td>}
        </tr>) : <tr><td colSpan={role === 'operator' ? 7 : 6}>尚未登记零点。</td></tr>}</tbody>
      </table></div>
    </section>
    <section className="panel">
      <div className="filters">
        <label className="field"><span>搜索记录</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="名称、分组、备注或字段值" /></label>
        <label className="field"><span>分组</span><select value={group} onChange={event => setGroup(event.target.value)}><option value="">全部分组</option>
          {groupNames(items).map(name => <option key={name}>{name}</option>)}</select></label>
        <small>{visible.length} / {items.length} 条{pending ? ` · ${pending} 笔待核` : ''}</small>
      </div>
      <RecordTable items={visible} fields={fields} role={role} states={states} onEdit={setEdited} onReview={setReviewed} />
    </section>
    {edited && role === 'operator' && <RecordEditor source={edited} onSave={workspace.save} onRemove={workspace.remove} onClose={() => setEdited(undefined)} />}
    {zeroDraft && role === 'operator' && <ZeroEditor source={zeroDraft} onSave={workspace.saveZero} onRemove={workspace.removeZero} onClose={() => setZero(undefined)} />}
    {reviewed && states.get(reviewed.id) && <ReviewDialog item={reviewed} state={states.get(reviewed.id)!} zeroPoints={zeroPoints} role={role}
      onReview={workspace.review} onClose={() => setReviewed(undefined)} />}
  </main>
}
