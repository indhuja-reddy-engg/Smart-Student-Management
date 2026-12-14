import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatShortDate } from '../../lib/format';

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;

  return (
    <div className="rounded-md border border-line bg-paper px-3 py-2 text-xs shadow-float">
      <p className="font-semibold text-navy-900">{point.label}</p>
      <p className="mt-1 text-muted">
        <span className="font-semibold text-navy-800">{point.pct}%</span> attended
      </p>
      <p className="text-muted">
        {point.present} of {point.total} records
      </p>
    </div>
  );
}

/** Weekly attendance from the stored records. */
export default function AttendanceTrendChart({ data = [] }) {
  const points = data.map((row) => ({
    label: formatShortDate(row.week),
    pct: row.pct,
    present: row.present,
    total: row.total,
  }));

  return (
    <div className="h-full min-h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="attendanceFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3f7a71" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#3f7a71" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e0d9ca" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#5d6b78', fontSize: 11 }}
            tickMargin={8}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#5d6b78', fontSize: 11 }}
            tickFormatter={(value) => `${value}%`}
            width={44}
          />
          <ReferenceLine y={75} stroke="#b45309" strokeDasharray="4 4" strokeOpacity={0.5} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#b4d3ca' }} />
          <Area
            type="monotone"
            dataKey="pct"
            stroke="#31655d"
            strokeWidth={2}
            fill="url(#attendanceFill)"
            isAnimationActive={false}
            activeDot={{ r: 4, strokeWidth: 0, fill: '#28524c' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
