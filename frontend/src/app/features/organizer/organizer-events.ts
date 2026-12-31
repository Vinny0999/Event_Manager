import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EventsApi } from '../../core/data';
import { EventWhenPipe, price } from '../../core/format';
import { EventDetails } from '../../core/models';
import { Empty } from '../../shared/async-state';
import { EventArt } from '../../shared/event-art';
import { CountUp } from '../../shared/motion';

export const revenueOf = (event: EventDetails) =>
  event.ticketTypes.reduce((sum, type) => sum + type.sold * type.price, 0);

export const statusOf = (event: Pick<EventDetails, 'status' | 'dateTime'>): { label: string; tone: string } => {
  if (event.status === 'cancelled') return { label: 'Cancelled', tone: 'bad' };
  if (event.status === 'draft') return { label: 'Draft', tone: 'warn' };
  if (event.status === 'completed' || Date.parse(event.dateTime.end) < Date.now()) return { label: 'Finished', tone: '' };
  return { label: 'On sale', tone: 'good' };
};

@Component({
  selector: 'app-organizer-events',
  imports: [CountUp, Empty, EventArt, EventWhenPipe, RouterLink],
  template: `
    <header class="masthead split">
      <h1 class="rise">Your events. <span>See how they’re selling.</span></h1>
      <a class="button" routerLink="/organizer/events/new">New event</a>
    </header>

    <div class="wrap body">
      @if (events.status() === 'error') {
        <app-empty title="Your events didn’t load" text="Check your connection, then try again." retryable (retry)="events.reload()" />
      } @else if (!events.hasValue()) {
        <div class="skeleton"></div>
      } @else if (!events.value().length) {
        <app-empty title="Nothing here yet" text="Create an event, add tickets and publish it when you’re ready.">
          <a class="button small" routerLink="/organizer/events/new">Create your first event</a>
        </app-empty>
      } @else {
        <dl class="totals">
          <div><dd [appCountUp]="totals().onSale"></dd><dt>on sale now</dt></div>
          <div><dd [appCountUp]="totals().sold"></dd><dt>tickets sold</dt></div>
          <div><dd [appCountUp]="totals().revenue" [format]="money"></dd><dt>in ticket sales</dt></div>
        </dl>
        <ul class="list">
          @for (event of events.value(); track event._id) {
            <li>
              <a [routerLink]="['/organizer/events', event._id]">
                <app-event-art [event]="event" />
                <span class="name">
                  <strong>{{ event.title }}</strong>
                  <span class="small muted">{{ event.dateTime | eventWhen }}, {{ event.venue.address.city }}</span>
                </span>
                <span class="sales">
                  <span class="small">{{ event.totalSold.toLocaleString('en-US') }} of {{ event.totalTickets.toLocaleString('en-US') }} sold</span>
                  <span class="meter"><span [style.width.%]="(event.totalSold / event.totalTickets) * 100"></span></span>
                </span>
                <span class="status" [class]="status(event).tone">{{ status(event).label }}</span>
              </a>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styleUrl: './organizer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OrganizerEvents {
  private readonly api = inject(EventsApi);
  protected readonly events = rxResource({ stream: () => this.api.mine() });
  protected readonly status = statusOf;
  protected readonly money = (value: number) => (value === 0 ? '$0' : price(Math.round(value)));
  protected readonly totals = computed(() => {
    const events = this.events.hasValue() ? this.events.value() : [];
    return {
      onSale: events.filter((event) => statusOf(event).tone === 'good').length,
      sold: events.reduce((sum, event) => sum + event.totalSold, 0),
      revenue: events.reduce((sum, event) => sum + revenueOf(event), 0)
    };
  });
}
