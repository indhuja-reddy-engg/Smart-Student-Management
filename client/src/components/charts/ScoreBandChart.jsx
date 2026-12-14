import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
      <p className="font-semibold text-navy-900">{point.label} average</p>
      <p className="mt-1 text-muted">
        <span className="font-semibold text-navy-800">{point.count}</span> students
      </p>
    </div>
  );
}

/** How many students sit in each average-score band. */
export default function ScoreBandChart({ data = [] }) {
  return (
    <div className="h-full min-h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e0d9ca" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#5d6b78', fontSize: 10 }}
            tickMargin={8}
            interval={0}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#5d6b78', fontSize: 11 }}
            width={48}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f1ece2' }} />
          <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={38} isAnimationActive={false}>
            {data.map((band) => (
              <Cell key={band.label} fill={band.label === 'Below 50' ? '#be123c' : '#1f3d5e'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
