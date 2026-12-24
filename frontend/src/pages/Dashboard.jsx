import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Play, Activity, FlaskConical, History, FileText } from 'lucide-react'
import { experimentService } from '../services/experimentService'
import MetricCard from '../components/MetricCard'
import ChartCard from '../components/ChartCard'
import DataTable from '../components/DataTable'
import StatusIndicator from '../components/StatusIndicator'
import LoadingState from '../components/LoadingState'
import EmptyState from '../components/EmptyState'
import ComparisonChart from '../charts/ComparisonChart'
import EntropyChart from '../charts/EntropyChart'
import ExperimentChart from '../charts/ExperimentChart'

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        setLoading(true)
        const res = await experimentService.getDashboard()
        if (active) setData(res)
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [])

  if (loading) return <LoadingState message="Loading research dashboard metrics..." />

  if (error) {
    return (
      <div className="rounded-md border border-[#C14F4F]/40 bg-[#C14F4F]/5 p-4 text-xs text-[#C14F4F]">
        Failed to load dashboard: {error}
      </div>
    )
  }

  const quickActions = (
    <div className="flex flex-wrap gap-2">
      <Link
        to="/workbench"
        className="inline-flex items-center gap-1.5 rounded bg-[#315B85] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#274a6d]"
      >
        <Play className="h-3.5 w-3.5" />
        New Quantum Experiment
      </Link>
      <Link
        to="/statistics"
        className="inline-flex items-center gap-1.5 rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs font-medium text-[#202B38] hover:bg-[#F5F6F8]"
      >
        <Activity className="h-3.5 w-3.5" />
        Statistical Lab
      </Link>
      <Link
        to="/noise"
        className="inline-flex items-center gap-1.5 rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs font-medium text-[#202B38] hover:bg-[#F5F6F8]"
      >
        <FlaskConical className="h-3.5 w-3.5" />
        Noise Lab
      </Link>
      <Link
        to="/history"
        className="inline-flex items-center gap-1.5 rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs font-medium text-[#202B38] hover:bg-[#F5F6F8]"
      >
        <History className="h-3.5 w-3.5" />
        History
      </Link>
      <Link
        to="/reports"
        className="inline-flex items-center gap-1.5 rounded border border-[#E1E5EA] bg-white px-3 py-1.5 text-xs font-medium text-[#202B38] hover:bg-[#F5F6F8]"
      >
        <FileText className="h-3.5 w-3.5" />
        Generate Report
      </Link>
    </div>
  )

  if (!data || data.empty) {
    return (
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-[#202B38]">Platform Overview</h2>
            <p className="text-xs text-[#687586]">
              Summary of quantum random number generation experiments and statistical validations.
            </p>
          </div>
          {quickActions}
        </div>
        <EmptyState
          title="No Quantum Experiments Recorded Yet"
          description="This installation has no saved experiments in SQLite. Launch an experiment in the Quantum Workbench or Noise Laboratory to generate real measurement data and statistical metrics."
          action={
            <Link
              to="/workbench"
              className="inline-flex items-center gap-1.5 rounded bg-[#315B85] px-4 py-2 text-xs font-medium text-white hover:bg-[#274a6d]"
            >
              <Play className="h-3.5 w-3.5" />
              Open Quantum Workbench
            </Link>
          }
        />
      </div>
    )
  }

  const { metrics, latest_experiment: latest, recent_activity: recent, charts } = data

  const activityColumns = [
    {
      key: 'id',
      label: 'ID',
      render: (r) => <span className="font-mono text-[11px] font-medium text-[#315B85]">{r.id}</span>,
    },
    { key: 'experiment_name', label: 'Experiment' },
    { key: 'backend_type', label: 'Backend' },
    {
      key: 'bits',
      label: 'Bits',
      render: (r) => r.measurement?.total_bits?.toLocaleString() ?? 0,
    },
    {
      key: 'entropy',
      label: 'Entropy',
      render: (r) =>
        r.statistics?.shannon_entropy?.entropy != null
          ? r.statistics.shannon_entropy.entropy.toFixed(5)
          : 'N/A',
    },
    {
      key: 'status',
      label: 'Validation',
      render: (r) => <StatusIndicator status={r.statistics?.overall_status || r.execution_status} />,
    },
  ]

  const testSummaryColumns = [
    { key: 'test', label: 'Statistical Test' },
    { key: 'PASS', label: 'PASS' },
    { key: 'FAIL', label: 'FAIL' },
    { key: 'INCONCLUSIVE', label: 'INCONCLUSIVE' },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-[#202B38]">Platform Overview</h2>
          <p className="text-xs text-[#687586]">
            Metrics computed directly from saved SQLite experiment records.
          </p>
        </div>
        {quickActions}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <MetricCard label="Total Experiments" value={metrics.total_experiments} />
        <MetricCard label="Quantum Shots" value={metrics.total_executions.toLocaleString()} />
        <MetricCard label="Total Bits Generated" value={metrics.total_bits.toLocaleString()} />
        <MetricCard
          label="Avg Shannon Entropy"
          value={metrics.average_entropy !== null ? metrics.average_entropy.toFixed(5) : 'N/A'}
          subtext="Theoretical max: 1.00000"
        />
        <MetricCard
          label="Tests Passed"
          value={metrics.tests_passed_count}
          subtext="Chi-Square & Runs"
          tone="success"
        />
        <MetricCard
          label="Needs Attention"
          value={metrics.experiments_attention_count}
          subtext="Failed test or H < 0.95"
          tone={metrics.experiments_attention_count > 0 ? 'warning' : 'default'}
        />
      </div>

      {latest && (
        <div className="rounded-md border border-[#E1E5EA] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E5EA] pb-2.5">
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#687586]">
                Latest Experiment
              </span>
              <h3 className="text-sm font-semibold text-[#202B38]">
                {latest.experiment_name} ({latest.id})
              </h3>
            </div>
            <StatusIndicator status={latest.statistics?.overall_status || latest.execution_status} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
            <div>
              <span className="text-[#687586]">Backend:</span>{' '}
              <span className="font-medium">{latest.backend_type}</span>
            </div>
            <div>
              <span className="text-[#687586]">Config:</span>{' '}
              <span className="font-medium">
                {latest.qubit_count}q × {latest.shot_count} shots
              </span>
            </div>
            <div>
              <span className="text-[#687586]">Total Bits:</span>{' '}
              <span className="font-medium">{latest.measurement?.total_bits}</span>
            </div>
            <div>
              <span className="text-[#687586]">0 / 1 Split:</span>{' '}
              <span className="font-medium">
                {latest.measurement?.zero_percentage.toFixed(2)}% /{' '}
                {latest.measurement?.one_percentage.toFixed(2)}%
              </span>
            </div>
            <div>
              <span className="text-[#687586]">Entropy:</span>{' '}
              <span className="font-medium">
                {latest.statistics?.shannon_entropy?.entropy?.toFixed(5) ?? 'N/A'}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard
          title="Quantum vs Classical PRNG Comparison"
          subtitle="Latest quantum experiment compared against a matching-length NumPy PCG64 stream"
        >
          <ComparisonChart
            data={charts.quantum_vs_classical}
            seriesA={{ key: 'Quantum', color: '#315B85' }}
            seriesB={{ key: 'Classical', color: '#537A78' }}
          />
        </ChartCard>

        <ChartCard
          title="Ideal vs Noisy Simulation Comparison"
          subtitle="Average 0/1 bit percentages across saved ideal and noisy simulator runs"
        >
          <ComparisonChart
            data={charts.ideal_vs_noisy}
            xKey="metric"
            seriesA={{ key: 'Ideal', color: '#315B85' }}
            seriesB={{ key: 'Noisy', color: '#C58A32' }}
          />
        </ChartCard>

        <ChartCard
          title="Measured Shannon Entropy Trend"
          subtitle="Chronological entropy across recent experiments"
        >
          <EntropyChart data={charts.entropy_series} />
        </ChartCard>

        <ChartCard
          title="Experiment Activity"
          subtitle="Number of recorded experiments per day"
        >
          <ExperimentChart data={charts.activity_series} />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <ChartCard title="Statistical Test Summary" subtitle="Aggregate pass/fail counts">
            <DataTable columns={testSummaryColumns} rows={charts.test_summary} />
          </ChartCard>
        </div>
        <div className="lg:col-span-2">
          <ChartCard title="Recent Experiment Activity" subtitle="Most recent runs stored in SQLite">
            <DataTable columns={activityColumns} rows={recent} />
          </ChartCard>
        </div>
      </div>
    </div>
  )
}
