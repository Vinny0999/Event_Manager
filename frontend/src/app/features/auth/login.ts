import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Field, showServerErrors } from '../../shared/field';

@Component({
  selector: 'app-login',
  imports: [Field, ReactiveFormsModule, RouterLink],
  template: `
    <section>
      <h1 class="rise">Sign in.</h1>
      <p class="rise" style="--i: 1">Your tickets are waiting.</p>
      <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <app-field label="Email" [control]="form.controls.email"><input type="email" formControlName="email" placeholder=" " autocomplete="username"></app-field>
        <app-field label="Password" [control]="form.controls.password"><input type="password" formControlName="password" placeholder=" " autocomplete="current-password"></app-field>
        @if (error(); as message) { <p class="notice error" role="alert">{{ message }}</p> }
        <button class="button block" type="submit" [disabled]="busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
        <a class="forgot" routerLink="/auth/forgot-password">Forgot your password?</a>
      </form>
      <p class="after">New here? <a routerLink="/auth/register" queryParamsHandling="preserve">Create an account</a></p>
    </section>
  `,
  styleUrl: './auth-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Login {
  readonly returnUrl = input<string>();
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth.signIn(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(localPath(this.returnUrl())),
      error: (failure: Error) => {
        this.busy.set(false);
        if (!showServerErrors(this.form, failure)) this.error.set(failure.message);
      }
    });
  }
}

/** Only follows addresses inside this app, so a crafted link cannot send people elsewhere after they sign in. */
export const localPath = (url: string | undefined): string =>
  url && /^\/(?![/\\])/.test(url) && !url.startsWith('/auth') ? url : '/dashboard';
