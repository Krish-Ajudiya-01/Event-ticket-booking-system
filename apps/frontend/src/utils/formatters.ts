export function formatCurrency(value: string | number): string {
  const num = typeof value === 'string' ? Number(value) : value;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatLocalDateTime(isoUtc: string): string {
  const date = new Date(isoUtc);
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function isEventPast(startsAt: string): boolean {
  return new Date(startsAt).getTime() <= Date.now();
}
