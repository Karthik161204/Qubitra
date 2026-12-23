import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export default function ExperimentChart({ data, height = 240 }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-xs text-[#687586]">
        No experiment activity recorded yet.
      </div>
    )
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E1E5EA" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: '#687586' }}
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
          <Bar dataKey="experiments" name="Experiments" fill="#315B85" radius={[3, 3, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
