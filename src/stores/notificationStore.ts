import getStorage from '@/utils/localStore';

// --- Pause all reminders ---

let pausedListeners: (() => void)[] = [];

export function subscribeRemindersPaused(listener: () => void) {
  pausedListeners = [...pausedListeners, listener];
  return () => {
    pausedListeners = pausedListeners.filter((l) => l !== listener);
  };
}

/** Whether Pause all reminders is on: no prayer gets a reminder, settings are kept. */
export function isRemindersPaused(): boolean {
  return getStorage().getBoolean('remindersPaused') ?? false;
}

/** Turns Pause all reminders on or off. Callers re-sync reminders afterwards. */
export function setRemindersPaused(paused: boolean): void {
  getStorage().set('remindersPaused', paused);
  for (const listener of pausedListeners) {
    listener();
  }
}

// --- Reminder prompt (one-time "Get prayer reminders?" popup on Home) ---

export function hasSeenReminderPrompt(): boolean {
  return getStorage().getBoolean('reminderPromptSeen') ?? false;
}

export function setReminderPromptSeen(): void {
  getStorage().set('reminderPromptSeen', true);
}

// --- Disabled prayers ---

let disabledPrayerListeners: (() => void)[] = [];
let disabledPrayersSnapshot: string[] | null = null;

export function subscribeDisabledPrayers(listener: () => void) {
  disabledPrayerListeners = [...disabledPrayerListeners, listener];
  return () => {
    disabledPrayerListeners = disabledPrayerListeners.filter((l) => l !== listener);
  };
}

export function getDisabledPrayers(): string[] {
  if (!disabledPrayersSnapshot) {
    const raw = getStorage().getString('disabledPrayerReminders');
    disabledPrayersSnapshot = raw ? (JSON.parse(raw) as string[]) : [];
  }
  return disabledPrayersSnapshot;
}

export function setDisabledPrayers(prayers: string[]): void {
  getStorage().set('disabledPrayerReminders', JSON.stringify(prayers));
  disabledPrayersSnapshot = prayers;
  for (const listener of disabledPrayerListeners) {
    listener();
  }
}
