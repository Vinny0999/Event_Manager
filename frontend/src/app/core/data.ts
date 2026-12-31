import { Injectable, computed, inject } from '@angular/core';
import { Observable, map, shareReplay, tap } from 'rxjs';
import { Api } from './api';
import { Auth } from './auth';
import {
  Attendee, AttendeeInfo, Category, EventDetails, EventQuery, EventStatus, EventSummary, Page, Role, Ticket, User
} from './models';

export interface EventList {
  events: EventSummary[];
  pagination: Page;
}

@Injectable({ providedIn: 'root' })
export class EventsApi {
  private readonly api = inject(Api);
  /** Events already seen in a list, so a detail page can draw immediately while the rest loads. */
  private readonly seen = new Map<string, EventSummary>();

  list(query: EventQuery = {}): Observable<EventList> {
    return this.api.get<EventList>('/events', query).pipe(tap(({ events }) => this.remember(events)));
  }

  cities(): Observable<string[]> {
    return this.api.get<{ cities: string[] }>('/events/cities').pipe(map(({ cities }) => cities));
  }

  get(id: string): Observable<EventDetails> {
    return this.api.get<{ event: EventDetails }>(`/events/${id}`).pipe(map(({ event }) => event));
  }

  peek(id: string): EventSummary | undefined {
    return this.seen.get(id);
  }

  mine(): Observable<EventDetails[]> {
    return this.api.get<{ events: EventDetails[] }>('/events/mine', { limit: 100 }).pipe(map(({ events }) => events));
  }

  save(id: string | null, form: FormData): Observable<EventDetails> {
    const request = id
      ? this.api.put<{ event: EventDetails }>(`/events/${id}`, form)
      : this.api.post<{ event: EventDetails }>('/events', form);
    return request.pipe(map(({ event }) => event));
  }

  setStatus(id: string, status: EventStatus): Observable<EventDetails> {
    return this.api.put<{ event: EventDetails }>(`/events/${id}`, { status }).pipe(map(({ event }) => event));
  }

  remove(id: string): Observable<void> {
    return this.api.delete(`/events/${id}`);
  }

  attendees(id: string): Observable<Attendee[]> {
    return this.api.get<{ attendees: Attendee[] }>(`/events/${id}/attendees`).pipe(map(({ attendees }) => attendees));
  }

  private remember(events: EventSummary[]): void {
    for (const event of events) this.seen.set(event._id, event);
  }
}

@Injectable({ providedIn: 'root' })
export class CategoriesApi {
  private readonly api = inject(Api);
  private all$?: Observable<Category[]>;

  /** Categories rarely change, so one request serves the whole visit. */
  all(): Observable<Category[]> {
    this.all$ ??= this.api.get<{ categories: Category[] }>('/categories').pipe(
      map(({ categories }) => categories),
      tap({ error: () => (this.all$ = undefined) }),
      shareReplay(1)
    );
    return this.all$;
  }

  popular(limit = 8): Observable<Category[]> {
    return this.api.get<{ categories: Category[] }>('/categories/popular', { limit }).pipe(map(({ categories }) => categories));
  }

  save(category: Partial<Category>): Observable<Category> {
    const { _id, name, description, color } = category;
    const body = { name, description, color };
    const request = _id
      ? this.api.put<{ category: Category }>(`/categories/${_id}`, body)
      : this.api.post<{ category: Category }>('/categories', body);
    return request.pipe(map((data) => data.category), tap(() => (this.all$ = undefined)));
  }

  remove(id: string): Observable<void> {
    return this.api.delete<void>(`/categories/${id}`).pipe(tap(() => (this.all$ = undefined)));
  }
}

export interface PaymentConfig {
  mode: 'stripe' | 'demo' | 'disabled';
  publishableKey: string | null;
}

export interface Purchase {
  eventId: string;
  ticketTypeId: string;
  quantity: number;
  attendeeInfo: AttendeeInfo;
}

