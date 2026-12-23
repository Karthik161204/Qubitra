import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export default function DistributionChart({ data, height = 240, barColor = '#315B85' }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-xs text-[#687586]">
        No distribution data available.
      </div>
    )
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E1E5EA" vertical={false} />
          <XAxis
            dataKey="name"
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
          <Bar dataKey="value" radius={[3, 3, 0, 0]} maxBarSize={56}>
            {data.map((entry, idx) => (
              <Cell
                key={entry.name || idx}
                fill={entry.color || (idx % 2 === 0 ? barColor : '#537A78')}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
