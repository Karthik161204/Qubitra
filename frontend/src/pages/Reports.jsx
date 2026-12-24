import { useEffect, useState } from 'react'
import { Download, FileText } from 'lucide-react'
import { experimentService } from '../services/experimentService'
import { reportService } from '../services/reportService'
import ChartCard from '../components/ChartCard'
import EmptyState from '../components/EmptyState'
import LoadingState from '../components/LoadingState'
import StatusIndicator from '../components/StatusIndicator'

export default function Reports() {
  const [experiments, setExperiments] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [diagnostics, setDiagnostics] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    experimentService
      .list({ limit: 100 })
      .then((res) => {
        setExperiments(res.experiments || [])
        if (res.experiments?.length > 0) {
          setSelectedId(res.experiments[0].id)
        }
      })
      .catch((err) => setError(err.message))
  }, [])

  useEffect(() => {
    if (!selectedId) return
    setLoading(true)
    reportService
      .getDiagnostics(selectedId)
      .then(setDiagnostics)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [selectedId])

  if (experiments.length === 0) {
    return (
      <EmptyState
        title="No Experiments for Reporting"
        description="Run at least one quantum experiment first to generate PDF reports, CSV/JSON exports, and randomness diagnostics."
      />
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#202B38]">Reports &amp; Diagnostics</h2>
        <p className="text-xs text-[#687586]">
          Export structured PDF reports, CSV tables, and JSON archives, and inspect automated rule-based diagnostics.
        </p>
      </div>

      <div className="rounded-md border border-[#E1E5EA] bg-white p-4 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#202B38]">Select Experiment</label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-1 w-full max-w-xl rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs"
          >
            {experiments.map((exp) => (
              <option key={exp.id} value={exp.id}>
                {exp.id} — {exp.experiment_name} ({exp.backend_type})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={reportService.getPdfUrl(selectedId)}
            className="inline-flex items-center gap-1.5 rounded bg-[#315B85] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#274a6d]"
          >
            <FileText className="h-3.5 w-3.5" />
            Download PDF Report
          </a>
          <a
            href={reportService.getCsvUrl(selectedId, 'summary')}
            className="inline-flex items-center gap-1.5 rounded border border-[#E1E5EA] bg-white px-3 py-2 text-xs font-medium text-[#202B38] hover:bg-[#F5F6F8]"
          >
            <Download className="h-3.5 w-3.5" />
            CSV Summary
          </a>
          <a
            href={reportService.getCsvUrl(selectedId, 'stats')}
            className="inline-flex items-center gap-1.5 rounded border border-[#E1E5EA] bg-white px-3 py-2 text-xs font-medium text-[#202B38] hover:bg-[#F5F6F8]"
          >
            <Download className="h-3.5 w-3.5" />
            CSV Statistics
          </a>
          <a
            href={reportService.getCsvUrl(selectedId, 'bitstream')}
            className="inline-flex items-center gap-1.5 rounded border border-[#E1E5EA] bg-white px-3 py-2 text-xs font-medium text-[#202B38] hover:bg-[#F5F6F8]"
          >
            <Download className="h-3.5 w-3.5" />
            CSV Bitstream
          </a>
          <a
            href={reportService.getJsonUrl(selectedId)}
            className="inline-flex items-center gap-1.5 rounded border border-[#E1E5EA] bg-white px-3 py-2 text-xs font-medium text-[#202B38] hover:bg-[#F5F6F8]"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </a>
        </div>
      </div>

      {error && (
        <div className="rounded border border-[#C14F4F]/40 bg-[#C14F4F]/5 p-3 text-xs text-[#C14F4F]">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Evaluating diagnostics..." />
      ) : (
        <ChartCard
          title="Randomness Diagnostics"
          subtitle="Rule-based observations derived from measured counts, hypothesis tests, and noise/extraction metadata"
        >
          <div className="space-y-2.5">
            {diagnostics.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 rounded border border-[#E1E5EA] bg-[#F5F6F8] p-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#202B38]">{item.title}</div>
                  <div className="mt-0.5 text-[#687586]">{item.detail}</div>
                </div>
                <StatusIndicator status={item.severity} />
              </div>
            ))}
          </div>
        </ChartCard>
      )}
    </div>
  )
}
