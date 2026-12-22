/** Every business fact on the site comes from here. Sources: docs/BUSINESS-INFO.md. */

export interface DayHours {
  /** 0 is Sunday. */
  day: number;
  name: string;
  open: string | null;
  close: string | null;
}

export interface HoursException {
  date: string;
  label: string;
  open: string | null;
  close: string | null;
}

export const restaurant = {
  name: 'Princess Restaurant',
  founded: 1939,
  timeZone: 'America/New_York',
  phone: { display: '(301) 689-1680', href: 'tel:+13016891680' },
  address: { street: '12 W Main Street', city: 'Frostburg', state: 'MD', stateName: 'Maryland', zip: '21532' },
  geo: { latitude: 39.6574718, longitude: -78.9284574 },
  directionsUrl:
    'https://www.google.com/maps/dir/?api=1&destination=Princess%20Restaurant%2C%2012%20W%20Main%20St%2C%20Frostburg%2C%20MD%2021532',
  facebookUrl: 'https://www.facebook.com/princessrestaurant',
} as const;

const weekday = { open: '06:00', close: '16:00' };

export const hours: DayHours[] = [
  { day: 1, name: 'Monday', ...weekday },
  { day: 2, name: 'Tuesday', ...weekday },
  { day: 3, name: 'Wednesday', ...weekday },
  { day: 4, name: 'Thursday', ...weekday },
  { day: 5, name: 'Friday', ...weekday },
  { day: 6, name: 'Saturday', ...weekday },
  { day: 0, name: 'Sunday', open: '08:00', close: '13:00' },
];

/** Holidays and one-off changes. A date listed here replaces that day's normal hours. It shows in the open or closed status on the day, not in the hours list. */
export const hoursExceptions: HoursException[] = [
  { date: '2026-12-25', label: 'Christmas Day', open: null, close: null },
];
