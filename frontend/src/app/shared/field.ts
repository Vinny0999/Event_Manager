import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';
import { ApiFailure } from '../core/api';

const describe = (label: string, errors: ValidationErrors): string => {
  if (errors['server']) return errors['server'];
  if (errors['required']) return `${label} is required.`;
  if (errors['email']) return 'Enter an email address like name@example.com.';
  if (errors['password']) return 'Use at least 8 characters, with an uppercase letter, a lowercase letter and a number.';
  if (errors['mismatch']) return 'The passwords don’t match.';
  if (errors['minlength']) return `Use at least ${errors['minlength'].requiredLength} characters.`;
  if (errors['maxlength']) return `Use ${errors['maxlength'].requiredLength} characters or fewer.`;
  if (errors['min']) return `Enter ${errors['min'].min} or more.`;
  if (errors['phone']) return 'Enter a phone number like +33 6 12 34 56 78.';
  if (errors['endBeforeStart']) return 'The event must end after it starts.';
  return `Check the ${label.toLowerCase()}.`;
};

/** Wraps an input with its label, and explains what is wrong once the person has left the field. */
@Component({
  selector: 'app-field',
  template: `
    <label class="field" [class.invalid]="message()">
      <ng-content />
      <span>{{ label() }}</span>
      @if (message(); as text) { <small role="alert">{{ text }}</small> } @else if (hint()) { <small class="hint">{{ hint() }}</small> }
    </label>
  `,
  styles: `:host { display: block; min-width: 0; }`,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Field implements OnInit {
  readonly label = input.required<string>();
  readonly control = input.required<AbstractControl>();
  readonly hint = input<string>();
  private readonly changes = inject(ChangeDetectorRef);
  private readonly destroyed = inject(DestroyRef);

  ngOnInit(): void {
    this.control().events.pipe(takeUntilDestroyed(this.destroyed)).subscribe(() => this.changes.markForCheck());
  }

  protected message(): string | null {
    const { touched, errors } = this.control();
    return touched && errors ? describe(this.label(), errors) : null;
  }
}

export const strongPassword: ValidatorFn = ({ value }) =>
  !value || (value.length >= 8 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value)) ? null : { password: true };

export const phoneNumber: ValidatorFn = ({ value }) => (!value || /^\+?[\d\s().-]{6,20}$/.test(value) ? null : { phone: true });

/** Puts the server's complaints next to the fields they are about. Returns false when none of them matched. */
export const showServerErrors = (form: FormGroup, failure: unknown): boolean => {
  if (!(failure instanceof ApiFailure)) return false;
  let matched = false;
  for (const [path, message] of Object.entries(failure.fields)) {
    const control = form.get(path.replace(/\[(\d+)\]/g, '.$1'));
    if (!control) continue;
    control.setErrors({ server: message });
    control.markAsTouched();
    matched = true;
  }
  return matched;
};
