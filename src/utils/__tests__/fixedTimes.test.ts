import { applyFixedTimes } from '../fixedTimes';

const DAY = {
  Fajr: '05:12',
  Thur: '12:31',
  'Asr(H)': '16:48',
  Maghrib: '18:10',
  Isha: '19:42',
};

describe('applyFixedTimes', () => {
  it('replaces only prayers with a fixed time', () => {
    expect(applyFixedTimes(DAY, { Isha: '20:00' })).toEqual({ ...DAY, Isha: '20:00' });
  });

  it('keeps the key order when a fixed time crosses a neighbour', () => {
    const result = applyFixedTimes(DAY, { Maghrib: '16:30' });
    expect(Object.keys(result)).toEqual(Object.keys(DAY));
    expect(result.Maghrib).toBe('16:30');
  });

  it('ignores fixed times for prayers not in the day', () => {
    expect(applyFixedTimes(DAY, { 'Asr(S)': '15:00' })).toEqual(DAY);
  });

  it('returns the same times when nothing is fixed', () => {
    expect(applyFixedTimes(DAY, {})).toEqual(DAY);
  });
});
