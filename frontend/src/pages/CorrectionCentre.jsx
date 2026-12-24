import { useEffect, useState } from 'react'
import { Copy, Download, SlidersHorizontal } from 'lucide-react'
import { analysisService } from '../services/analysisService'
import { experimentService } from '../services/experimentService'
import ChartCard from '../components/ChartCard'
import StatusIndicator from '../components/StatusIndicator'
import LoadingState from '../components/LoadingState'
import ComparisonChart from '../charts/ComparisonChart'

export default function CorrectionCentre() {
  const [experiments, setExperiments] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [useCorrected, setUseCorrected] = useState(false)

  const [extResult, setExtResult] = useState(null)
  const [minVal, setMinVal] = useState(1)
  const [maxVal, setMaxVal] = useState(100)
  const [intCount, setIntCount] = useState(10)
  const [intResult, setIntResult] = useState(null)

  const [hexLength, setHexLength] = useState(32)
  const [hexResult, setHexResult] = useState(null)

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

  const handleExtract = async () => {
    if (!selectedId) return
    setError('')
    try {
      setLoading(true)
      const res = await analysisService.applyExtraction({ experiment_id: selectedId })
      setExtResult(res)
      // Refresh list so corrected flag updates
      const list = await experimentService.list({ limit: 100 })
      setExperiments(list.experiments || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateIntegers = async (e) => {
    e.preventDefault()
    if (!selectedId) return
    setError('')
    try {
      const res = await analysisService.generateIntegers({
        experiment_id: selectedId,
        use_corrected: useCorrected,
        min_val: Number(minVal),
        max_val: Number(maxVal),
        count: Number(intCount),
      })
      setIntResult(res)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleGenerateHex = async (e) => {
    e.preventDefault()
    if (!selectedId) return
    setError('')
    try {
      const res = await analysisService.generateHex({
        experiment_id: selectedId,
        use_corrected: useCorrected,
        hex_length: Number(hexLength),
      })
      setHexResult(res)
    } catch (err) {
      setError(err.message)
    }
  }

  const copyText = (text) => {
    navigator.clipboard?.writeText(text)
  }

  const downloadHex = () => {
    if (!hexResult) return
    const blob = new Blob([hexResult.hex_string], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${selectedId}_hex.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const selectedExp = experiments.find((e) => e.id === selectedId)
  const hasCorrected = Boolean(selectedExp?.extraction || extResult?.experiment_id === selectedId)

  const distCompareData = extResult
    ? [
        {
          name: '0-Bit %',
          Raw: Number(((extResult.extraction.raw_zero_count / extResult.extraction.input_bit_count) * 100).toFixed(2)),
          Corrected: extResult.extraction.output_bit_count
            ? Number(((extResult.extraction.corrected_zero_count / extResult.extraction.output_bit_count) * 100).toFixed(2))
            : 0,
        },
        {
          name: '1-Bit %',
          Raw: Number(((extResult.extraction.raw_one_count / extResult.extraction.input_bit_count) * 100).toFixed(2)),
          Corrected: extResult.extraction.output_bit_count
            ? Number(((extResult.extraction.corrected_one_count / extResult.extraction.output_bit_count) * 100).toFixed(2))
            : 0,
        },
      ]
    : []

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#202B38]">Correction & Utility Centre</h2>
        <p className="text-xs text-[#687586]">
          Apply Von Neumann debiasing extraction, generate unbiased bounded integers via rejection sampling, and convert bitstreams to hexadecimal.
        </p>
      </div>

      <div className="rounded-md border border-[#E1E5EA] bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#202B38]">Source Experiment</label>
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value)
                setExtResult(null)
                setIntResult(null)
                setHexResult(null)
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
          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#202B38]">
              <input
                type="checkbox"
                disabled={!hasCorrected}
                checked={useCorrected}
                onChange={(e) => setUseCorrected(e.target.checked)}
              />
              Use Von Neumann corrected stream for Integer &amp; Hex utilities
            </label>
          </div>
        </div>

        {error && (
          <div className="rounded border border-[#C14F4F]/40 bg-[#C14F4F]/5 px-3 py-2 text-xs text-[#C14F4F]">
            {error}
          </div>
        )}
      </div>

      {/* A. Von Neumann Extractor */}
      <ChartCard
        title="A. Von Neumann Randomness Extractor"
        subtitle="Non-overlapping pairs: 01 → 0, 10 → 1, 00 & 11 → Discard"
        action={
          <button
            type="button"
            disabled={!selectedId || loading}
            onClick={handleExtract}
            className="inline-flex items-center gap-1.5 rounded bg-[#315B85] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#274a6d] disabled:opacity-50"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Apply Extraction
          </button>
        }
      >
        {loading && <LoadingState message="Applying Von Neumann extraction and re-testing..." />}
        {!loading && extResult && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
              <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                <div className="text-[#687586]">Input Bits</div>
                <div className="mt-0.5 text-base font-semibold">{extResult.extraction.input_bit_count}</div>
              </div>
              <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                <div className="text-[#687586]">Output Bits</div>
                <div className="mt-0.5 text-base font-semibold">{extResult.extraction.output_bit_count}</div>
              </div>
              <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                <div className="text-[#687586]">Retained Pairs</div>
                <div className="mt-0.5 text-base font-semibold">{extResult.extraction.retained_pair_count}</div>
              </div>
              <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                <div className="text-[#687586]">Discarded Pairs</div>
                <div className="mt-0.5 text-base font-semibold">{extResult.extraction.discarded_pair_count}</div>
              </div>
              <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                <div className="text-[#687586]">Efficiency</div>
                <div className="mt-0.5 text-base font-semibold">{extResult.extraction.extraction_efficiency.toFixed(2)}%</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ComparisonChart
                data={distCompareData}
                seriesA={{ key: 'Raw', color: '#C58A32' }}
                seriesB={{ key: 'Corrected', color: '#27835B' }}
                height={200}
              />
              <div className="space-y-2 text-xs">
                <div className="font-semibold text-[#202B38]">Re-evaluated Statistical Status</div>
                <div className="flex items-center justify-between rounded border border-[#E1E5EA] p-2">
                  <span>Raw Stream</span>
                  <StatusIndicator status={extResult.raw_stats.overall_status} />
                </div>
                <div className="flex items-center justify-between rounded border border-[#E1E5EA] p-2">
                  <span>Corrected Stream</span>
                  <StatusIndicator status={extResult.corrected_stats?.overall_status || 'INCONCLUSIVE'} />
                </div>
                <p className="text-[11px] text-[#687586]">{extResult.extraction.limitation_note}</p>
              </div>
            </div>
          </div>
        )}
      </ChartCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* B. Unbiased Integer Generator */}
        <ChartCard
          title="B. Unbiased Bounded Integer Generator"
          subtitle="Uses rejection sampling to eliminate modulo bias"
        >
          <form onSubmit={handleGenerateIntegers} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#202B38]">Min</label>
                <input
                  type="number"
                  value={minVal}
                  onChange={(e) => setMinVal(e.target.value)}
                  className="mt-1 w-full rounded border border-[#E1E5EA] px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#202B38]">Max</label>
                <input
                  type="number"
                  value={maxVal}
                  onChange={(e) => setMaxVal(e.target.value)}
                  className="mt-1 w-full rounded border border-[#E1E5EA] px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#202B38]">Count</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={intCount}
                  onChange={(e) => setIntCount(e.target.value)}
                  className="mt-1 w-full rounded border border-[#E1E5EA] px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={!selectedId}
              className="rounded bg-[#315B85] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#274a6d] disabled:opacity-50"
            >
              Generate Integers
            </button>
          </form>

          {intResult && (
            <div className="mt-3 space-y-2 text-xs">
              <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5 font-mono">
                {intResult.integers.join(', ')}
              </div>
              <div className="text-[11px] text-[#687586]">
                Consumed {intResult.bits_consumed} of {intResult.bits_available} bits ({intResult.rejected_count} candidates rejected). Source: {intResult.source}.
              </div>
            </div>
          )}
        </ChartCard>

        {/* C. Hexadecimal Generator */}
        <ChartCard
          title="C. Hexadecimal String Generator"
          subtitle="Converts 4-bit nibbles from the selected bitstream"
        >
          <form onSubmit={handleGenerateHex} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#202B38]">
                Hex Length (characters, 4 bits each)
              </label>
              <input
                type="number"
                min={1}
                max={4096}
                value={hexLength}
                onChange={(e) => setHexLength(e.target.value)}
                className="mt-1 w-40 rounded border border-[#E1E5EA] px-2.5 py-1.5 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={!selectedId}
              className="rounded bg-[#537A78] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#436462] disabled:opacity-50"
            >
              Generate Hexadecimal
            </button>
          </form>

          {hexResult && (
            <div className="mt-3 space-y-2 text-xs">
              <div className="break-all rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5 font-mono">
                {hexResult.hex_string}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => copyText(hexResult.hex_string)}
                  className="inline-flex items-center gap-1 rounded border border-[#E1E5EA] px-2.5 py-1 text-[11px]"
                >
                  <Copy className="h-3 w-3" /> Copy
                </button>
                <button
                  type="button"
                  onClick={downloadHex}
                  className="inline-flex items-center gap-1 rounded border border-[#E1E5EA] px-2.5 py-1 text-[11px]"
                >
                  <Download className="h-3 w-3" /> Download
                </button>
              </div>
              <p className="text-[11px] text-[#687586]">{hexResult.security_note}</p>
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  )
}
