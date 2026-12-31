import { ChangeDetectionStrategy, Component, Injectable, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventWhenPipe, price } from '../core/format';
import { EventSummary } from '../core/models';
import { EventArt } from './event-art';
import { SaveButton } from './save-button';

/** Remembers which event was opened, so its picture can travel between the list and the event page. */
@Injectable({ providedIn: 'root' })
export class OpenedEvent {
  readonly id = signal<string | null>(null);
}

@Component({
  selector: 'app-event-card',
  imports: [EventArt, EventWhenPipe, RouterLink, SaveButton],
  template: `
    <a [routerLink]="['/events', event()._id]" (click)="opened.id.set(event()._id)">
      <div class="picture" [style.view-transition-name]="opened.id() === event()._id ? 'event-art' : null">
        <app-event-art [event]="event()" />
      </div>
      <div class="text">
        <span class="when">{{ event().dateTime | eventWhen }}</span>
        <h3>{{ event().title }}</h3>
        <span class="where">{{ event().venue.name }}, {{ event().venue.address.city }}</span>
        <span class="price" [class.scarce]="availability().scarce">{{ availability().label }}</span>
      </div>
    </a>
    <app-save-button [eventId]="event()._id" [name]="event().title" />
  `,
  styleUrl: './event-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EventCard {
  readonly event = input.required<EventSummary>();
  protected readonly opened = inject(OpenedEvent);

  protected readonly availability = computed(() => {
    const { minPrice, maxPrice, isSoldOut, ticketsRemaining, totalTickets, settings } = this.event();
    if (isSoldOut) return { label: 'Sold out', scarce: true };
    const cost = minPrice === maxPrice ? price(minPrice) : minPrice === 0 ? 'Free and paid tickets' : `From ${price(minPrice)}`;
    const scarce = settings?.showRemainingTickets !== false && ticketsRemaining <= Math.max(10, totalTickets * 0.1);
    return { label: scarce ? `${cost} · ${ticketsRemaining} left` : cost, scarce };
  });
}
