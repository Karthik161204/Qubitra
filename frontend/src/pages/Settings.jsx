import { useEffect, useState } from 'react'
import { quantumService } from '../services/quantumService'
import ChartCard from '../components/ChartCard'
import StatusIndicator from '../components/StatusIndicator'
import LoadingState from '../components/LoadingState'

export default function Settings() {
  const [health, setHealth] = useState(null)
  const [backends, setBackends] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([quantumService.getHealth(), quantumService.getBackends()])
      .then(([h, b]) => {
        setHealth(h)
        setBackends(b)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingState message="Inspecting backend environment..." />

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#202B38]">
          Platform Settings &amp; Environment
        </h2>
        <p className="text-xs text-[#687586]">
          Runtime versions, configurable execution limits, and quantum backend availability.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Backend & Software Versions" subtitle="Reported by Flask /api/health">
          {health ? (
            <dl className="grid grid-cols-2 gap-2 text-xs">
              {Object.entries(health.versions || {}).map(([k, v]) => (
                <div key={k} className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                  <dt className="text-[#687586]">{k}</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#202B38]">{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-xs text-[#C14F4F]">Unable to reach backend /api/health.</p>
          )}
        </ChartCard>

        <ChartCard title="Execution Limits" subtitle="Server-enforced validation bounds">
          {health?.limits ? (
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                <dt className="text-[#687586]">Qubits Range</dt>
                <dd className="mt-0.5 font-mono font-semibold">
                  {health.limits.min_qubits} – {health.limits.max_qubits}
                </dd>
              </div>
              <div className="rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                <dt className="text-[#687586]">Shots Range</dt>
                <dd className="mt-0.5 font-mono font-semibold">
                  {health.limits.min_shots} – {health.limits.max_shots}
                </dd>
              </div>
              <div className="col-span-2 rounded border border-[#E1E5EA] bg-[#F5F6F8] p-2.5">
                <dt className="text-[#687586]">Maximum Bits per Run</dt>
                <dd className="mt-0.5 font-mono font-semibold">
                  {health.limits.max_total_bits.toLocaleString()} bits
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-[#687586]">Limits unavailable.</p>
          )}
        </ChartCard>
      </div>

      <ChartCard title="Quantum Backend Status" subtitle="Local simulators and optional IBM Quantum hardware">
        {backends ? (
          <div className="space-y-2.5 text-xs">
            {Object.entries(backends).map(([key, info]) => (
              <div
                key={key}
                className="flex items-start justify-between gap-3 rounded border border-[#E1E5EA] bg-[#F5F6F8] p-3"
              >
                <div>
                  <div className="font-semibold text-[#202B38]">{info.label}</div>
                  <div className="mt-0.5 text-[#687586]">{info.description}</div>
                </div>
                <StatusIndicator status={info.available ? 'AVAILABLE' : 'UNAVAILABLE'} />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#687586]">Backend status unavailable.</p>
        )}
      </ChartCard>
    </div>
  )
}
