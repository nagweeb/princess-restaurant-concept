import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hours, hoursExceptions, restaurant } from '../src/data/restaurant.ts';
import { getStatus } from '../src/utils/hours.ts';

const at = (iso: string) => getStatus(new Date(iso), restaurant.timeZone, hours, hoursExceptions);

test('a weekday, before, during and after opening hours', () => {
  assert.equal(at('2026-12-22T05:59:00-05:00').text, 'Opens today at 6 AM');
  assert.equal(at('2026-12-22T06:00:00-05:00').text, 'Open until 4 PM');
  assert.equal(at('2026-12-22T15:59:00-05:00').isOpen, true);
  assert.equal(at('2026-12-22T16:00:00-05:00').text, 'Closed, opens tomorrow at 6 AM');
});
test('Sunday has its own hours', () => {
  assert.equal(at('2027-01-03T07:30:00-05:00').text, 'Opens today at 8 AM');
  assert.equal(at('2027-01-03T12:59:00-05:00').text, 'Open until 1 PM');
  assert.equal(at('2027-01-03T13:00:00-05:00').text, 'Closed, opens tomorrow at 6 AM');
  assert.equal(at('2027-01-02T17:00:00-05:00').text, 'Closed, opens tomorrow at 8 AM');
});
test('Christmas Day is closed', () => {
  assert.equal(at('2026-12-25T10:00:00-05:00').text, 'Closed, opens tomorrow at 6 AM');
  assert.equal(at('2026-12-25T10:00:00-05:00').today, 'Christmas Day: Closed');
  assert.equal(at('2026-12-24T17:00:00-05:00').text, 'Closed, opens Saturday at 6 AM');
});
test('uses Frostburg time for visitors elsewhere, in summer too', () => {
  assert.equal(at('2026-07-01T19:59:00Z').isOpen, true);
  assert.equal(at('2026-07-01T20:00:00Z').isOpen, false);
});
