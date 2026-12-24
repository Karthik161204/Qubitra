import { useEffect, useState } from 'react'
import { Activity, GitCompare } from 'lucide-react'
import { analysisService } from '../services/analysisService'
import { experimentService } from '../services/experimentService'
import ChartCard from '../components/ChartCard'
import StatusIndicator from '../components/StatusIndicator'
import LoadingState from '../components/LoadingState'
import ComparisonChart from '../charts/ComparisonChart'

export default function StatisticalLab() {
  const [experiments, setExperiments] = useState([])
  const [mode, setMode] = useState('experiment')
  const [selectedId, setSelectedId] = useState('')
  const [useCorrected, setUseCorrected] = useState(false)
  const [customStream, setCustomStream] = useState('')
  const [alpha, setAlpha] = useState(0.05)

  const [analysis, setAnalysis] = useState(null)
  const [comparison, setComparison] = useState(null)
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
      .catch(() => {})
  }, [])

  const buildPayload = () => {
    const payload = { significance_level: Number(alpha) }
    if (mode === 'experiment') {
      payload.experiment_id = selectedId
      payload.use_corrected = useCorrected
    } else {
      payload.bitstream = customStream.trim()
    }
    return payload
  }

  const handleRunTests = async () => {
    setError('')
    setComparison(null)
    try {
      setLoading(true)
      const res = await analysisService.validateBitstream(buildPayload())
      setAnalysis(res)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCompareClassical = async () => {
    setError('')
    try {
      setLoading(true)
      const res = await analysisService.compareClassical(buildPayload())
      setComparison(res)
      setAnalysis(res.quantum.analysis)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const selectedExp = experiments.find((e) => e.id === selectedId)

  const testRows = analysis
    ? [
        {
          name: 'Shannon Entropy (H)',
          value: `${analysis.shannon_entropy.entropy.toFixed(6)} / 1.000000`,
          pValue: 'N/A',
          threshold: 'H >= 0.95 (ideal 1.0)',
          status: analysis.shannon_entropy.status,
          explanation: analysis.shannon_entropy.interpretation,
        },
        {
          name: 'Pearson Chi-Square Test',
          value:
            analysis.chi_square.chi_square_statistic !== null
              ? analysis.chi_square.chi_square_statistic.toFixed(4)
              : 'N/A',
          pValue:
            analysis.chi_square.p_value !== null
              ? analysis.chi_square.p_value.toFixed(4)
              : 'N/A',
          threshold: `p >= ${analysis.significance_level}`,
          status: analysis.chi_square.status,
          explanation: analysis.chi_square.interpretation,
        },
        {
          name: 'Wald-Wolfowitz Runs Test',
          value:
            analysis.runs_test.z_statistic !== null
              ? `Z=${analysis.runs_test.z_statistic.toFixed(4)} (R=${analysis.runs_test.observed_runs}, E=${analysis.runs_test.expected_runs})`
              : `R=${analysis.runs_test.observed_runs}`,
          pValue:
            analysis.runs_test.p_value !== null
              ? analysis.runs_test.p_value.toFixed(4)
              : 'N/A',
          threshold: `p >= ${analysis.significance_level}`,
          status: analysis.runs_test.status,
          explanation: analysis.runs_test.interpretation,
        },
      ]
    : []

  const comparisonChartData = comparison
    ? [
        {
          metric: 'Entropy',
          Quantum: comparison.quantum.analysis.shannon_entropy.entropy,
          Classical: comparison.classical.analysis.shannon_entropy.entropy,
        },
        {
          metric: 'Chi-Sq p-val',
          Quantum: comparison.quantum.analysis.chi_square.p_value ?? 0,
          Classical: comparison.classical.analysis.chi_square.p_value ?? 0,
        },
        {
          metric: 'Runs p-val',
          Quantum: comparison.quantum.analysis.runs_test.p_value ?? 0,
          Classical: comparison.classical.analysis.runs_test.p_value ?? 0,
        },
      ]
    : []

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#202B38]">
          Statistical Randomness Laboratory
        </h2>
        <p className="text-xs text-[#687586]">
          Evaluate binary sequences using Shannon Entropy, Pearson Chi-Square goodness-of-fit, and the Wald-Wolfowitz Runs Test.
        </p>
      </div>

      <div className="rounded-md border border-[#E1E5EA] bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-4 border-b border-[#E1E5EA] pb-3 text-xs">
          <label className="inline-flex items-center gap-1.5 font-medium">
            <input
              type="radio"
              checked={mode === 'experiment'}
              onChange={() => setMode('experiment')}
            />
            Saved Experiment
          </label>
          <label className="inline-flex items-center gap-1.5 font-medium">
            <input
              type="radio"
              checked={mode === 'custom'}
              onChange={() => setMode('custom')}
            />
            Custom Bitstream Input
          </label>
        </div>

        {mode === 'experiment' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#202B38]">Experiment</label>
              <select
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value)
                  setUseCorrected(false)
                }}
                className="mt-1 w-full rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs"
              >
                {experiments.length === 0 && <option value="">No saved experiments</option>}
                {experiments.map((exp) => (
                  <option key={exp.id} value={exp.id}>
                    {exp.id} — {exp.experiment_name} ({exp.measurement?.total_bits} bits)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202B38]">Significance Level (α)</label>
              <select
                value={alpha}
                onChange={(e) => setAlpha(Number(e.target.value))}
                className="mt-1 w-full rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs"
              >
                <option value={0.01}>0.01 (99% confidence)</option>
                <option value={0.05}>0.05 (95% confidence, default)</option>
                <option value={0.1}>0.10 (90% confidence)</option>
              </select>
            </div>
            {selectedExp?.extraction && (
              <label className="inline-flex items-center gap-2 text-xs text-[#202B38] sm:col-span-3">
                <input
                  type="checkbox"
                  checked={useCorrected}
                  onChange={(e) => setUseCorrected(e.target.checked)}
                />
                Analyze Von Neumann corrected bitstream ({selectedExp.extraction.output_bit_count} bits)
              </label>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#202B38]">
                Binary Bitstream (0s and 1s)
              </label>
              <textarea
                rows={3}
                value={customStream}
                onChange={(e) => setCustomStream(e.target.value)}
                placeholder="Paste binary sequence e.g. 0110100110101100..."
                className="mt-1 w-full rounded border border-[#E1E5EA] p-2.5 font-mono text-xs focus:border-[#315B85] focus:outline-none"
              />
            </div>
            <div className="w-48">
              <label className="block text-xs font-medium text-[#202B38]">Significance Level (α)</label>
              <select
                value={alpha}
                onChange={(e) => setAlpha(Number(e.target.value))}
                className="mt-1 w-full rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs"
              >
                <option value={0.01}>0.01</option>
                <option value={0.05}>0.05 (Default)</option>
                <option value={0.1}>0.10</option>
              </select>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded border border-[#C14F4F]/40 bg-[#C14F4F]/5 px-3 py-2 text-xs text-[#C14F4F]">
            {error}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading || (mode === 'experiment' && !selectedId)}
            onClick={handleRunTests}
            className="inline-flex items-center gap-1.5 rounded bg-[#315B85] px-4 py-2 text-xs font-medium text-white hover:bg-[#274a6d] disabled:opacity-50"
          >
            <Activity className="h-3.5 w-3.5" />
            Run Statistical Validation
          </button>
          <button
            type="button"
            disabled={loading || (mode === 'experiment' && !selectedId)}
            onClick={handleCompareClassical}
            className="inline-flex items-center gap-1.5 rounded border border-[#E1E5EA] bg-white px-4 py-2 text-xs font-medium text-[#202B38] hover:bg-[#F5F6F8] disabled:opacity-50"
          >
            <GitCompare className="h-3.5 w-3.5" />
            Compare vs Classical PRNG
          </button>
        </div>
      </div>

      {loading && <LoadingState message="Computing statistical tests..." />}

      {!loading && analysis && (
        <div className="space-y-4">
          <div className="rounded-md border border-[#E1E5EA] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E5EA] pb-2.5">
              <div>
                <div className="text-xs text-[#687586]">Source: {analysis.source}</div>
                <div className="text-sm font-semibold text-[#202B38]">
                  {analysis.total_bits} bits evaluated (0s: {analysis.zero_count}, 1s: {analysis.one_count})
                </div>
              </div>
              <StatusIndicator status={analysis.overall_status} />
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E1E5EA] text-left text-xs">
                <thead className="bg-[#F5F6F8] text-[#687586]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Test Name</th>
                    <th className="px-3 py-2 font-semibold">Calculated Value</th>
                    <th className="px-3 py-2 font-semibold">P-Value</th>
                    <th className="px-3 py-2 font-semibold">Threshold</th>
                    <th className="px-3 py-2 font-semibold">Result</th>
                    <th className="px-3 py-2 font-semibold">Explanation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E5EA]">
                  {testRows.map((row) => (
                    <tr key={row.name}>
                      <td className="px-3 py-2.5 font-medium text-[#202B38]">{row.name}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">{row.value}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">{row.pValue}</td>
                      <td className="px-3 py-2.5 text-[#687586]">{row.threshold}</td>
                      <td className="px-3 py-2.5">
                        <StatusIndicator status={row.status} />
                      </td>
                      <td className="px-3 py-2.5 text-[#687586]">{row.explanation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 rounded border border-[#E1E5EA] bg-[#F5F6F8] p-3 text-xs text-[#202B38]">
              <strong>Scientific Note:</strong> {analysis.scientific_disclaimer}
            </div>
          </div>

          {comparison && (
            <ChartCard
              title="Quantum vs Classical PRNG Statistical Comparison"
              subtitle={`Comparing ${comparison.quantum.source} against ${comparison.classical.source}`}
            >
              <ComparisonChart
                data={comparisonChartData}
                xKey="metric"
                seriesA={{ key: 'Quantum', color: '#315B85' }}
                seriesB={{ key: 'Classical', color: '#537A78' }}
              />
            </ChartCard>
          )}
        </div>
      )}
    </div>
  )
}
