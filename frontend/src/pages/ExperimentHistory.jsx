import { useEffect, useState } from 'react'
import { Eye, GitCompare, RotateCw, Search, Trash2 } from 'lucide-react'
import { experimentService } from '../services/experimentService'
import ChartCard from '../components/ChartCard'
import StatusIndicator from '../components/StatusIndicator'
import LoadingState from '../components/LoadingState'
import EmptyState from '../components/EmptyState'

export default function ExperimentHistory() {
  const [experiments, setExperiments] = useState([])
  const [search, setSearch] = useState('')
  const [backendFilter, setBackendFilter] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [detail, setDetail] = useState(null)
  const [compared, setCompared] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadExperiments = async () => {
    try {
      setLoading(true)
      setError('')
      const res = await experimentService.list({
        search,
        backend_type: backendFilter,
        limit: 100,
      })
      setExperiments(res.experiments || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadExperiments()
  }, [backendFilter])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    loadExperiments()
  }

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const handleCompare = async () => {
    if (selectedIds.length < 2) return
    try {
      const res = await experimentService.compare(selectedIds)
      setCompared(res)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleRerun = async (id) => {
    try {
      await experimentService.rerun(id)
      await loadExperiments()
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm(`Delete experiment ${id}? This action cannot be undone.`)) {
      return
    }
    try {
      await experimentService.remove(id)
      if (detail?.id === id) setDetail(null)
      setSelectedIds((prev) => prev.filter((x) => x !== id))
      await loadExperiments()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#202B38]">
          Experiment History &amp; Reproducibility
        </h2>
        <p className="text-xs text-[#687586]">
          Search, inspect, compare, rerun simulator configurations, or delete saved SQLite experiment records.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E1E5EA] bg-white p-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID or name..."
            className="w-56 rounded border border-[#E1E5EA] px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded border border-[#E1E5EA] bg-[#F5F6F8] px-3 py-1.5 text-xs font-medium text-[#202B38]"
          >
            <Search className="h-3.5 w-3.5" />
            Search
          </button>
          <select
            value={backendFilter}
            onChange={(e) => setBackendFilter(e.target.value)}
            className="rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs"
          >
            <option value="">All Backends</option>
            <option value="ideal_simulator">Ideal Simulator</option>
            <option value="noisy_simulator">Noisy Simulator</option>
            <option value="ibm_quantum">IBM Quantum</option>
          </select>
        </form>

        <button
          type="button"
          disabled={selectedIds.length < 2}
          onClick={handleCompare}
          className="inline-flex items-center gap-1.5 rounded bg-[#315B85] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#274a6d] disabled:opacity-40"
        >
          <GitCompare className="h-3.5 w-3.5" />
          Compare Selected ({selectedIds.length})
        </button>
      </div>

      {error && (
        <div className="rounded border border-[#C14F4F]/40 bg-[#C14F4F]/5 p-3 text-xs text-[#C14F4F]">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading experiment history..." />
      ) : experiments.length === 0 ? (
        <EmptyState
          title="No Matching Experiments"
          description="No experiments match the current filter criteria, or no experiments have been executed yet."
        />
      ) : (
        <div className="overflow-x-auto rounded-md border border-[#E1E5EA] bg-white">
          <table className="min-w-full divide-y divide-[#E1E5EA] text-left text-xs">
            <thead className="bg-[#F5F6F8] text-[#687586]">
              <tr>
                <th className="px-3 py-2.5">Select</th>
                <th className="px-3 py-2.5">Experiment ID</th>
                <th className="px-3 py-2.5">Name</th>
                <th className="px-3 py-2.5">Backend</th>
                <th className="px-3 py-2.5">Q × S</th>
                <th className="px-3 py-2.5">Entropy</th>
                <th className="px-3 py-2.5">Validation</th>
                <th className="px-3 py-2.5">Created</th>
                <th className="px-3 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E5EA]">
              {experiments.map((exp) => (
                <tr key={exp.id} className="hover:bg-[#F5F6F8]/60">
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(exp.id)}
                      onChange={() => toggleSelect(exp.id)}
                    />
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] font-medium text-[#315B85]">
                    {exp.id}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-[#202B38]">{exp.experiment_name}</td>
                  <td className="px-3 py-2.5 text-[#687586]">{exp.backend_type}</td>
                  <td className="px-3 py-2.5 font-mono text-[11px]">
                    {exp.qubit_count}q × {exp.shot_count}s
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px]">
                    {exp.statistics?.shannon_entropy?.entropy?.toFixed(5) ?? 'N/A'}
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusIndicator status={exp.statistics?.overall_status || exp.execution_status} />
                  </td>
                  <td className="px-3 py-2.5 text-[#687586]">
                    {exp.created_at ? new Date(exp.created_at).toLocaleDateString() : 'N/A'}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        title="Inspect details"
                        onClick={() => experimentService.getById(exp.id).then(setDetail)}
                        className="rounded border border-[#E1E5EA] p-1 hover:bg-[#F5F6F8]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Rerun simulator configuration"
                        onClick={() => handleRerun(exp.id)}
                        className="rounded border border-[#E1E5EA] p-1 hover:bg-[#F5F6F8]"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete experiment"
                        onClick={() => handleDelete(exp.id)}
                        className="rounded border border-[#E1E5EA] p-1 text-[#C14F4F] hover:bg-[#C14F4F]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detail && (
        <ChartCard title={`Experiment Details: ${detail.id}`} subtitle={detail.experiment_name}>
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <div>Backend: <strong>{detail.backend_type}</strong></div>
            <div>Total Bits: <strong>{detail.measurement.total_bits}</strong></div>
            <div>0/1 Split: <strong>{detail.measurement.zero_percentage.toFixed(2)}% / {detail.measurement.one_percentage.toFixed(2)}%</strong></div>
          </div>
          {detail.software_versions && (
            <div className="mt-2 text-[11px] text-[#687586]">
              Environment: Python {detail.software_versions.python} • Qiskit {detail.software_versions.qiskit} • Qiskit Aer {detail.software_versions.qiskit_aer} • SciPy {detail.software_versions.scipy}
            </div>
          )}
          {detail.circuit_diagram && (
            <pre className="mt-3 max-h-40 overflow-auto rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5 font-mono text-[11px]">
              {detail.circuit_diagram}
            </pre>
          )}
        </ChartCard>
      )}

      {compared && (
        <ChartCard title="Multi-Experiment Comparison" subtitle="Side-by-side comparison of selected records">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E1E5EA] text-left text-xs">
              <thead className="bg-[#F5F6F8] text-[#687586]">
                <tr>
                  <th className="px-3 py-2">ID</th>
                  <th className="px-3 py-2">Backend</th>
                  <th className="px-3 py-2">Total Bits</th>
                  <th className="px-3 py-2">0-Bit %</th>
                  <th className="px-3 py-2">Entropy</th>
                  <th className="px-3 py-2">Chi-Sq p-val</th>
                  <th className="px-3 py-2">Runs p-val</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E5EA]">
                {compared.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3 py-2 font-mono">{c.id}</td>
                    <td className="px-3 py-2">{c.backend_type}</td>
                    <td className="px-3 py-2">{c.measurement.total_bits}</td>
                    <td className="px-3 py-2">{c.measurement.zero_percentage.toFixed(2)}%</td>
                    <td className="px-3 py-2 font-mono">{c.statistics?.shannon_entropy?.entropy?.toFixed(5)}</td>
                    <td className="px-3 py-2 font-mono">{c.statistics?.chi_square?.p_value ?? 'N/A'}</td>
                    <td className="px-3 py-2 font-mono">{c.statistics?.runs_test?.p_value ?? 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      )}
    </div>
  )
}
