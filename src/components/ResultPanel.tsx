import type { Result } from '../core/types'
import { StatusPill } from '../library'
import MetricsStrip from './MetricsStrip'
import PlotPanel from './PlotPanel'

export default function ResultPanel({ result, pending }: { result: Result; pending?: string }) {
  return <div className="result-stack" data-testid="result">
    {pending && <p className="preview-note"><StatusPill tone="neutral">预演</StatusPill>{pending}</p>}
    <section className="panel"><h2>{result.headline}</h2><p>{result.summary}</p><MetricsStrip metrics={result.metrics} /></section>
    <section className="panel"><PlotPanel plot={result.plot} />
      <ul className="findings">{result.findings.map(finding => <li key={finding.id} className={'finding ' + finding.tone}>
        <div><h3>{finding.title}</h3><p>{finding.detail}</p></div><StatusPill tone={finding.tone}>{finding.value}</StatusPill>
      </li>)}</ul>
    </section>
  </div>
}
