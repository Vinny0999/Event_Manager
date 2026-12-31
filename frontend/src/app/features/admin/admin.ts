import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AdminApi } from '../../core/data';
import { price } from '../../core/format';
import { Empty } from '../../shared/async-state';
import { CountUp } from '../../shared/motion';
import { AdminCategories } from './admin-categories';
import { AdminEvents } from './admin-events';
import { AdminUsers } from './admin-users';

const TABS = [
  { id: undefined, label: 'Overview' },
  { id: 'users', label: 'People' },
  { id: 'events', label: 'Events' },
  { id: 'categories', label: 'Categories' }
] as const;

@Component({
  selector: 'app-admin',
  imports: [AdminCategories, AdminEvents, AdminUsers, CountUp, DatePipe, Empty, RouterLink],
  template: `
    <header class="masthead"><h1 class="rise">Admin. <span>Everything on the platform.</span></h1></header>
    <nav class="tabs wrap" aria-label="Admin sections">
      @for (item of tabs; track item.label) {
        <a routerLink="/admin" [queryParams]="{ tab: item.id }" [class.active]="tab() === item.id" [attr.aria-current]="tab() === item.id ? 'page' : null">{{ item.label }}</a>
      }
    </nav>

    <div class="wrap body">
      @switch (tab()) {
        @case ('users') { <app-admin-users /> }
        @case ('events') { <app-admin-events /> }
        @case ('categories') { <app-admin-categories /> }
        @default {
          @if (data(); as data) {
            <dl class="totals">
              <div><dd [appCountUp]="data.stats.totalUsers"></dd><dt>people</dt></div>
              <div><dd [appCountUp]="data.stats.totalEvents"></dd><dt>events</dt></div>
              <div><dd [appCountUp]="data.stats.totalTickets"></dd><dt>tickets booked</dt></div>
              <div><dd [appCountUp]="data.stats.totalRevenue" [format]="money"></dd><dt>in ticket orders</dt></div>
            </dl>
            <div class="columns">
              <section>
                <h2 class="tile-title">New people</h2>
                <ul class="rows">
                  @for (user of data.recentUsers; track user._id) {
                    <li><span><strong>{{ user.firstName }} {{ user.lastName }}</strong><br><span class="small muted">{{ user.email }}</span></span><span class="small muted">{{ user.createdAt | date: 'MMM d' }}</span></li>
                  }
                </ul>
              </section>
              <section>
                <h2 class="tile-title">New events</h2>
                <ul class="rows">
                  @for (event of data.recentEvents; track event._id) {
                    <li><span><strong>{{ event.title }}</strong><br><span class="small muted">{{ event.organizer.firstName }} {{ event.organizer.lastName }}, {{ event.category.name }}</span></span><a class="small" [routerLink]="['/events', event._id]">View</a></li>
                  }
                </ul>
              </section>
            </div>
          } @else if (dashboard.status() === 'error') {
            <app-empty title="The overview didn’t load" text="Check your connection, then try again." retryable (retry)="dashboard.reload()" />
          } @else { <div class="skeleton"></div> }
        }
      }
    </div>
  `,
  styleUrl: './admin.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Admin {
  readonly tab = input<string>();
  private readonly api = inject(AdminApi);
  protected readonly tabs = TABS;
  protected readonly dashboard = rxResource({ stream: () => this.api.dashboard() });
  protected readonly data = computed(() => (this.dashboard.hasValue() ? this.dashboard.value() : undefined));
  protected readonly money = (value: number) => (value === 0 ? '$0' : price(Math.round(value)));
}
