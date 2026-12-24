import { useState } from 'react'
import { FlaskConical, RotateCcw } from 'lucide-react'
import { quantumService } from '../services/quantumService'
import ChartCard from '../components/ChartCard'
import StatusIndicator from '../components/StatusIndicator'
import LoadingState from '../components/LoadingState'
import ComparisonChart from '../charts/ComparisonChart'

export default function NoiseLab() {
  const [profileName, setProfileName] = useState('Asymmetric Readout Study')
  const [qubitCount, setQubitCount] = useState(4)
  const [shotCount, setShotCount] = useState(512)
  const [p1Given0, setP1Given0] = useState(0.12)
  const [p0Given1, setP0Given1] = useState(0.02)
  const [saveExperiments, setSaveExperiments] = useState(true)

  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleRunComparison = async (e) => {
    e.preventDefault()
    setError('')
    try {
      setLoading(true)
      const res = await quantumService.runNoiseComparison({
        profile_name: profileName,
        qubit_count: Number(qubitCount),
        shot_count: Number(shotCount),
        p_1_given_0: Number(p1Given0),
        p_0_given_1: Number(p0Given1),
        save_experiments: saveExperiments,
      })
      setResult(res)
      setHistory((prev) => [res, ...prev].slice(0, 6))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setProfileName('Asymmetric Readout Study')
    setQubitCount(4)
    setShotCount(512)
    setP1Given0(0.12)
    setP0Given1(0.02)
    setSaveExperiments(true)
    setError('')
  }

  const distChartData = result
    ? [
        {
          name: '0-Bit %',
          Ideal: result.ideal.measurement.zero_percentage,
          Noisy: result.noisy.measurement.zero_percentage,
        },
        {
          name: '1-Bit %',
          Ideal: result.ideal.measurement.one_percentage,
          Noisy: result.noisy.measurement.one_percentage,
        },
      ]
    : []

  const entropyChartData = result
    ? [
        {
          name: 'Shannon Entropy',
          Ideal: result.ideal.statistics.shannon_entropy.entropy,
          Noisy: result.noisy.statistics.shannon_entropy.entropy,
        },
      ]
    : []

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#202B38]">Quantum Noise Laboratory</h2>
        <p className="text-xs text-[#687586]">
          Investigate how asymmetric readout errors in Qiskit Aer NoiseModel affect bit proportions, Shannon entropy, and statistical hypothesis tests.
        </p>
      </div>

      <form
        onSubmit={handleRunComparison}
        className="rounded-md border border-[#E1E5EA] bg-white p-4 space-y-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-[#202B38]">Noise Profile Name</label>
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="mt-1 w-full rounded border border-[#E1E5EA] px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#202B38]">Qubits (1–16)</label>
            <input
              type="number"
              min={1}
              max={16}
              value={qubitCount}
              onChange={(e) => setQubitCount(e.target.value)}
              className="mt-1 w-full rounded border border-[#E1E5EA] px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#202B38]">Shots (1–10,000)</label>
            <input
              type="number"
              min={1}
              max={10000}
              value={shotCount}
              onChange={(e) => setShotCount(e.target.value)}
              className="mt-1 w-full rounded border border-[#E1E5EA] px-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex items-end pb-1.5">
            <label className="inline-flex items-center gap-2 text-xs text-[#202B38]">
              <input
                type="checkbox"
                checked={saveExperiments}
                onChange={(e) => setSaveExperiments(e.target.checked)}
              />
              Save runs to SQLite
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 rounded border border-[#E1E5EA] bg-[#F5F6F8] p-3 sm:grid-cols-2">
          <div>
            <div className="flex justify-between text-xs font-medium text-[#202B38]">
              <span>P(measured 1 | true state 0)</span>
              <span className="font-mono">{Number(p1Given0).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.5}
              step={0.01}
              value={p1Given0}
              onChange={(e) => setP1Given0(e.target.value)}
              className="mt-2 w-full accent-[#315B85]"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-medium text-[#202B38]">
              <span>P(measured 0 | true state 1)</span>
              <span className="font-mono">{Number(p0Given1).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.5}
              step={0.01}
              value={p0Given1}
              onChange={(e) => setP0Given1(e.target.value)}
              className="mt-2 w-full accent-[#537A78]"
            />
          </div>
        </div>

        {error && (
          <div className="rounded border border-[#C14F4F]/40 bg-[#C14F4F]/5 px-3 py-2 text-xs text-[#C14F4F]">
            {error}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded bg-[#315B85] px-4 py-2 text-xs font-medium text-white hover:bg-[#274a6d] disabled:opacity-50"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            {loading ? 'Simulating Ideal & Noisy...' : 'Run Ideal vs Noisy Experiment'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded border border-[#E1E5EA] bg-white px-3 py-2 text-xs font-medium text-[#202B38] hover:bg-[#F5F6F8]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Configuration
          </button>
        </div>
      </form>

      {loading && <LoadingState message="Executing ideal and noisy Aer simulations..." />}

      {!loading && result && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-md border border-[#E1E5EA] bg-white p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-[#E1E5EA] pb-2">
                <h3 className="text-sm font-semibold text-[#202B38]">Ideal Simulator Baseline</h3>
                <StatusIndicator status={result.ideal.statistics.overall_status} />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>0 / 1 Split: <strong>{result.ideal.measurement.zero_percentage.toFixed(2)}% / {result.ideal.measurement.one_percentage.toFixed(2)}%</strong></div>
                <div>Shannon Entropy: <strong>{result.ideal.statistics.shannon_entropy.entropy.toFixed(6)}</strong></div>
                <div>Chi-Square p-val: <strong>{result.ideal.statistics.chi_square.p_value ?? 'N/A'}</strong> ({result.ideal.statistics.chi_square.status})</div>
                <div>Runs Test p-val: <strong>{result.ideal.statistics.runs_test.p_value ?? 'N/A'}</strong> ({result.ideal.statistics.runs_test.status})</div>
              </div>
            </div>

            <div className="rounded-md border border-[#E1E5EA] bg-white p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-[#E1E5EA] pb-2">
                <h3 className="text-sm font-semibold text-[#202B38]">Noisy Aer Simulation</h3>
                <StatusIndicator status={result.noisy.statistics.overall_status} />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>0 / 1 Split: <strong>{result.noisy.measurement.zero_percentage.toFixed(2)}% / {result.noisy.measurement.one_percentage.toFixed(2)}%</strong></div>
                <div>Shannon Entropy: <strong>{result.noisy.statistics.shannon_entropy.entropy.toFixed(6)}</strong></div>
                <div>Chi-Square p-val: <strong>{result.noisy.statistics.chi_square.p_value ?? 'N/A'}</strong> ({result.noisy.statistics.chi_square.status})</div>
                <div>Runs Test p-val: <strong>{result.noisy.statistics.runs_test.p_value ?? 'N/A'}</strong> ({result.noisy.statistics.runs_test.status})</div>
              </div>
            </div>
          </div>

          <div className="rounded border border-[#E1E5EA] bg-white px-4 py-3 text-xs text-[#202B38]">
            <strong>Observed Shift:</strong> 1-bit percentage shifted by{' '}
            <span className="font-mono font-semibold">{result.comparison.one_percentage_shift}%</span>; entropy delta{' '}
            <span className="font-mono font-semibold">{result.comparison.entropy_delta}</span>.{' '}
            <span className="text-[#687586]">{result.comparison.limitation_note}</span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartCard title="Ideal vs Noisy Bit Percentages" subtitle="Observed 0 and 1 proportions">
              <ComparisonChart
                data={distChartData}
                seriesA={{ key: 'Ideal', color: '#315B85' }}
                seriesB={{ key: 'Noisy', color: '#C58A32' }}
              />
            </ChartCard>
            <ChartCard title="Shannon Entropy Comparison" subtitle="Ideal vs noisy measured entropy">
              <ComparisonChart
                data={entropyChartData}
                seriesA={{ key: 'Ideal', color: '#315B85' }}
                seriesB={{ key: 'Noisy', color: '#C58A32' }}
              />
            </ChartCard>
          </div>
        </div>
      )}

      {history.length > 1 && (
        <ChartCard title="Session Noise Comparison Runs" subtitle="Recent comparisons executed in this session">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E1E5EA] text-left text-xs">
              <thead className="bg-[#F5F6F8] text-[#687586]">
                <tr>
                  <th className="px-3 py-2">P(1|0)</th>
                  <th className="px-3 py-2">P(0|1)</th>
                  <th className="px-3 py-2">Noisy 1-Bit %</th>
                  <th className="px-3 py-2">1-Bit Shift</th>
                  <th className="px-3 py-2">Noisy Entropy</th>
                  <th className="px-3 py-2">Noisy Validation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E5EA]">
                {history.map((item, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2 font-mono">{item.noise_configuration.p_1_given_0}</td>
                    <td className="px-3 py-2 font-mono">{item.noise_configuration.p_0_given_1}</td>
                    <td className="px-3 py-2">{item.noisy.measurement.one_percentage.toFixed(2)}%</td>
                    <td className="px-3 py-2 font-mono">{item.comparison.one_percentage_shift}%</td>
                    <td className="px-3 py-2 font-mono">{item.noisy.statistics.shannon_entropy.entropy.toFixed(5)}</td>
                    <td className="px-3 py-2"><StatusIndicator status={item.noisy.statistics.overall_status} /></td>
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
