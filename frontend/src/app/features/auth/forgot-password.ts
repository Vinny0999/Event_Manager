import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Field } from '../../shared/field';

@Component({
  selector: 'app-forgot-password',
  imports: [Field, ReactiveFormsModule, RouterLink],
  template: `
    <section>
      @if (sentTo(); as email) {
        <h1>Check your email.</h1>
        <p>If {{ email }} has an account, a link to choose a new password is on its way. It works for 30 minutes.</p>
        <p class="after"><a routerLink="/auth/login">Back to sign in</a></p>
      } @else {
        <h1>Reset your password.</h1>
        <p>Enter your email and we’ll send you a link.</p>
        <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <app-field label="Email" [control]="form.controls.email"><input type="email" formControlName="email" placeholder=" " autocomplete="username"></app-field>
          @if (error(); as message) { <p class="notice error" role="alert">{{ message }}</p> }
          <button class="button block" type="submit" [disabled]="busy()">{{ busy() ? 'Sending…' : 'Send link' }}</button>
        </form>
        <p class="after"><a routerLink="/auth/login">Back to sign in</a></p>
      }
    </section>
  `,
  styleUrl: './auth-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ForgotPassword {
  private readonly auth = inject(Auth);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly sentTo = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({ email: ['', [Validators.required, Validators.email]] });

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { email } = this.form.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    this.auth.requestPasswordReset(email).subscribe({
      next: () => this.sentTo.set(email),
      error: (failure: Error) => {
        this.busy.set(false);
        this.error.set(failure.message);
      }
    });
  }
}