@Injectable({ providedIn: 'root' })
export class TicketsApi {
  private readonly api = inject(Api);

  mine(): Observable<Ticket[]> {
    return this.api.get<{ tickets: Ticket[] }>('/tickets', { limit: 100 }).pipe(map(({ tickets }) => tickets));
  }

  purchase(purchase: Purchase): Observable<Ticket> {
    return this.ticket(this.api.post('/tickets/purchase', purchase));
  }

  cancel(id: string): Observable<Ticket> {
    return this.ticket(this.api.post(`/tickets/${id}/cancel`));
  }

  checkIn(code: string): Observable<Ticket> {
    return this.ticket(this.api.post('/tickets/check-in', { code }));
  }

  paymentConfig(): Observable<PaymentConfig> {
    return this.api.get('/payments/config');
  }

  createIntent(ticketId: string): Observable<{ clientSecret: string; paymentIntentId: string }> {
    return this.api.post('/payments/create-payment-intent', { ticketId });
  }

  confirmPayment(paymentIntentId: string): Observable<Ticket> {
    return this.ticket(this.api.post('/payments/confirm-payment', { paymentIntentId }));
  }

  confirmDemo(ticketId: string): Observable<Ticket> {
    return this.ticket(this.api.post('/payments/demo-confirm', { ticketId }));
  }

  private ticket(response: Observable<{ ticket: Ticket }>): Observable<Ticket> {
    return response.pipe(map(({ ticket }) => ticket));
  }
}

export interface AccountStats {
  tickets: number;
  attended: number;
  spent: number;
  saved: number;
}

@Injectable({ providedIn: 'root' })
export class Account {
  private readonly api = inject(Api);
  private readonly auth = inject(Auth);

  readonly savedIds = computed(() => new Set(this.auth.user()?.favorites ?? []));

  stats(): Observable<AccountStats> {
    return this.api.get<{ stats: AccountStats }>('/users/stats').pipe(map(({ stats }) => stats));
  }

  savedEvents(): Observable<EventSummary[]> {
    return this.api.get<{ events: EventSummary[] }>('/users/favorites').pipe(map(({ events }) => events));
  }

  setSaved(eventId: string, saved: boolean): Observable<void> {
    const path = `/users/favorites/${eventId}`;
    const request = saved ? this.api.put<{ favorites: string[] }>(path) : this.api.delete<{ favorites: string[] }>(path);
    return request.pipe(map(({ favorites }) => this.auth.updateUser({ favorites })));
  }

  updateProfile(changes: Pick<User, 'firstName' | 'lastName' | 'phone'>): Observable<void> {
    return this.api.put<{ user: User }>('/users/profile', changes).pipe(map(({ user }) => this.auth.updateUser(user)));
  }

  deactivate(): Observable<void> {
    return this.api.delete<void>('/users/account').pipe(tap(() => this.auth.signOut()));
  }
}

export interface AdminDashboard {
  stats: { totalUsers: number; totalEvents: number; totalTickets: number; totalRevenue: number };
  recentUsers: User[];
  recentEvents: EventSummary[];
  popularCategories: Category[];
}

@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly api = inject(Api);

  dashboard(): Observable<AdminDashboard> {
    return this.api.get('/admin/dashboard');
  }

  users(query: { search?: string; page?: number }): Observable<{ users: User[]; pagination: Page }> {
    return this.api.get('/admin/users', query);
  }

  updateUser(id: string, changes: { role?: Role; isActive?: boolean }): Observable<User> {
    return this.api.put<{ user: User }>(`/admin/users/${id}`, changes).pipe(map(({ user }) => user));
  }

  events(query: { search?: string; page?: number }): Observable<EventList> {
    return this.api.get('/admin/events', query);
  }

  setEventStatus(id: string, status: EventStatus): Observable<EventSummary> {
    return this.api.put<{ event: EventSummary }>(`/admin/events/${id}/status`, { status }).pipe(map(({ event }) => event));
  }
}
