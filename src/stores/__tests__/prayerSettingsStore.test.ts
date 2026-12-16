import { MMKV } from 'react-native-mmkv';

/** One storage shared by every reload of the store, like MMKV on disk across restarts. */
const mockStorage = new MMKV();
const getStorage = () => mockStorage;

jest.mock('@/utils/localStore', () => ({ __esModule: true, default: () => mockStorage }));

type Store = typeof import('../prayerSettingsStore');

/** A fresh copy of the store module, as after an app restart (MMKV keeps its data). */
function loadStore(): Store {
  let store!: Store;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- isolateModules needs require
    store = require('../prayerSettingsStore');
  });
  return store;
}

beforeEach(() => {
  getStorage().clearAll();
});

describe('prayerSettingsStore', () => {
  it('starts every prayer Off, 5 minutes, no fixed time', () => {
    const store = loadStore();
    expect(store.getAllPrayerSettings()).toEqual({});
    expect(store.getPrayerSettings('Fajr')).toEqual({ type: 'off', offset: 5 });
    expect(store.getFixedTimes()).toEqual({});
  });

  it('keeps an edit across restarts', () => {
    loadStore().setPrayerSettings('Isha', { type: 'alarm', offset: 15, fixedTime: '20:00' });
    const store = loadStore();
    expect(store.getPrayerSettings('Isha')).toEqual({
      type: 'alarm',
      offset: 15,
      fixedTime: '20:00',
    });
    expect(store.getFixedTimes()).toEqual({ Isha: '20:00' });
  });

  it('sets every prayer for the reminder prompt', () => {
    const store = loadStore();
    store.setEveryPrayerReminder('notification', 5);
    expect(Object.keys(store.getAllPrayerSettings())).toEqual([
      'Fajr',
      'Thur',
      'Asr(S)',
      'Asr(H)',
      'Maghrib',
      'Isha',
    ]);
    expect(store.getPrayerSettings('Maghrib')).toEqual({ type: 'notification', offset: 5 });
  });

  it('resets every prayer and leaves the hidden list alone', () => {
    getStorage().set('disabledPrayerReminders', JSON.stringify(['Asr(H)']));
    const store = loadStore();
    store.setPrayerSettings('Isha', { type: 'off', offset: 30, fixedTime: '20:00' });
    store.resetPrayerSettings();
    expect(store.getPrayerSettings('Isha')).toEqual({ type: 'notification', offset: 5 });
    expect(store.getFixedTimes()).toEqual({});
    expect(getStorage().getString('disabledPrayerReminders')).toBe(JSON.stringify(['Asr(H)']));
  });

  it('notifies subscribers on change, with a new snapshot', () => {
    const store = loadStore();
    const before = store.getAllPrayerSettings();
    const listener = jest.fn();
    const unsubscribe = store.subscribePrayerSettings(listener);
    store.setPrayerSettings('Fajr', { type: 'alarm', offset: 10 });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getAllPrayerSettings()).not.toBe(before);
    unsubscribe();
    store.resetPrayerSettings();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
