import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export default function ComparisonChart({
  data,
  seriesA = { key: 'Quantum', color: '#315B85' },
  seriesB = { key: 'Classical', color: '#537A78' },
  xKey = 'name',
  height = 240,
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-xs text-[#687586]">
        No comparison data available.
      </div>
    )
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E1E5EA" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 11, fill: '#687586' }}
            axisLine={{ stroke: '#E1E5EA' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#687586' }}
            axisLine={{ stroke: '#E1E5EA' }}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E1E5EA',
              fontSize: '12px',
              borderRadius: '4px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '11px' }} />
          <Bar dataKey={seriesA.key} fill={seriesA.color} radius={[3, 3, 0, 0]} maxBarSize={42} />
          <Bar dataKey={seriesB.key} fill={seriesB.color} radius={[3, 3, 0, 0]} maxBarSize={42} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
