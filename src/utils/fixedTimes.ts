import type { DayTimes } from '@/utils/monthTimes';

/**
 * A day's effective times: each prayer's fixed time replaces its published one.
 * Keeps the key order (rows stay Fajr → Isha) and ignores fixed times for prayers not in `times`.
 */
export function applyFixedTimes(times: DayTimes, fixed: Record<string, string>): DayTimes {
  const result: DayTimes = {};
  for (const [label, time] of Object.entries(times)) {
    result[label] = fixed[label] ?? time;
  }
  return result;
}
