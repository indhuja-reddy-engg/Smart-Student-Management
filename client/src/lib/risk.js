/** One place that turns a number into a colour and a word. */

export const riskLabel = (risk) =>
  risk === 'critical' ? 'Critical' : risk === 'at risk' ? 'At risk' : 'On track';

export const riskVariant = (risk) =>
  risk === 'critical' ? 'danger' : risk === 'at risk' ? 'warning' : 'success';

export const scoreTone = (pct) =>
  pct < 50 ? 'danger' : pct < 60 ? 'warning' : 'success';

export const attendanceTone = (pct) =>
  pct < 75 ? 'danger' : pct < 85 ? 'warning' : 'success';
