import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Toasts } from '../../core/toasts';
import { Field, strongPassword } from '../../shared/field';

@Component({
  selector: 'app-reset-password',
  imports: [Field, ReactiveFormsModule, RouterLink],
  template: `
    <section>
      <h1>Choose a new password.</h1>
      @if (token()) {
        <p>You’ll be signed out on every device.</p>
        <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <app-field label="New password" [control]="form.controls.password" hint="At least 8 characters, with an uppercase letter, a lowercase letter and a number.">
            <input type="password" formControlName="password" placeholder=" " autocomplete="new-password">
          </app-field>
          @if (error(); as message) { <p class="notice error" role="alert">{{ message }} <a routerLink="/auth/forgot-password">Send a new link</a></p> }
          <button class="button block" type="submit" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Save password' }}</button>
        </form>
      } @else {
        <p>This link is incomplete. Open it again from your email, or <a routerLink="/auth/forgot-password">send a new one</a>.</p>
      }
    </section>
  `,
  styleUrl: './auth-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ResetPassword {
  readonly token = input<string>();
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({ password: ['', [Validators.required, strongPassword]] });

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth.resetPassword(this.token()!, this.form.getRawValue().password).subscribe({
      next: () => {
        this.auth.signOut();
        this.toasts.show('Password saved. Sign in with your new one.');
        void this.router.navigateByUrl('/auth/login');
      },
      error: (failure: Error) => {
        this.busy.set(false);
        this.error.set(failure.message);
      }
    });
  }
}
