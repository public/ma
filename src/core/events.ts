/* Events in time, as the parts drawn from a system's data take them (<ma-history>, <ma-tick-rule>). */

/** One event: when it happened, and its state ("failed" is drawn in colour A). */
export interface TimedEvent { time: number | string | Date; state?: string }

/** A time as ms since the epoch: a number, a numeric string, an ISO date or a Date. */
export function timeOf(t: number | string | Date): number {
  if (typeof t === 'number') return t;
  if (t instanceof Date) return t.getTime();
  return /^\s*-?\d+(\.\d+)?\s*$/.test(t) ? Number(t) : new Date(t).getTime();
}

/** The earliest and latest times of some events (a loop, so any number of events), or null. */
export function spanOf(events: readonly TimedEvent[]): { from: number; to: number } | null {
  let from = Infinity, to = -Infinity;
  for (const e of events) { const t = timeOf(e.time); if (t < from) from = t; if (t > to) to = t; }
  return from <= to ? { from, to } : null;
}

/** A given time, or undefined when it is unset or empty. */
export const given = (v: number | string | Date | undefined): number | undefined => v !== undefined && v !== '' ? timeOf(v) : undefined;
