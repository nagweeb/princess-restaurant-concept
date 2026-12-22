import type { DayHours, HoursException } from '../data/restaurant.ts';

const DAY = 86_400_000;

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

/** "16:00" becomes "4 PM", "06:30" becomes "6:30 AM". */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  const hour = hours % 12 || 12;
  return `${hour}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''} ${hours < 12 ? 'AM' : 'PM'}`;
}

export const formatRange = ({ open, close }: Pick<DayHours, 'open' | 'close'>) =>
  open && close ? `${formatTime(open)} – ${formatTime(close)}` : 'Closed';

/** Calendar date and minutes past midnight at the restaurant, wherever the visitor is. */
function localClock(now: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, Number(value)]),
  );
  return { date: new Date(Date.UTC(parts.year, parts.month - 1, parts.day)), minutes: parts.hour * 60 + parts.minute };
}

export interface Status {
  isOpen: boolean;
  /** "Open until 4 PM", "Opens today at 6 AM", "Closed, opens Monday at 6 AM". */
  text: string;
  /** "Today: 6 AM – 4 PM". */
  today: string;
  weekday: number;
}

export function getStatus(now: Date, timeZone: string, week: DayHours[], exceptions: HoursException[] = []): Status {
  const { date, minutes } = localClock(now, timeZone);
  const on = (day: Date) =>
    exceptions.find((exception) => exception.date === day.toISOString().slice(0, 10)) ??
    week.find((entry) => entry.day === day.getUTCDay())!;

  const today = on(date);
  const label = 'label' in today ? `${today.label}: ` : 'Today: ';
  const base = { today: label + formatRange(today), weekday: date.getUTCDay() };

  if (today.open && today.close) {
    if (minutes < toMinutes(today.open))
      return { ...base, isOpen: false, text: `Opens today at ${formatTime(today.open)}` };
    if (minutes < toMinutes(today.close)) return { ...base, isOpen: true, text: `Open until ${formatTime(today.close)}` };
  }
  for (let ahead = 1; ahead <= 14; ahead++) {
    const day = new Date(date.getTime() + ahead * DAY);
    const next = on(day);
    if (!next.open) continue;
    const name = ahead === 1 ? 'tomorrow' : week.find((entry) => entry.day === day.getUTCDay())!.name;
    return { ...base, isOpen: false, text: `Closed, opens ${name} at ${formatTime(next.open)}` };
  }
  return { ...base, isOpen: false, text: 'Closed' };
}
