import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Account, EventsApi, TicketsApi } from '../../core/data';
import { EventWhenPipe, price } from '../../core/format';
import { EventSummary } from '../../core/models';
import { EventCard } from '../../shared/event-card';
import { Icon } from '../../shared/icon';
import { CountUp, Reveal } from '../../shared/motion';
import { Pass } from '../../shared/pass';

const DAY = 24 * 60 * 60 * 1000;

@Component({
  selector: 'app-dashboard',
  imports: [CountUp, EventCard, EventWhenPipe, Icon, Pass, Reveal, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Dashboard {
  private readonly account = inject(Account);
  private readonly ticketsApi = inject(TicketsApi);
  private readonly eventsApi = inject(EventsApi);
  protected readonly auth = inject(Auth);

  protected readonly stats = rxResource({ stream: () => this.account.stats() });
  private readonly tickets = rxResource({ stream: () => this.ticketsApi.mine() });
  private readonly savedEvents = rxResource({
    params: () => [...this.account.savedIds()].join(),
    stream: () => this.account.savedEvents()
  });
  private readonly suggestions = rxResource({ stream: () => this.eventsApi.list({ limit: 4, sortBy: 'popularity' }) });

  protected readonly ready = computed(() => !this.tickets.isLoading());
  protected readonly next = computed(() =>
    (this.tickets.hasValue() ? this.tickets.value() : [])
      .filter(({ status, event }) => status === 'confirmed' && Date.parse(event.dateTime.end) > Date.now())
      .sort((a, b) => Date.parse(a.event.dateTime.start) - Date.parse(b.event.dateTime.start))[0]
  );
  protected readonly countdown = computed(() => {
    const start = this.next()?.event.dateTime.start;
    if (!start) return '';
    const days = Math.ceil((Date.parse(start) - Date.now()) / DAY);
    return days <= 0 ? 'Happening now' : days === 1 ? 'Within a day' : `In ${days} days`;
  });
  private readonly lastSaved = linkedSignal<EventSummary[] | undefined, EventSummary[]>({
    source: () => (this.savedEvents.hasValue() ? this.savedEvents.value() : undefined),
    computation: (current, previous) => current ?? previous?.value ?? []
  });
  /** Un-saving removes a card at once, without waiting for the reload. */
  protected readonly saved = computed(() => this.lastSaved().filter(({ _id }) => this.account.savedIds().has(_id)));
  protected readonly popular = computed(() => (this.suggestions.hasValue() ? this.suggestions.value().events : []));
  protected readonly money = (value: number) => (value === 0 ? '$0' : price(Math.round(value)));
}
