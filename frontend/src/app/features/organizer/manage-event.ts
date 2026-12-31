import { ChangeDetectionStrategy, Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { EventsApi, TicketsApi } from '../../core/data';
import { EventWhenPipe, PricePipe } from '../../core/format';
import { EventStatus } from '../../core/models';
import { Toasts } from '../../core/toasts';
import { Empty } from '../../shared/async-state';
import { Field } from '../../shared/field';
import { Icon } from '../../shared/icon';
import { Sheet } from '../../shared/sheet';
import { revenueOf, statusOf } from './organizer-events';

@Component({
  selector: 'app-manage-event',
  imports: [Empty, EventWhenPipe, Field, Icon, PricePipe, ReactiveFormsModule, RouterLink, Sheet],
  templateUrl: './manage-event.html',
  styleUrl: './organizer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ManageEvent {
  readonly id = input.required<string>();
  private readonly events = inject(EventsApi);
  private readonly ticketsApi = inject(TicketsApi);
  private readonly toasts = inject(Toasts);
  private readonly router = inject(Router);
  protected readonly confirmSheet = viewChild(Sheet);

  protected readonly details = rxResource({ params: () => this.id(), stream: ({ params }) => this.events.get(params) });
  protected readonly attendees = rxResource({ params: () => this.id(), stream: ({ params }) => this.events.attendees(params) });
  protected readonly event = computed(() => (this.details.hasValue() ? this.details.value() : undefined));
  protected readonly guests = computed(() => (this.attendees.hasValue() ? this.attendees.value() : []));
  protected readonly status = computed(() => statusOf(this.event()!));
  protected readonly revenue = computed(() => revenueOf(this.event()!));
  protected readonly arrived = computed(() => this.guests().filter(({ status }) => status === 'used').length);

  protected readonly busy = signal(false);
  protected readonly code = new FormControl('', { nonNullable: true });
  protected readonly checkIn = signal<{ ok: boolean; message: string } | null>(null);

  protected admit(): void {
    const code = this.code.value.trim();
    if (!code) return;
    this.busy.set(true);
    this.ticketsApi.checkIn(code).subscribe({
      next: ({ attendeeInfo, quantity, event }) => {
        const elsewhere = event._id === this.id() ? '' : ` This ticket is for ${event.title}.`;
        this.checkIn.set({
          ok: true,
          message: `${attendeeInfo.firstName} ${attendeeInfo.lastName} is in. Admits ${quantity}.${elsewhere}`
        });
        this.code.reset();
        this.busy.set(false);
        this.attendees.reload();
      },
      error: (error: Error) => {
        this.checkIn.set({ ok: false, message: error.message });
        this.busy.set(false);
      }
    });
  }

  protected setStatus(status: EventStatus, done: string): void {
    this.busy.set(true);
    this.events.setStatus(this.id(), status).subscribe({
      next: () => this.finish(done, () => this.details.reload()),
      error: (error: Error) => this.finish(error.message)
    });
  }

  protected remove(): void {
    this.busy.set(true);
    this.events.remove(this.id()).subscribe({
      next: () => this.finish('Event deleted', () => void this.router.navigateByUrl('/organizer')),
      error: (error: Error) => this.finish(error.message)
    });
  }

  private finish(message: string, after?: () => void): void {
    this.busy.set(false);
    this.confirmSheet()?.finish();
    this.toasts.show(message);
    after?.();
  }
}
