import { reminderLine, reminderTimeText } from '../reminderLine';

describe('reminderTimeText', () => {
  it('subtracts the offset', () => {
    expect(reminderTimeText('05:12', 10)).toBe('05:02');
    expect(reminderTimeText('12:31', 5)).toBe('12:26');
  });

  it('equals the prayer time with Before 0', () => {
    expect(reminderTimeText('20:00', 0)).toBe('20:00');
  });

  it('wraps to the previous evening before midnight', () => {
    expect(reminderTimeText('00:10', 15)).toBe('23:55');
    expect(reminderTimeText('00:00', 60)).toBe('23:00');
  });

  it('crosses an hour', () => {
    expect(reminderTimeText('13:05', 10)).toBe('12:55');
  });
});

describe('reminderLine', () => {
  const base = { time: '05:12', offset: 10, paused: false, notificationsAllowed: true };

  it('shows an alarm', () => {
    expect(reminderLine({ ...base, choice: 'alarm' })).toEqual({
      icon: 'alarm',
      iconType: 'material',
      text: 'Alarm at 05:02',
    });
  });

  it('shows a notification', () => {
    expect(reminderLine({ ...base, choice: 'notification' })).toEqual({
      icon: 'bell',
      iconType: 'feather',
      text: 'Reminder at 05:02',
    });
  });

  it('shows No reminder when Off', () => {
    expect(reminderLine({ ...base, choice: 'off' })).toEqual({
      icon: 'bell-off',
      iconType: 'feather',
      text: 'No reminder',
    });
  });

  it('shows No reminder without notification permission', () => {
    expect(reminderLine({ ...base, choice: 'alarm', notificationsAllowed: false }).text).toBe(
      'No reminder'
    );
  });

  it('shows Reminders paused while paused, also without permission', () => {
    const paused = { ...base, choice: 'alarm' as const, paused: true };
    expect(reminderLine(paused)).toEqual({
      icon: 'bell-off',
      iconType: 'feather',
      text: 'Reminders paused',
    });
    expect(reminderLine({ ...paused, notificationsAllowed: false }).text).toBe('Reminders paused');
  });
});
