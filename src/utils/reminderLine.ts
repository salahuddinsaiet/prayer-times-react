import type { ReminderChoice } from './reminderPlan';

/** The small line under a prayer's name on Home that says which reminder it gets. */
export type ReminderLine = {
  /** Icon name in `iconType`'s set. */
  icon: 'bell' | 'bell-off' | 'alarm';
  /** Icon set registered in `app/_layout.tsx`. */
  iconType: 'feather' | 'material';
  /** Text, e.g. "Alarm at 05:02". */
  text: string;
};

type ReminderLineOptions = {
  /** The prayer's effective choice, from `reminderChoices`. */
  choice: ReminderChoice;
  /** The prayer's effective time, `HH:MM`. */
  time: string;
  /** Minutes before the prayer the reminder fires. */
  offset: number;
  /** Whether Pause all reminders is on. */
  paused: boolean;
  /** Whether notification permission is granted. */
  notificationsAllowed: boolean;
};

const MINUTES_PER_DAY = 24 * 60;

/** `time` minus `offset` minutes as 24 h `HH:MM`, wrapping to the previous evening. */
export function reminderTimeText(time: string, offset: number): string {
  const [hours, minutes] = time.split(':').map(Number);
  const total =
    (((hours * 60 + minutes - offset) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/**
 * What a prayer's reminder line shows. Paused wins over everything; without notification
 * permission every prayer shows "No reminder", whatever is saved.
 */
export function reminderLine({
  choice,
  time,
  offset,
  paused,
  notificationsAllowed,
}: ReminderLineOptions): ReminderLine {
  if (paused) return { icon: 'bell-off', iconType: 'feather', text: 'Reminders paused' };
  if (!notificationsAllowed || choice === 'off') {
    return { icon: 'bell-off', iconType: 'feather', text: 'No reminder' };
  }
  const at = reminderTimeText(time, offset);
  if (choice === 'alarm') return { icon: 'alarm', iconType: 'material', text: `Alarm at ${at}` };
  return { icon: 'bell', iconType: 'feather', text: `Reminder at ${at}` };
}
