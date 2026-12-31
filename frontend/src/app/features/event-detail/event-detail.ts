import { ChangeDetectionStrategy, Component, RESPONSE_INIT, computed, effect, inject, input, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Meta } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { ApiFailure } from '../../core/api';
import { Auth } from '../../core/auth';
import { EventsApi } from '../../core/data';
import { EventWhenPipe, PricePipe } from '../../core/format';
import { TicketType } from '../../core/models';
import { PageTitle } from '../../core/page-title';
import { Toasts } from '../../core/toasts';
import { Empty } from '../../shared/async-state';
import { EventArt } from '../../shared/event-art';
import { OpenedEvent } from '../../shared/event-card';
import { Icon } from '../../shared/icon';
import { Reveal, ScrollProgress } from '../../shared/motion';
import { Pass } from '../../shared/pass';
import { SaveButton } from '../../shared/save-button';
import { Checkout } from './checkout';

@Component({
  selector: 'app-event-detail',
  imports: [Checkout, Empty, EventArt, EventWhenPipe, Icon, Pass, PricePipe, Reveal, RouterLink, SaveButton, ScrollProgress],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EventDetail {
  readonly id = input.required<string>();

  private readonly eventsApi = inject(EventsApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  protected readonly auth = inject(Auth);
  private readonly checkout = viewChild(Checkout);

  protected readonly details = rxResource({ params: () => this.id(), stream: ({ params }) => this.eventsApi.get(params) });
  protected readonly full = computed(() => (this.details.hasValue() ? this.details.value() : undefined));
  /** Starts from what the list already knew, so the page never opens empty. */
  protected readonly event = computed(() => this.full() ?? this.eventsApi.peek(this.id()));
  protected readonly missing = computed(() => {
    const error = this.details.error();
    const status = error instanceof ApiFailure ? error.status : (error?.cause as ApiFailure | undefined)?.status;
    return status === 404 || status === 400;
  });

  protected readonly paragraphs = computed(() => this.full()?.description.split(/\n+/).filter(Boolean) ?? []);
  protected readonly onSale = computed(() => {
    const event = this.event();
    return event?.status === 'published' && Date.parse(event.dateTime.start) > Date.now();
  });
  protected readonly notice = computed(() => {
    const event = this.event();
    if (!event) return null;
    if (event.status === 'cancelled') return 'This event was cancelled. If you have a ticket, you can get a refund from your tickets page.';
    if (event.status === 'draft') return 'This is a draft. Only you can see it.';
    if (!this.onSale()) return 'This event has already started, so tickets are no longer on sale.';
    return null;
  });

  /** Keeps the person's choice when the page refreshes its counts, as long as there are seats left. */
  protected readonly selected = linkedSignal<TicketType[], TicketType | undefined>({
    source: () => this.event()?.ticketTypes.filter((type) => this.left(type) > 0) ?? [],
    computation: (available, previous) => available.find(({ _id }) => _id === previous?.value?._id) ?? available[0]
  });
  protected readonly limit = computed(() => {
    const type = this.selected();
    return type ? Math.min(type.maxPerUser, this.left(type)) : 0;
  });
  protected readonly quantity = linkedSignal({ source: this.limit, computation: (limit) => Math.min(1, limit) });
  protected readonly total = computed(() => (this.selected()?.price ?? 0) * this.quantity());
  protected readonly holder = computed(() => {
    const user = this.auth.user();
    return user ? `${user.firstName} ${user.lastName}` : undefined;
  });
  protected readonly mapLink = computed(() => {
    const { name, address } = this.event()!.venue;
    return `https://maps.apple.com/?q=${encodeURIComponent([name, address.street, address.city, address.country].filter(Boolean).join(', '))}`;
  });
  protected readonly checkingOut = signal(false);

  constructor() {
    const pageTitle = inject(PageTitle);
    const meta = inject(Meta);
    const opened = inject(OpenedEvent);
    const response = inject(RESPONSE_INIT, { optional: true });
    // Search engines should drop an event that is gone, which takes a real 404 from the server.
    effect(() => {
      if (response && this.missing()) response.status = 404;
    });
    effect(() => {
      const event = this.event();
      if (!event) return;
      pageTitle.set(event.title);
      meta.updateTag({ name: 'description', content: event.shortDescription ?? event.title });
      meta.updateTag({ property: 'og:title', content: event.title });
      meta.updateTag({ property: 'og:description', content: event.shortDescription ?? '' });
      untracked(() => opened.id.set(event._id));
    });
  }

  protected left(type: TicketType): number {
    return type.isActive ? Math.max(0, type.quantity - type.sold) : 0;
  }

  protected showsLeft(type: TicketType): boolean {
    const left = this.left(type);
    return this.event()?.settings?.showRemainingTickets !== false && left > 0 && left <= Math.max(10, type.quantity * 0.1);
  }

  protected buy(): void {
    if (!this.auth.isSignedIn()) {
      void this.router.navigate(['/auth/login'], { queryParams: { returnUrl: `${this.router.url.split('#')[0]}#tickets` } });
      return;
    }
    this.checkout()?.open();
  }

  protected scrollToTickets(): void {
    document.getElementById('tickets')?.scrollIntoView({ behavior: 'smooth' });
  }

  protected async share(): Promise<void> {
    const url = location.href.split('#')[0];
    try {
      if (navigator.share) await navigator.share({ title: this.event()?.title, url });
      else {
        await navigator.clipboard.writeText(url);
        this.toasts.show('Link copied');
      }
    } catch (error) {
      // Closing the share sheet is a choice, not a failure.
      if ((error as Error).name !== 'AbortError') this.toasts.show('The link couldn’t be shared. Copy it from the address bar.');
    }
  }
}
