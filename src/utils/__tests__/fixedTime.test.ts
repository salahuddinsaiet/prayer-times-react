import { dateToTime, timeToDate } from '@/utils/fixedTime';

describe('timeToDate', () => {
  it("sets the time on the base date's day", () => {
    const base = new Date(2026, 11, 13, 9, 30, 45);
    const date = timeToDate('20:05', base);
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(13);
    expect(date.getHours()).toBe(20);
    expect(date.getMinutes()).toBe(5);
    expect(date.getSeconds()).toBe(0);
  });

  it('leaves the base date unchanged', () => {
    const base = new Date(2026, 11, 13, 9, 30);
    timeToDate('00:15', base);
    expect(base.getHours()).toBe(9);
  });
});

describe('dateToTime', () => {
  it('pads hours and minutes', () => {
    expect(dateToTime(new Date(2026, 0, 1, 5, 2))).toBe('05:02');
  });

  it('uses 24-hour time', () => {
    expect(dateToTime(new Date(2026, 0, 1, 23, 59))).toBe('23:59');
    expect(dateToTime(new Date(2026, 0, 1, 0, 0))).toBe('00:00');
  });

  it('round-trips with timeToDate', () => {
    expect(dateToTime(timeToDate('19:42'))).toBe('19:42');
  });
});
