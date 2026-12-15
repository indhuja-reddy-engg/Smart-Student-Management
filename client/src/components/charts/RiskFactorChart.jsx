import { cn } from '../../lib/cn';

/**
 * Per-student model factors. Each bar shows how many risk-score points the
 * factor adds (rose) or removes (emerald) for this student.
 */
export default function RiskFactorChart({ data = [] }) {
  if (data.length === 0) {
    return (
      <p className="px-5 py-10 text-center text-sm text-muted">
        No factor changes this student's risk score by a measurable amount.
      </p>
    );
  }

  const max = Math.max(...data.map((factor) => Math.abs(factor.impact)), 1);

  return (
    <ul className="space-y-3 px-5 py-4">
      {data.map((factor) => {
        const raises = factor.direction === 'increases_risk';
        const width = Math.max(4, Math.round((Math.abs(factor.impact) / max) * 100));
        const points = Math.round(Math.abs(factor.impact) * 10) / 10;

        return (
          <li key={factor.key}>
            <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
              <span className="font-medium text-navy-900">{factor.label}</span>
              <span className="tabular text-muted">{factor.displayValue}</span>
              <span
                className={cn(
                  'ml-auto font-semibold tabular',
                  raises ? 'text-rose-700' : 'text-emerald-700'
                )}
              >
                {raises ? '+' : '−'}
                {points} risk pts
              </span>
            </div>
            <span className="mt-1.5 block h-2 w-full overflow-hidden rounded-full bg-sand">
              <span
                className={cn('block h-full rounded-full', raises ? 'bg-rose-500' : 'bg-emerald-600')}
                style={{ width: `${width}%` }}
              />
            </span>
          </li>
        );
      })}
      <li className="pt-1 text-[11px] text-muted">
        Positive points show how much the factor raises this student's risk score. Negative
        points show how much it lowers the score.
      </li>
    </ul>
  );
}
