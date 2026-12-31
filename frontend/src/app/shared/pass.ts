import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { EventWhenPipe, PricePipe } from '../core/format';
import { EventSummary } from '../core/models';
import { EventArt } from './event-art';
import { QrCode } from './qr-code';

/** The ticket itself. It looks the same while you choose it, once you own it, and at the door. */
@Component({
  selector: 'app-pass',
  imports: [EventArt, EventWhenPipe, PricePipe, QrCode],
  template: `
    <header>
      <span class="brand">{{ heading() }}</span>
      <span class="date"><small>{{ event().dateTime | eventWhen: 'day' }}</small>{{ event().dateTime | eventWhen: 'time' }}</span>
    </header>
    <app-event-art [event]="event()" />
    <div class="body">
      <strong class="title">{{ event().title }}</strong>
      <dl>
        <div><dt>Venue</dt><dd>{{ event().venue.name }}</dd></div>
        <div><dt>City</dt><dd>{{ event().venue.address.city }}</dd></div>
        @if (typeName()) { <div><dt>Ticket</dt><dd>{{ typeName() }}</dd></div> }
        @if (quantity()) { <div><dt>Admits</dt><dd>{{ quantity() }}</dd></div> }
        @if (holder()) { <div><dt>Name</dt><dd>{{ holder() }}</dd></div> }
        @if (total() !== undefined) { <div><dt>Total</dt><dd>{{ total()! | price }}</dd></div> }
      </dl>
      @if (code(); as value) {
        <figure [class.spent]="spent()">
          <app-qr-code [value]="value" />
          <figcaption>{{ number() }}</figcaption>
        </figure>
      }
    </div>
  `,
  styleUrl: './pass.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Pass {
  readonly event = input.required<Pick<EventSummary, 'title' | 'dateTime' | 'venue' | 'images' | 'category'>>();
  readonly heading = input('EventManager');
  readonly typeName = input<string>();
  readonly quantity = input<number>();
  readonly holder = input<string>();
  readonly total = input<number>();
  readonly code = input<string>();
  readonly number = input<string>();
  readonly spent = input(false);
}
