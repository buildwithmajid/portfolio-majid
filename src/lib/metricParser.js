/**
 * Parses leading numeric metrics like "98.7%", "31 APIs", "3.80 / 4.00"
 * for smooth count-up animation; returns null for non-numeric strings like "AES-256-GCM".
 */
export function parseMetricValue(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d+(?:\.\d+)?)(.*)$/);
  if (!match) return null;
  const numStr = match[1];
  const numeric = Number.parseFloat(numStr);
  if (!Number.isFinite(numeric)) return null;
  const dotIdx = numStr.indexOf('.');
  const decimals = dotIdx >= 0 ? numStr.length - dotIdx - 1 : 0;
  return {
    numeric,
    decimals,
    suffix: match[2] || '',
  };
}

export function formatMetricFrame(parsed, progress) {
  const clamped = Math.max(0, Math.min(1, progress));
  const value = parsed.numeric * clamped;
  return `${value.toFixed(parsed.decimals)}${parsed.suffix}`;
}
