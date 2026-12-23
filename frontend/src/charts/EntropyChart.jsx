import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export default function EntropyChart({ data, height = 240 }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-xs text-[#687586]">
        No entropy measurements recorded yet.
      </div>
    )
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E1E5EA" />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 10, fill: '#687586' }}
            axisLine={{ stroke: '#E1E5EA' }}
            tickLine={false}
          />
          <YAxis
            domain={[0.8, 1.01]}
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
          <ReferenceLine
            y={1}
            stroke="#27835B"
            strokeDasharray="4 4"
            label={{ value: 'Max (1.0)', position: 'insideTopRight', fill: '#27835B', fontSize: 10 }}
          />
          <Line
            type="monotone"
            dataKey="entropy"
            stroke="#315B85"
            strokeWidth={2}
            dot={{ r: 3, fill: '#315B85' }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
