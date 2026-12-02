import { useEffect, useRef, useState } from 'react'
import { zeroFields } from '../domain/records'
import type { ZeroDraft, ZeroPoint } from '../core/types'
import { Button } from '../library'
import FieldInput from './FieldInput'

type Props = { source: ZeroDraft; onSave: (zero: ZeroDraft) => string; onRemove: (id: string) => string; onClose: () => void }

export default function ZeroEditor({ source, onSave, onRemove, onClose }: Props) {
  const [zero, setZero] = useState<ZeroDraft>(() => ({ ...source }))
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.querySelector('input')?.focus()
    return () => previous?.focus()
  }, [])
  function finish(message: string) {
    if (message) setError(message)
    else onClose()
  }
  return <div className="edit-layer" onKeyDown={event => { if (event.key === 'Escape') onClose() }}>
    <section className="edit-sheet" role="dialog" aria-modal="true" aria-labelledby="zero-heading" ref={dialog}>
      <div className="editor-title"><h2 id="zero-heading">{source.id ? '编辑潮尺零点' : '登记潮尺零点'}</h2><Button onClick={onClose}>关闭</Button></div>
      <p className="muted">零点按测量时刻生效。晚到的读数会匹配其测量时刻所在的有效零点，并换算到桥面基准。</p>
      <form className="form-grid" noValidate onSubmit={event => { event.preventDefault(); finish(onSave(zero)) }}>
        <div className="form-grid compact">
          {zeroFields.map(field => <FieldInput key={field.key} field={field} value={zero[field.key as keyof ZeroDraft] ?? ''}
            onValue={value => setZero({ ...zero, [field.key]: value })} />)}
        </div>
        <label className="field"><span>零点说明</span><textarea rows={2} value={zero.note} onChange={event => setZero({ ...zero, note: event.target.value })} /></label>
        {error && <p role="alert" className="feedback">{error}</p>}
        <div className="actions action-row"><Button primary type="submit">保存零点</Button>
          {source.id && <Button onClick={() => confirm ? finish(onRemove(zero.id)) : setConfirm(true)}>{confirm ? '确认删除' : '删除零点'}</Button>}
        </div>
      </form>
    </section>
  </div>
}
