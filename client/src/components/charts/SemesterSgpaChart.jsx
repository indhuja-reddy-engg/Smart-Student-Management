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
      <p className="font-semibold text-navy-900">{point.label}</p>
      <p className="mt-1 text-muted">
        SGPA <span className="font-semibold text-navy-800">{point.sgpa}</span>
      </p>
      <p className="text-muted">{point.credits} credits</p>
    </div>
  );
}

/** SGPA for each completed semester. */
export default function SemesterSgpaChart({ data = [] }) {
  return (
    <div className="h-full min-h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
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
          <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f1ece2' }} />
          <Bar dataKey="sgpa" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
            {data.map((point) => (
              <Cell key={point.label} fill={point.current ? '#b4d3ca' : '#1f3d5e'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
