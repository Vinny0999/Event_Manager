import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Toasts } from '../../core/toasts';
import { Field, showServerErrors, strongPassword } from '../../shared/field';
import { localPath } from './login';

@Component({
  selector: 'app-register',
  imports: [Field, ReactiveFormsModule, RouterLink],
  template: `
    <section>
      <h1 class="rise">Create your account.</h1>
      <p class="rise" style="--i: 1">One place for every ticket you hold.</p>
      <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <fieldset>
          <legend class="visually-hidden">What will you use it for?</legend>
          <label class="choice"><input type="radio" formControlName="role" value="user">Go to events<small>Book and keep tickets</small></label>
          <label class="choice"><input type="radio" formControlName="role" value="organizer">Host events<small>Sell tickets, and book too</small></label>
        </fieldset>
        <div class="form-row">
          <app-field label="First name" [control]="form.controls.firstName"><input formControlName="firstName" placeholder=" " autocomplete="given-name"></app-field>
          <app-field label="Last name" [control]="form.controls.lastName"><input formControlName="lastName" placeholder=" " autocomplete="family-name"></app-field>
        </div>
        <app-field label="Email" [control]="form.controls.email"><input type="email" formControlName="email" placeholder=" " autocomplete="username"></app-field>
        <app-field label="Password" [control]="form.controls.password" hint="At least 8 characters, with an uppercase letter, a lowercase letter and a number.">
          <input type="password" formControlName="password" placeholder=" " autocomplete="new-password">
        </app-field>
        @if (error(); as message) { <p class="notice error" role="alert">{{ message }}</p> }
        <button class="button block" type="submit" [disabled]="busy()">{{ busy() ? 'Creating your account…' : 'Create account' }}</button>
      </form>
      <p class="after">Already have an account? <a routerLink="/auth/login" queryParamsHandling="preserve">Sign in</a></p>
    </section>
  `,
  styleUrl: './auth-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Register implements OnInit {
  readonly role = input<string>();
  readonly returnUrl = input<string>();
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    role: 'user' as 'user' | 'organizer',
    firstName: ['', [Validators.required, Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.maxLength(50)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, strongPassword]]
  });

  ngOnInit(): void {
    if (this.role() === 'organizer') this.form.controls.role.setValue('organizer');
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth.register(this.form.getRawValue()).subscribe({
      next: (user) => {
        this.toasts.show(`Welcome, ${user.firstName}. We’ve sent a link to verify your email.`);
        void this.router.navigateByUrl(this.returnUrl() ? localPath(this.returnUrl()) : user.role === 'organizer' ? '/organizer' : '/dashboard');
      },
      error: (failure: Error) => {
        this.busy.set(false);
        if (!showServerErrors(this.form, failure)) this.error.set(failure.message);
      }
    });
  }
}
