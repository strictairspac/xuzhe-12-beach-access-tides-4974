import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { meta } from '../core/workspace'
import { evaluate } from '../domain/analysis'
import { audit } from '../domain/datums'
import { controls, scenarios } from '../domain/controls'
import { useWorkspace, workspace } from '../store'
import { Button, StatusPill } from '../library'
import FieldInput from '../components/FieldInput'
import ResultPanel from '../components/ResultPanel'
import ScenarioPicker from '../components/ScenarioPicker'
import SectionHead from '../components/SectionHead'

const statusTone = (status: string) => status === 'ready' || status === 'kept' ? 'good' : status === 'duplicate' || status === 'rejected' || status === 'excluded' ? 'neutral' : 'warn'

export default function Workbench() {
  const { items, zeroPoints, role } = useWorkspace()
  const [scenarioIndex, setScenario] = useState(0)
  const [values, setValues] = useState({ ...scenarios[0].values })
  const [excluded, setExcluded] = useState<string[]>([])
  const [error, setError] = useState('')
  const states = useMemo(() => audit(items, zeroPoints), [items, zeroPoints])
  const selected = useMemo(() => items.filter(item => !excluded.includes(item.id)), [items, excluded])
  // 工作台照常给出有依据的可练时段；补登零点或核定后，原读数在同一输入下接着算。
  const preview = useMemo(() => evaluate(selected, values, zeroPoints), [selected, values, zeroPoints])
  const pending = [...states.values()].filter(state => state.pending).length
  function choose(index: number) {
    setScenario(index)
    setValues({ ...scenarios[index].values })
    setError('')
  }
  function toggle(id: string) {
    setExcluded(excluded.includes(id) ? excluded.filter(value => value !== id) : [...excluded, id])
  }
  return <main>
    <SectionHead title={meta.modules[2]} hint="选择方案与输入记录，生成可以复核的结果。零点切换和待核读数会断开演算。" />
    <div className="work-grid">
      <form className="panel" noValidate onSubmit={event => {
        event.preventDefault()
        setError(workspace.run(values, scenarios[scenarioIndex].name, selected.map(item => item.id)))
      }}>
        <h2>演算方案</h2><ScenarioPicker active={scenarioIndex} onChoose={choose} />
        <div className="form-grid compact">
          {controls.map(field => <FieldInput key={field.key} field={field} value={values[field.key] ?? ''}
            onValue={value => setValues({ ...values, [field.key]: value })} />)}
        </div>
        <fieldset className="checklist"><legend>输入记录{pending ? ` · ${pending} 笔待核` : ''}</legend>
          {items.map(item => {
            const state = states.get(item.id)
            return <label key={item.id} className="reading-choice">
              <input type="checkbox" checked={!excluded.includes(item.id)} onChange={() => toggle(item.id)} />
              <span>{item.name}</span>
              {state && <StatusPill tone={statusTone(state.status)}>{state.label}</StatusPill>}
            </label>
          })}
        </fieldset>
        <div className="actions"><Button primary type="submit" disabled={role === 'reader'}>{meta.action}</Button>
          <Link className="app-link" to="/handoff">转到{meta.modules[3]}</Link>
        </div>
        {error && <p className="feedback" role="alert">{error}</p>}
      </form>
      <ResultPanel result={preview} pending="以下是当前输入与参数下的即时预演；点「复算训练窗口」才记入演算历史并可供签发。" />
    </div>
  </main>
}
