import { Ticket } from './models';

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');
const escapeText = (text: string) => text.replace(/[\\;,]/g, (character) => `\\${character}`).replace(/\n/g, '\\n');

export const toCalendarFile = ({ event, ticketNumber }: Pick<Ticket, 'event' | 'ticketNumber'>): string => {
  const { name, address } = event.venue;
  const place = [name, address.street, address.city, address.country].filter(Boolean).join(', ');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EventManager//Tickets//EN', 'BEGIN:VEVENT',
    `UID:${ticketNumber}@eventmanager`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(event.dateTime.start)}`,
    `DTEND:${stamp(event.dateTime.end)}`,
    `SUMMARY:${escapeText(event.title)}`,
    `LOCATION:${escapeText(place)}`,
    `DESCRIPTION:${escapeText(`Ticket ${ticketNumber}`)}`,
    'END:VEVENT', 'END:VCALENDAR', ''
  ].join('\r\n');
};

export const downloadCalendarFile = (ticket: Pick<Ticket, 'event' | 'ticketNumber'>): void => {
  const url = URL.createObjectURL(new Blob([toCalendarFile(ticket)], { type: 'text/calendar' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `${ticket.ticketNumber}.ics` });
  link.click();
  URL.revokeObjectURL(url);
};
