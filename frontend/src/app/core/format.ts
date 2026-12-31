import { Pipe, PipeTransform } from '@angular/core';
import { EventDates } from './models';

const LOCALE = 'en-US';

const format = (iso: string, timeZone: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALE, { ...options, timeZone }).format(new Date(iso));

/** Every date is shown in the event's own time zone: doors open at 7 there, wherever you are now. */
export const eventDay = ({ start, timezone }: EventDates) =>
  format(start, timezone, { weekday: 'short', month: 'short', day: 'numeric' });

export const eventTime = ({ start, timezone }: EventDates) =>
  format(start, timezone, { hour: 'numeric', minute: '2-digit' });

export const eventDate = ({ start, timezone }: EventDates) =>
  format(start, timezone, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

/** "7:30 – 9:30 PM", or with the closing day when the event runs past midnight. */
export const eventHours = ({ start, end, timezone }: EventDates) => {
  const day = (iso: string) => format(iso, timezone, { dateStyle: 'short' });
  const sameDay = day(start) === day(end);
  return new Intl.DateTimeFormat(LOCALE, {
    ...(!sameDay && { month: 'short', day: 'numeric' }), hour: 'numeric', minute: '2-digit', timeZone: timezone
  }).formatRange(new Date(start), new Date(end));
};

/** "Europe/Paris" becomes "Paris time". */
export const zoneName = (timezone: string) =>
  timezone.includes('/') ? `${timezone.split('/').pop()?.replaceAll('_', ' ')} time` : timezone;

export const price = (amount: number) => {
  if (amount === 0) return 'Free';
  const digits = Number.isInteger(amount) ? 0 : 2;
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits
  }).format(amount);
};

const wallClock = (instant: number, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
  }).formatToParts(instant);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(read('year'), read('month') - 1, read('day'), read('hour'), read('minute'));
};

/** Reads a datetime-local value as a time in the given zone. */
export const fromLocalInput = (value: string, timeZone: string): string => {
  const wanted = Date.parse(`${value}Z`);
  let instant = wanted;
  // The second pass settles times close to a daylight-saving change.
  for (let pass = 0; pass < 2; pass += 1) instant += wanted - wallClock(instant, timeZone);
  return new Date(instant).toISOString();
};

export const toLocalInput = (iso: string, timeZone: string): string =>
  new Date(wallClock(Date.parse(iso), timeZone)).toISOString().slice(0, 16);

@Pipe({ name: 'price' })
export class PricePipe implements PipeTransform {
  transform = price;
}

@Pipe({ name: 'eventWhen' })
export class EventWhenPipe implements PipeTransform {
  transform(dates: EventDates, style: 'day' | 'time' | 'date' | 'hours' | 'zone' | 'short' = 'short'): string {
    switch (style) {
      case 'day': return eventDay(dates);
      case 'time': return eventTime(dates);
      case 'date': return eventDate(dates);
      case 'hours': return eventHours(dates);
      case 'zone': return zoneName(dates.timezone);
      default: return `${eventDay(dates)} at ${eventTime(dates)}`;
    }
  }
}
