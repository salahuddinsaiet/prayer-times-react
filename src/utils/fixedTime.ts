/** `HH:MM` (24 h) as a `Date` on `base`'s day, for the time picker's value. */
export function timeToDate(time: string, base: Date = new Date()): Date {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date(base);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

/** A `Date`'s local time as `HH:MM` (24 h), as fixed times are saved. */
export function dateToTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}
