import { toCalendarFile } from './calendar';
import { Ticket } from './models';

it('writes a calendar entry with UTC times and escaped text', () => {
  const file = toCalendarFile({
    ticketNumber: 'TKT-1',
    event: {
      title: 'Wine, bread; cheese',
      dateTime: { start: '2027-01-09T18:30:00.000Z', end: '2027-01-09T20:30:00.000Z', timezone: 'Europe/Vienna' },
      venue: { name: 'Kleiner Saal', address: { city: 'Vienna', country: 'Austria' } }
    } as Ticket['event']
  });
  expect(file).toContain('DTSTART:20270109T183000Z\r\nDTEND:20270109T203000Z');
  expect(file).toContain('SUMMARY:Wine\\, bread\\; cheese');
  expect(file).toContain('LOCATION:Kleiner Saal\\, Vienna\\, Austria');
});
