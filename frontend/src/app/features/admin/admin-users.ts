import { ChangeDetectionStrategy, Component, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Auth } from '../../core/auth';
import { AdminApi } from '../../core/data';
import { Role, User } from '../../core/models';
import { Toasts } from '../../core/toasts';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-admin-users',
  imports: [Icon],
  template: `
    <div class="toolbar"><input #field type="search" (input)="find(field.value)" placeholder="Search by name or email" aria-label="Search people"></div>
    @if (list.status() === 'error') {
      <p class="notice error">People didn’t load. <button class="more" type="button" (click)="list.reload()">Try again</button></p>
    } @else if (shown(); as data) {
      <ul class="rows">
        @for (user of data.users; track user._id) {
          <li>
            <span [class.inactive]="!user.isActive"><strong>{{ user.firstName }} {{ user.lastName }}</strong><br><span class="small muted">{{ user.email }}</span></span>
            @if (user._id === auth.user()?._id) {
              <span class="small muted">This is you</span>
            } @else {
              <span class="actions">
                <select #role class="compact-select" [attr.aria-label]="'Role for ' + user.firstName + ' ' + user.lastName" (change)="setRole(user, role)">
                  @for (option of roles; track option.id) { <option [value]="option.id" [selected]="option.id === user.role">{{ option.label }}</option> }
                </select>
                <button class="button small quiet" type="button" (click)="setActive(user, !user.isActive)">{{ user.isActive ? 'Deactivate' : 'Activate' }}</button>
              </span>
            }
          </li>
        } @empty { <li class="muted">Nobody matches that search.</li> }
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
export class AdminUsers {
  private readonly api = inject(AdminApi);
  private readonly toasts = inject(Toasts);
  protected readonly auth = inject(Auth);
  protected readonly roles: { id: Role; label: string }[] = [
    { id: 'user', label: 'Attendee' }, { id: 'organizer', label: 'Organizer' }, { id: 'admin', label: 'Admin' }
  ];

  private readonly query = signal({ search: '', page: 1 });
  private typing?: ReturnType<typeof setTimeout>;
  protected readonly list = rxResource({ params: this.query, stream: ({ params }) => this.api.users(params) });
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

  protected setRole(user: User, field: HTMLSelectElement): void {
    this.api.updateUser(user._id, { role: field.value as Role }).subscribe({
      next: () => this.saved(`${user.firstName}’s role was changed`),
      error: (error: Error) => {
        field.value = user.role;
        this.toasts.show(error.message);
      }
    });
  }

  protected setActive(user: User, isActive: boolean): void {
    this.api.updateUser(user._id, { isActive }).subscribe({
      next: () => this.saved(`${user.firstName} ${isActive ? 'can sign in again' : 'can no longer sign in'}`),
      error: (error: Error) => this.toasts.show(error.message)
    });
  }

  private current() {
    return this.list.hasValue() ? this.list.value() : undefined;
  }

  private saved(message: string): void {
    this.toasts.show(message);
    this.list.reload();
  }
}
