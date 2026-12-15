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
      <p className="font-semibold text-navy-900">{point.title}</p>
      <p className="mt-1 text-muted">{point.code}</p>
      <p className="text-muted">
        <span className="font-semibold text-navy-800">{point.pct}%</span> of the total marks
      </p>
    </div>
  );
}

/** Marks as a share of the maximum, for the selected semester. */
export default function SubjectPerformanceChart({ data = [] }) {
  return (
    <div className="h-full min-h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e0d9ca" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#5d6b78', fontSize: 11 }}
            tickFormatter={(value) => `${value}%`}
          />
          <YAxis
            type="category"
            dataKey="code"
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#5d6b78', fontSize: 11 }}
            width={62}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f1ece2' }} />
          <Bar dataKey="pct" radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}>
            {data.map((point) => (
              <Cell key={point.code} fill={point.pct < 40 ? '#be123c' : point.pct < 60 ? '#b45309' : '#3f7a71'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
