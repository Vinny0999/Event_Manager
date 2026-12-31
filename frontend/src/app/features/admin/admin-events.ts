import { ChangeDetectionStrategy, Component, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AdminApi } from '../../core/data';
import { EventWhenPipe } from '../../core/format';
import { EventStatus, EventSummary } from '../../core/models';
import { Toasts } from '../../core/toasts';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-admin-events',
  imports: [EventWhenPipe, Icon, RouterLink],
  template: `
    <div class="toolbar"><input #field type="search" (input)="find(field.value)" placeholder="Search by title" aria-label="Search events"></div>
    @if (list.status() === 'error') {
      <p class="notice error">Events didn’t load. <button class="more" type="button" (click)="list.reload()">Try again</button></p>
    } @else if (shown(); as data) {
      <ul class="rows">
        @for (event of data.events; track event._id) {
          <li>
            <span><strong><a [routerLink]="['/events', event._id]">{{ event.title }}</a></strong><br>
              <span class="small muted">{{ event.organizer.firstName }} {{ event.organizer.lastName }} · {{ event.dateTime | eventWhen: 'day' }} · {{ event.totalSold }} of {{ event.totalTickets }} sold</span></span>
            <select #status class="compact-select" [attr.aria-label]="'Status of ' + event.title" (change)="setStatus(event, status)">
              @for (option of statuses; track option.id) { <option [value]="option.id" [selected]="option.id === event.status">{{ option.label }}</option> }
            </select>
          </li>
        } @empty { <li class="muted">No events match that search.</li> }
      </ul>
      @if (data.pagination.totalPages > 1) {
        <div class="pager">
          <button class="round" type="button" [disabled]="!data.pagination.hasPrev" (click)="turn(-1)" aria-label="Previous page"><app-icon name="left" /></button>
          <span class="small">{{ data.pagination.page }} of {{ data.pagination.totalPages }}</span>
          <button class="round" type="button" [disabled]="!data.pagination.hasNext" (click)="turn(1)" aria-label="Next page"><app-icon name="right" /></button>
        </div>
      }
    }
  `,
  styleUrl: './admin.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminEvents {
  private readonly api = inject(AdminApi);
  private readonly toasts = inject(Toasts);
  protected readonly statuses: { id: EventStatus; label: string }[] = [
    { id: 'draft', label: 'Draft' }, { id: 'published', label: 'Published' }, { id: 'cancelled', label: 'Cancelled' }, { id: 'completed', label: 'Finished' }
  ];

  private readonly query = signal({ search: '', page: 1 });
  private typing?: ReturnType<typeof setTimeout>;
  protected readonly list = rxResource({ params: this.query, stream: ({ params }) => this.api.events(params) });
  protected readonly shown = linkedSignal<ReturnType<typeof this.current>, ReturnType<typeof this.current>>({
    source: () => this.current(), computation: (current, previous) => current ?? previous?.value
  });

  protected find(search: string): void {
    clearTimeout(this.typing);
    this.typing = setTimeout(() => this.query.set({ search: search.trim(), page: 1 }), 250);
  }

  protected turn(step: number): void {
    this.query.update((query) => ({ ...query, page: query.page + step }));
  }

  protected setStatus(event: EventSummary, field: HTMLSelectElement): void {
    this.api.setEventStatus(event._id, field.value as EventStatus).subscribe({
      next: () => {
        this.toasts.show(`${event.title} was updated`);
        this.list.reload();
      },
      error: (error: Error) => {
        field.value = event.status;
        this.toasts.show(error.message);
      }
    });
  }

  private current() {
    return this.list.hasValue() ? this.list.value() : undefined;
  }
}
