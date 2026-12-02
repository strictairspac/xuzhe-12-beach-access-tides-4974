import { useEffect, useRef, useState } from 'react'
import type { Item, ZeroPoint } from '../core/types'
import type { RecordState } from '../domain/datums'
import { clockLabel } from '../core/time'
import { zeroFor } from '../domain/datums'
import { Button, StatusPill } from '../library'

type Props = {
  item: Item
  state: RecordState
  zeroPoints: ZeroPoint[]
  role: string
  onReview: (id: string, status: 'kept' | 'rejected', note: string) => string
  onClose: () => void
}

export default function ReviewDialog({ item, state, zeroPoints, role, onReview, onClose }: Props) {
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.querySelector('textarea')?.focus()
    return () => previous?.focus()
  }, [])
  const time = Number(item.values.minute)
  const staff = String(item.values.staff ?? '')
  const zero = zeroFor(zeroPoints, staff, time)
  function finish(status: 'kept' | 'rejected') {
    const message = onReview(item.id, status, note)
    if (message) setError(message)
    else onClose()
  }
  return <div className="edit-layer" onKeyDown={event => { if (event.key === 'Escape') onClose() }}>
    <section className="edit-sheet" role="dialog" aria-modal="true" aria-labelledby="review-heading" ref={dialog}>
      <div className="editor-title"><h2 id="review-heading">核对读数</h2><Button onClick={onClose}>关闭</Button></div>
      <p>{item.name} · {clockLabel(time)} · {staff} · {String(item.values.height)} cm</p>
      <p className="review-state"><StatusPill tone={state.conflict ? 'warn' : 'neutral'}>{state.label}</StatusPill></p>
      <p>{state.conflict ? '同尺同刻存在两笔不同读数。核对后保留其中一笔并说明依据，或两笔都剔除。' :
        zero ? `该读数匹配 ${zero.id}（${clockLabel(zero.from)}–${clockLabel(zero.to)}，换算 ${zero.offset > 0 ? '+' + zero.offset : zero.offset} cm）。补登零点后刷新即可参与演算。` :
          '该读数所在时段尚未登记零点。请先由录入员补登零点，再回到这里核对。'}</p>
      <label className="field"><span>核对说明</span><textarea rows={3} disabled={role !== 'reviewer'} value={note} onChange={event => setNote(event.target.value)} placeholder="记录核对依据，例如原始纸条、旁边读数或现场当班人。" /></label>
      {error && <p role="alert" className="feedback">{error}</p>}
      <div className="actions action-row">
        {state.conflict && <Button primary disabled={role !== 'reviewer'} onClick={() => finish('kept')}>核定保留这一笔</Button>}
        <Button disabled={role !== 'reviewer'} onClick={() => finish('rejected')}>核定剔除</Button>
      </div>
      {role !== 'reviewer' && <p>请切换到复核员后核定。</p>}
    </section>
  </div>
}
