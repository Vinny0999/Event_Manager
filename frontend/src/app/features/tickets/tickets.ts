import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, inject, linkedSignal, signal, viewChild, viewChildren } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { downloadCalendarFile } from '../../core/calendar';
import { TicketsApi } from '../../core/data';
import { EventWhenPipe, PricePipe } from '../../core/format';
import { Ticket } from '../../core/models';
import { Toasts } from '../../core/toasts';
import { Empty } from '../../shared/async-state';
import { Icon } from '../../shared/icon';
import { Pass } from '../../shared/pass';
import { Sheet } from '../../shared/sheet';

/** How much of each pass shows while it waits in the stack. */
const PEEK = 66;

@Component({
  selector: 'app-tickets',
  imports: [Empty, EventWhenPipe, Icon, Pass, PricePipe, RouterLink, Sheet],
  templateUrl: './tickets.html',
  styleUrl: './tickets.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Tickets {
  private readonly api = inject(TicketsApi);
  private readonly toasts = inject(Toasts);
  protected readonly calendar = downloadCalendarFile;

  protected readonly tickets = rxResource({ stream: () => this.api.mine() });
  private readonly all = computed(() => (this.tickets.hasValue() ? this.tickets.value() : []));

  /** Tickets that can still be used, soonest first. */
  protected readonly current = computed(() =>
    this.all()
      .filter(({ status, event }) => status === 'confirmed' && Date.parse(event.dateTime.end) > Date.now())
      .sort((a, b) => Date.parse(a.event.dateTime.start) - Date.parse(b.event.dateTime.start))
  );
  protected readonly past = computed(() => {
    const current = new Set(this.current());
    return this.all().filter((ticket) => !current.has(ticket));
  });

  protected readonly openId = linkedSignal(() => this.current()[0]?._id);
  protected readonly open = computed(() => this.current().find(({ _id }) => _id === this.openId()));
  protected readonly cancelling = signal(false);
  private readonly confirmSheet = viewChild(Sheet);

  /* The open pass sits on top; the others wait below it with only their headers showing. */
  private readonly slots = viewChildren<ElementRef<HTMLElement>>('slot');
  private readonly openHeight = signal(560);
  protected readonly offsets = computed(() => {
    let waiting = 0;
    return this.current().map(({ _id }) => (_id === this.openId() ? 0 : this.openHeight() + 20 + PEEK * waiting++));
  });
  protected readonly stackHeight = computed(() => this.openHeight() + 20 + PEEK * Math.max(0, this.current().length - 1));

  constructor() {
    afterRenderEffect(() => {
      const index = this.current().findIndex(({ _id }) => _id === this.openId());
      const height = this.slots()[index]?.nativeElement.offsetHeight;
      if (height) this.openHeight.set(height);
    });
  }

  protected cancelLabel(ticket: Ticket): string | null {
    if (ticket.totalAmount === 0) return 'Cancel ticket';
    return ticket.event.features?.allowRefunds || ticket.event.status === 'cancelled' ? 'Cancel and refund' : null;
  }

  protected askToCancel(): void {
    this.confirmSheet()?.open();
  }

  protected keep(): void {
    this.confirmSheet()?.close();
  }

  protected cancel(ticket: Ticket): void {
    this.cancelling.set(true);
    this.api.cancel(ticket._id).subscribe({
      next: (updated) => {
        this.cancelling.set(false);
        this.confirmSheet()?.finish();
        this.toasts.show(updated.status === 'refunded' ? 'Ticket cancelled and refunded' : 'Ticket cancelled');
        this.tickets.reload();
      },
      error: (error: Error) => {
        this.cancelling.set(false);
        this.confirmSheet()?.finish();
        this.toasts.show(error.message);
      }
    });
  }

  protected statusLabel(ticket: Ticket): string {
    return {
      used: 'Attended', cancelled: 'Cancelled', refunded: 'Refunded', pending: 'Waiting for payment', confirmed: 'Not used'
    }[ticket.status];
  }
}
