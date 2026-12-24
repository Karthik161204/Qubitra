import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react'
import { experimentService } from '../services/experimentService'
import ChartCard from '../components/ChartCard'
import EmptyState from '../components/EmptyState'
import LoadingState from '../components/LoadingState'
import DistributionChart from '../charts/DistributionChart'

export default function BitstreamExplorer() {
  const [experiments, setExperiments] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [streamType, setStreamType] = useState('raw')
  const [offset, setOffset] = useState(0)
  const [blockSize, setBlockSize] = useState(256)
  const [jumpInput, setJumpInput] = useState('0')
  const [highlightIndex, setHighlightIndex] = useState(null)

  const [blockData, setBlockData] = useState(null)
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
    let active = true
    const loadBlock = async () => {
      try {
        setLoading(true)
        setError('')
        const data = await experimentService.getBitstream(selectedId, {
          offset,
          limit: blockSize,
          stream_type: streamType,
        })
        if (active) setBlockData(data)
      } catch (err) {
        if (active) {
          setError(err.message)
          setBlockData(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    loadBlock()
    return () => {
      active = false
    }
  }, [selectedId, streamType, offset, blockSize])

  const handleJump = (e) => {
    e.preventDefault()
    if (!blockData) return
    const pos = Math.max(0, Math.min(Number(jumpInput) || 0, Math.max(0, blockData.total_bits - 1)))
    const alignedOffset = Math.floor(pos / blockSize) * blockSize
    setOffset(alignedOffset)
    setHighlightIndex(pos)
  }

  const handleDownload = async () => {
    if (!blockData) return
    try {
      const full = await experimentService.getBitstream(selectedId, {
        offset: 0,
        limit: 2048,
        stream_type: streamType,
      })
      let content = full.block
      if (full.total_bits > 2048) {
        const chunks = [full.block]
        for (let cur = 2048; cur < full.total_bits; cur += 2048) {
          const next = await experimentService.getBitstream(selectedId, {
            offset: cur,
            limit: 2048,
            stream_type: streamType,
          })
          chunks.push(next.block)
        }
        content = chunks.join('')
      }
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${selectedId}_${streamType}_bitstream.txt`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.message)
    }
  }

  if (experiments.length === 0 && !loading) {
    return (
      <EmptyState
        title="No Bitstreams Available"
        description="Execute a quantum experiment in the Quantum Workbench first to inspect generated binary bitstreams."
      />
    )
  }

  const selectedExp = experiments.find((e) => e.id === selectedId)
  const hasCorrected = Boolean(selectedExp?.extraction)

  // Build map of indices belonging to consecutive identical-bit runs >= 4
  const runIndices = new Set()
  if (blockData?.long_runs_in_block) {
    for (const run of blockData.long_runs_in_block) {
      for (let k = run.start; k <= run.end; k++) {
        runIndices.add(k)
      }
    }
  }

  const bytes = []
  if (blockData?.block) {
    for (let i = 0; i < blockData.block.length; i += 8) {
      bytes.push({
        startIdx: offset + i,
        bits: blockData.block.slice(i, i + 8),
      })
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#202B38]">Bitstream Explorer</h2>
        <p className="text-xs text-[#687586]">
          Paginated inspection of chronological binary measurement outcomes, byte blocks, and consecutive identical-bit runs.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-md border border-[#E1E5EA] bg-white p-4">
        <div className="min-w-[220px] flex-1">
          <label className="block text-xs font-medium text-[#202B38]">Select Experiment</label>
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value)
              setStreamType('raw')
              setOffset(0)
              setHighlightIndex(null)
            }}
            className="mt-1 w-full rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs"
          >
            {experiments.map((exp) => (
              <option key={exp.id} value={exp.id}>
                {exp.id} — {exp.experiment_name} ({exp.measurement?.total_bits} bits)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#202B38]">Stream Type</label>
          <select
            value={streamType}
            onChange={(e) => {
              setStreamType(e.target.value)
              setOffset(0)
            }}
            className="mt-1 rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs"
          >
            <option value="raw">Raw Measurement Stream</option>
            <option value="corrected" disabled={!hasCorrected}>
              Von Neumann Corrected {!hasCorrected ? '(Not Extracted)' : ''}
            </option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#202B38]">Block Size</label>
          <select
            value={blockSize}
            onChange={(e) => {
              setBlockSize(Number(e.target.value))
              setOffset(0)
            }}
            className="mt-1 rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs"
          >
            <option value={128}>128 bits</option>
            <option value={256}>256 bits</option>
            <option value={512}>512 bits</option>
            <option value={1024}>1024 bits</option>
          </select>
        </div>

        <form onSubmit={handleJump} className="flex items-end gap-1.5">
          <div>
            <label className="block text-xs font-medium text-[#202B38]">Jump to Bit Index</label>
            <input
              type="number"
              min={0}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              className="mt-1 w-28 rounded border border-[#E1E5EA] px-2.5 py-1.5 text-xs"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded border border-[#E1E5EA] bg-[#F5F6F8] px-3 py-1.5 text-xs font-medium text-[#202B38] hover:bg-[#E1E5EA]/60"
          >
            <Search className="h-3.5 w-3.5" />
            Go
          </button>
        </form>

        <button
          type="button"
          onClick={handleDownload}
          disabled={!blockData}
          className="inline-flex items-center gap-1.5 rounded bg-[#315B85] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#274a6d] disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          Download Stream
        </button>
      </div>

      {error && (
        <div className="rounded border border-[#C14F4F]/40 bg-[#C14F4F]/5 p-3 text-xs text-[#C14F4F]">
          {error}
        </div>
      )}

      {loading && <LoadingState message="Loading bitstream block..." />}

      {!loading && blockData && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-4 rounded-md border border-[#E1E5EA] bg-white p-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E5EA] pb-2.5">
              <div className="text-xs text-[#202B38]">
                Showing bits{' '}
                <span className="font-mono font-semibold">
                  {offset}–{Math.min(offset + blockSize - 1, blockData.total_bits - 1)}
                </span>{' '}
                of <span className="font-semibold">{blockData.total_bits}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - blockSize))}
                  className="inline-flex items-center gap-1 rounded border border-[#E1E5EA] px-2.5 py-1 text-xs disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={offset + blockSize >= blockData.total_bits}
                  onClick={() => setOffset(offset + blockSize)}
                  className="inline-flex items-center gap-1 rounded border border-[#E1E5EA] px-2.5 py-1 text-xs disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {bytes.map((b) => (
                <div
                  key={b.startIdx}
                  className="rounded border border-[#E1E5EA] bg-[#F5F6F8] px-2.5 py-1.5 font-mono text-xs"
                >
                  <span className="mr-2 text-[10px] text-[#687586]">{b.startIdx}:</span>
                  {b.bits.split('').map((ch, idx) => {
                    const absIdx = b.startIdx + idx
                    const isTarget = highlightIndex === absIdx
                    const isRun = runIndices.has(absIdx)
                    return (
                      <span
                        key={absIdx}
                        title={`Bit #${absIdx}: ${ch}`}
                        className={`inline-block px-[1px] ${
                          isTarget
                            ? 'bg-[#315B85] font-bold text-white'
                            : isRun
                            ? 'bg-[#C58A32]/25 font-semibold text-[#202B38]'
                            : ''
                        }`}
                      >
                        {ch}
                      </span>
                    )
                  })}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#687586]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded bg-[#C58A32]/30" />
                Highlighted: Consecutive identical-bit run (&ge; 4 bits)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded bg-[#315B85]" />
                Searched bit position
              </span>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-4">
            <ChartCard title="Stream Frequency Distribution" subtitle="Full selected bitstream">
              <DistributionChart
                height={200}
                data={[
                  { name: '0 Bits', value: blockData.zero_count, color: '#315B85' },
                  { name: '1 Bits', value: blockData.one_count, color: '#537A78' },
                ]}
              />
            </ChartCard>

            <div className="rounded-md border border-[#E1E5EA] bg-white p-4 text-xs space-y-2">
              <h4 className="font-semibold text-[#202B38]">
                Consecutive Runs (&ge; 4) in Current Block
              </h4>
              {blockData.long_runs_in_block.length === 0 ? (
                <p className="text-[#687586]">No runs of length &ge; 4 in this block.</p>
              ) : (
                <ul className="max-h-40 space-y-1 overflow-y-auto font-mono text-[11px]">
                  {blockData.long_runs_in_block.map((r, i) => (
                    <li key={i} className="flex justify-between rounded bg-[#F5F6F8] px-2 py-1">
                      <span>
                        Bit '{r.bit}' × {r.length}
                      </span>
                      <span className="text-[#687586]">
                        [{r.start}..{r.end}]
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
