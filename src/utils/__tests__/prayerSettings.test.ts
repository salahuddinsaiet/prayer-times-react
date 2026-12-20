import {
  fixedTimesOf,
  resetAll,
  settingsFor,
  withEveryReminder,
  type PrayerSettingsMap,
} from '../prayerSettings';

const LABELS = ['Fajr', 'Thur', 'Isha'];

describe('settingsFor', () => {
  it('returns the saved settings', () => {
    expect(settingsFor({ Fajr: { type: 'alarm', offset: 10 } }, 'Fajr')).toEqual({
      type: 'alarm',
      offset: 10,
    });
  });

  it('falls back to Off, 5 minutes, no fixed time', () => {
    expect(settingsFor({}, 'Fajr')).toEqual({ type: 'off', offset: 5 });
  });
});

describe('withEveryReminder', () => {
  it('sets every prayer and keeps fixed times', () => {
    const all: PrayerSettingsMap = { Isha: { type: 'off', offset: 15, fixedTime: '20:00' } };
    expect(withEveryReminder(all, LABELS, 'notification', 5)).toEqual({
      Fajr: { type: 'notification', offset: 5 },
      Thur: { type: 'notification', offset: 5 },
      Isha: { type: 'notification', offset: 5, fixedTime: '20:00' },
    });
  });

  it('also covers saved prayers outside the label list', () => {
    const all: PrayerSettingsMap = { Other: { type: 'off', offset: 5 } };
    expect(withEveryReminder(all, [], 'alarm', 10)).toEqual({
      Other: { type: 'alarm', offset: 10 },
    });
  });
});

describe('resetAll', () => {
  it('sets every prayer to Notification, 5 minutes, and deletes fixed times', () => {
    const all: PrayerSettingsMap = {
      Fajr: { type: 'alarm', offset: 30 },
      Isha: { type: 'off', offset: 0, fixedTime: '20:00' },
    };
    expect(resetAll(all, LABELS)).toEqual({
      Fajr: { type: 'notification', offset: 5 },
      Thur: { type: 'notification', offset: 5 },
      Isha: { type: 'notification', offset: 5 },
    });
  });
});

describe('fixedTimesOf', () => {
  it('lists only prayers with a fixed time', () => {
    expect(
      fixedTimesOf({
        Fajr: { type: 'alarm', offset: 10 },
        Isha: { type: 'off', offset: 5, fixedTime: '20:00' },
      })
    ).toEqual({ Isha: '20:00' });
  });
});
