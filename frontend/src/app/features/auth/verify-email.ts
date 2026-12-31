import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';

@Component({
  selector: 'app-verify-email',
  imports: [RouterLink],
  template: `
    <section>
      @switch (state()) {
        @case ('checking') { <h1>Checking your link…</h1> }
        @case ('verified') {
          <h1>Email verified.</h1>
          <p>Thank you. Everything is set.</p>
          <p class="after"><a routerLink="/events">Browse events</a></p>
        }
        @default {
          <h1>That link didn’t work.</h1>
          <p>{{ state() }}</p>
          <p class="after">You can send a new link from <a routerLink="/profile">your account</a>.</p>
        }
      }
    </section>
  `,
  styleUrl: './auth-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VerifyEmail implements OnInit {
  readonly token = input<string>();
  private readonly auth = inject(Auth);
  protected readonly state = signal<string>('checking');

  ngOnInit(): void {
    const token = this.token();
    if (!token) {
      this.state.set('The link is incomplete. Open it again from your email.');
      return;
    }
    this.auth.verifyEmail(token).subscribe({
      next: () => this.state.set('verified'),
      error: (failure: Error) => this.state.set(failure.message)
    });
  }
}
