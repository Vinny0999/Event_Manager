import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../core/auth';

@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  template: `
    <footer>
      <div class="columns">
        <section>
          <h2>Discover</h2>
          <a routerLink="/events">All events</a>
          <a routerLink="/events" [queryParams]="{ price: 'free' }">Free events</a>
          <a routerLink="/events" [queryParams]="{ sort: 'popularity' }">Most viewed</a>
        </section>
        <section>
          <h2>Your account</h2>
          @if (auth.isSignedIn()) {
            <a routerLink="/tickets">Tickets</a>
            <a routerLink="/dashboard">For you</a>
            <a routerLink="/profile">Account</a>
          } @else {
            <a routerLink="/auth/login">Sign in</a>
            <a routerLink="/auth/register">Create an account</a>
          }
        </section>
        <section>
          <h2>Organize</h2>
          @if (auth.isOrganizer()) {
            <a routerLink="/organizer">Your events</a>
            <a routerLink="/organizer/events/new">New event</a>
          } @else {
            <a routerLink="/auth/register" [queryParams]="{ role: 'organizer' }">Host an event</a>
          }
        </section>
      </div>
      <p>Times are shown in each event’s local time zone. Prices are in US dollars.</p>
    </footer>
  `,
  styles: `
    footer { background: var(--wash); padding: 32px max(22px, calc((100vw - 980px) / 2)) 28px; font-size: 12px; line-height: 1.33; letter-spacing: -0.01em; color: var(--ink-2); }
    .columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--line); }
    h2 { font-size: 12px; color: var(--ink); margin-bottom: 4px; }
    a { display: block; width: fit-content; padding: 5px 0; color: #424245; }
    p { padding-top: 16px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Footer {
  protected readonly auth = inject(Auth);
}
