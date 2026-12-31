import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, FormGroupDirective, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable, finalize } from 'rxjs';
import { Auth } from '../../core/auth';
import { Account } from '../../core/data';
import { Toasts } from '../../core/toasts';
import { Field, phoneNumber, showServerErrors, strongPassword } from '../../shared/field';
import { Sheet } from '../../shared/sheet';

@Component({
  selector: 'app-profile',
  imports: [DatePipe, Field, ReactiveFormsModule, Sheet],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Profile {
  private readonly account = inject(Account);
  private readonly toasts = inject(Toasts);
  private readonly router = inject(Router);
  private readonly forms = inject(FormBuilder).nonNullable;
  protected readonly auth = inject(Auth);
  protected readonly busy = signal<'details' | 'password' | 'verify' | 'deactivate' | null>(null);
  protected readonly leaving = viewChild.required(Sheet);

  protected readonly details = this.forms.group({
    firstName: [this.auth.user()?.firstName ?? '', [Validators.required, Validators.maxLength(50)]],
    lastName: [this.auth.user()?.lastName ?? '', [Validators.required, Validators.maxLength(50)]],
    phone: [this.auth.user()?.phone ?? '', phoneNumber]
  });
  protected readonly password = this.forms.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, strongPassword]]
  });

  protected saveDetails(): void {
    this.details.markAllAsTouched();
    if (this.details.invalid) return;
    this.run('details', this.account.updateProfile(this.details.getRawValue()), 'Details saved', this.details);
  }

  protected changePassword(form: FormGroupDirective): void {
    this.password.markAllAsTouched();
    if (this.password.invalid) return;
    const { currentPassword, newPassword } = this.password.getRawValue();
    this.run('password', this.auth.changePassword(currentPassword, newPassword), 'Password changed. Other devices were signed out.', this.password, () => form.resetForm());
  }

  protected resendVerification(): void {
    this.run('verify', this.auth.resendVerification(), 'We’ve sent you a new link');
  }

  protected deactivate(): void {
    this.run('deactivate', this.account.deactivate(), 'Your account is deactivated', undefined, () => void this.router.navigateByUrl('/'));
  }

  private run(name: 'details' | 'password' | 'verify' | 'deactivate', work: Observable<void>, done: string, form = this.details as typeof this.details | typeof this.password | undefined, after?: () => void): void {
    this.busy.set(name);
    work.pipe(finalize(() => this.busy.set(null))).subscribe({
      next: () => {
        this.toasts.show(done);
        after?.();
      },
      error: (failure: Error) => {
        if (!form || !showServerErrors(form, failure)) this.toasts.show(failure.message);
      }
    });
  }
}
