import { eventHours, eventTime, fromLocalInput, price, toLocalInput, zoneName } from './format';

describe('event times', () => {
  it('are shown in the zone of the event', () => {
    const start = '2027-07-15T22:00:00.000Z';
    expect(eventTime({ start, end: start, timezone: 'America/New_York' })).toBe('6:00 PM');
    expect(eventTime({ start, end: start, timezone: 'Europe/Paris' })).toBe('12:00 AM');
    expect(zoneName('America/New_York')).toBe('New York time');
  });

  it('name the closing day when an event runs past midnight', () => {
    const evening = { start: '2027-07-03T18:00:00Z', end: '2027-07-03T20:00:00Z', timezone: 'Europe/Paris' };
    expect(eventHours(evening)).toMatch(/^8:00\s–\s10:00\sPM$/);
    expect(eventHours({ ...evening, end: '2027-07-04T00:00:00Z' })).toMatch(/Jul 3.*Jul 4/);
  });

  it('survive a round trip through a form field, on both sides of a clock change', () => {
    expect(fromLocalInput('2027-01-10T19:30', 'Europe/Paris')).toBe('2027-01-10T18:30:00.000Z');
    expect(fromLocalInput('2027-07-10T19:30', 'Europe/Paris')).toBe('2027-07-10T17:30:00.000Z');
    // Clocks go forward in Paris at 2 AM on March 28, 2027.
    for (const local of ['2027-03-28T01:59', '2027-03-28T03:00', '2027-03-28T12:00']) {
      expect(toLocalInput(fromLocalInput(local, 'Europe/Paris'), 'Europe/Paris')).toBe(local);
    }
  });
});

describe('price', () => {
  it('drops empty cents and calls zero free', () => {
    expect([0, 45, 18.5, 1200].map(price)).toEqual(['Free', '$45', '$18.50', '$1,200']);
  });
});
