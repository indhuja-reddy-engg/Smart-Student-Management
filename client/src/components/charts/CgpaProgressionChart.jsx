import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;

  return (
    <div className="rounded-md border border-line bg-paper px-3 py-2 text-xs shadow-float">
      <p className="font-semibold text-navy-900">{point.label}</p>
      <p className="mt-1 text-muted">
        CGPA <span className="font-semibold text-navy-800">{point.cgpa}</span>
      </p>
    </div>
  );
}

/** CGPA after each semester, from the stored subject results. */
export default function CgpaProgressionChart({ data = [] }) {
  return (
    <div className="h-full min-h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 10, left: -22, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e0d9ca" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#5d6b78', fontSize: 11 }}
            tickMargin={8}
          />
          <YAxis
            domain={[0, 10]}
            ticks={[0, 2, 4, 6, 8, 10]}
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#5d6b78', fontSize: 11 }}
            width={46}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#b4d3ca' }} />
          <Line
            type="monotone"
            dataKey="cgpa"
            stroke="#31655d"
            strokeWidth={2}
            dot={{ r: 3, fill: '#28524c', strokeWidth: 0 }}
            activeDot={{ r: 5, strokeWidth: 0, fill: '#21423e' }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
