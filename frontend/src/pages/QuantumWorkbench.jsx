import { useEffect, useState } from 'react'
import { Play, RefreshCw } from 'lucide-react'
import { quantumService } from '../services/quantumService'
import ChartCard from '../components/ChartCard'
import StatusIndicator from '../components/StatusIndicator'
import LoadingState from '../components/LoadingState'
import DistributionChart from '../charts/DistributionChart'

export default function QuantumWorkbench() {
  const [qubitCount, setQubitCount] = useState(4)
  const [shotCount, setShotCount] = useState(256)
  const [backendType, setBackendType] = useState('ideal_simulator')
  const [experimentName, setExperimentName] = useState('')
  const [description, setDescription] = useState('')
  const [p1Given0, setP1Given0] = useState(0.05)
  const [p0Given1, setP0Given1] = useState(0.02)

  const [backends, setBackends] = useState(null)
  const [circuitDiagram, setCircuitDiagram] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    quantumService.getBackends().then(setBackends).catch(() => {})
  }, [])

  useEffect(() => {
    const q = Number(qubitCount)
    if (q >= 1 && q <= 16) {
      quantumService
        .previewCircuit(q)
        .then((res) => setCircuitDiagram(res.circuit_diagram))
        .catch(() => {})
    }
  }, [qubitCount])

  const handleExecute = async (e) => {
    e.preventDefault()
    setError('')

    const q = Number(qubitCount)
    const s = Number(shotCount)
    if (!Number.isInteger(q) || q < 1 || q > 16) {
      setError('Number of qubits must be an integer between 1 and 16.')
      return
    }
    if (!Number.isInteger(s) || s < 1 || s > 10000) {
      setError('Number of shots must be an integer between 1 and 10,000.')
      return
    }
    if (q * s > 100000) {
      setError('Total bits (qubits × shots) cannot exceed 100,000.')
      return
    }

    try {
      setLoading(true)
      const payload = {
        qubit_count: q,
        shot_count: s,
        backend_type: backendType,
        experiment_name: experimentName.trim(),
        description: description.trim(),
      }
      if (backendType === 'noisy_simulator') {
        payload.noise_configuration = {
          p_1_given_0: Number(p1Given0),
          p_0_given_1: Number(p0Given1),
        }
      }
      const exp = await quantumService.executeExperiment(payload)
      setResult(exp)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const histogramData = result?.measurement?.counts_summary
    ? Object.entries(result.measurement.counts_summary)
        .slice(0, 16)
        .map(([bitstring, count]) => ({
          name: bitstring,
          value: count,
          color: '#315B85',
        }))
    : []

  const zeroOneData = result
    ? [
        { name: '0 Bits', value: result.measurement.zero_count, color: '#315B85' },
        { name: '1 Bits', value: result.measurement.one_count, color: '#537A78' },
      ]
    : []

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#202B38]">
          Quantum Random Number Generator Workbench
        </h2>
        <p className="text-xs text-[#687586]">
          Configure a Hadamard-based superposition circuit, execute shot-by-shot measurements, and persist results to SQLite.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <form
          onSubmit={handleExecute}
          className="space-y-4 rounded-md border border-[#E1E5EA] bg-white p-4 lg:col-span-5"
        >
          <h3 className="text-sm font-semibold text-[#202B38]">Experiment Configuration</h3>

          <div>
            <label className="block text-xs font-medium text-[#202B38]">
              Experiment Name (optional)
            </label>
            <input
              type="text"
              value={experimentName}
              onChange={(e) => setExperimentName(e.target.value)}
              placeholder="e.g., 4-Qubit Ideal Baseline"
              className="mt-1 w-full rounded border border-[#E1E5EA] px-3 py-1.5 text-xs focus:border-[#315B85] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#202B38]">
                Qubits (1–16)
              </label>
              <input
                type="number"
                min={1}
                max={16}
                value={qubitCount}
                onChange={(e) => setQubitCount(e.target.value)}
                className="mt-1 w-full rounded border border-[#E1E5EA] px-3 py-1.5 text-xs focus:border-[#315B85] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202B38]">
                Shots (1–10,000)
              </label>
              <input
                type="number"
                min={1}
                max={10000}
                value={shotCount}
                onChange={(e) => setShotCount(e.target.value)}
                className="mt-1 w-full rounded border border-[#E1E5EA] px-3 py-1.5 text-xs focus:border-[#315B85] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202B38]">
              Quantum Backend
            </label>
            <select
              value={backendType}
              onChange={(e) => setBackendType(e.target.value)}
              className="mt-1 w-full rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs focus:border-[#315B85] focus:outline-none"
            >
              <option value="ideal_simulator">
                Ideal Quantum Simulator (StatevectorSampler)
              </option>
              <option value="noisy_simulator">
                Noisy Quantum Simulator (Aer Readout NoiseModel)
              </option>
              <option
                value="ibm_quantum"
                disabled={backends && !backends.ibm_quantum?.available}
              >
                IBM Quantum Hardware{' '}
                {backends && !backends.ibm_quantum?.available ? '(Unavailable - No Token)' : ''}
              </option>
            </select>
            {backends?.[backendType] && (
              <p className="mt-1 text-[11px] text-[#687586]">
                {backends[backendType].description}
              </p>
            )}
          </div>

          {backendType === 'noisy_simulator' && (
            <div className="grid grid-cols-2 gap-3 rounded border border-[#E1E5EA] bg-[#F5F6F8] p-3">
              <div>
                <label className="block text-[11px] font-medium text-[#202B38]">
                  P(measured 1 | state 0)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={1}
                  value={p1Given0}
                  onChange={(e) => setP1Given0(e.target.value)}
                  className="mt-1 w-full rounded border border-[#E1E5EA] bg-white px-2.5 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#202B38]">
                  P(measured 0 | state 1)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={1}
                  value={p0Given1}
                  onChange={(e) => setP0Given1(e.target.value)}
                  className="mt-1 w-full rounded border border-[#E1E5EA] bg-white px-2.5 py-1 text-xs"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#202B38]">
              Description / Notes (optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Purpose of this run..."
              className="mt-1 w-full rounded border border-[#E1E5EA] px-3 py-1.5 text-xs focus:border-[#315B85] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded border border-[#C14F4F]/40 bg-[#C14F4F]/5 px-3 py-2 text-xs text-[#C14F4F]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded bg-[#315B85] px-4 py-2 text-xs font-medium text-white hover:bg-[#274a6d] disabled:opacity-60"
          >
            {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {loading ? 'Executing Quantum Circuit...' : 'Execute Quantum Experiment'}
          </button>
        </form>

        <div className="space-y-4 lg:col-span-7">
          <ChartCard
            title="Quantum Circuit Architecture"
            subtitle="Hadamard (H) gates place each qubit into an equal superposition (|0⟩ + |1⟩)/√2 prior to Z-basis measurement."
          >
            <pre className="max-h-56 overflow-auto rounded border border-[#E1E5EA] bg-[#F5F6F8] p-3 font-mono text-[11px] leading-relaxed text-[#202B38]">
              {circuitDiagram || 'Loading circuit diagram...'}
            </pre>
            <p className="mt-2 text-[11px] text-[#687586]">
              Each shot collapses the n-qubit superposition into an n-bit outcome. Individual shots are retrieved in chronological order (not reconstructed from aggregated counts).
            </p>
          </ChartCard>

          {loading && <LoadingState message="Running Qiskit simulation and computing statistical tests..." />}

          {!loading && result && (
            <div className="rounded-md border border-[#E1E5EA] bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E5EA] pb-2.5">
                <div>
                  <span className="font-mono text-xs font-semibold text-[#315B85]">{result.id}</span>
                  <h3 className="text-sm font-semibold text-[#202B38]">{result.experiment_name}</h3>
                </div>
                <StatusIndicator status={result.statistics?.overall_status || result.execution_status} />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                  <div className="text-[#687586]">Total Bits</div>
                  <div className="mt-0.5 text-base font-semibold">{result.measurement.total_bits}</div>
                </div>
                <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                  <div className="text-[#687586]">Zero Count</div>
                  <div className="mt-0.5 text-base font-semibold">
                    {result.measurement.zero_count}{' '}
                    <span className="text-xs font-normal text-[#687586]">
                      ({result.measurement.zero_percentage.toFixed(2)}%)
                    </span>
                  </div>
                </div>
                <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                  <div className="text-[#687586]">One Count</div>
                  <div className="mt-0.5 text-base font-semibold">
                    {result.measurement.one_count}{' '}
                    <span className="text-xs font-normal text-[#687586]">
                      ({result.measurement.one_percentage.toFixed(2)}%)
                    </span>
                  </div>
                </div>
                <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                  <div className="text-[#687586]">Shannon Entropy</div>
                  <div className="mt-0.5 text-base font-semibold">
                    {result.statistics?.shannon_entropy?.entropy?.toFixed(5) ?? 'N/A'}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1 text-xs font-medium text-[#202B38]">
                  Generated Binary Output {result.measurement.is_truncated_preview ? '(First 512 bits)' : ''}
                </div>
                <div className="max-h-24 overflow-y-auto break-all rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5 font-mono text-[11px] text-[#202B38]">
                  {result.measurement.bitstream_preview}
                </div>
              </div>

              {result.execution_note && (
                <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] px-3 py-2 text-[11px] text-[#687586]">
                  {result.execution_note}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {!loading && result && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard title="Zero & One Distribution" subtitle="Total 0 and 1 bits measured">
            <DistributionChart data={zeroOneData} />
          </ChartCard>
          <ChartCard
            title="Measurement Outcome Histogram"
            subtitle="Frequency of distinct n-qubit basis states (up to 16 states shown)"
          >
            <DistributionChart data={histogramData} barColor="#537A78" />
          </ChartCard>
        </div>
      )}
    </div>
  )
}
