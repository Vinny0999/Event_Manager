import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '../core/auth';
import { Account } from '../core/data';
import { Toasts } from '../core/toasts';
import { Icon } from './icon';

@Component({
  selector: 'app-save-button',
  imports: [Icon],
  template: `
    <button type="button" (click)="toggle($event)" [attr.aria-pressed]="saved()" [attr.aria-label]="(saved() ? 'Remove from saved: ' : 'Save: ') + name()">
      <app-icon name="heart" [filled]="saved()" />
    </button>
  `,
  styles: `
    button {
      display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 50%; cursor: pointer;
      color: var(--ink); background: rgb(255 255 255 / 0.82); backdrop-filter: blur(12px);
      transition: transform 0.3s var(--spring), color 0.2s;
      &:hover { transform: scale(1.08); }
      &:active { transform: scale(0.9); }
      &[aria-pressed='true'] { color: #ff2d55; }
      &::after { content: ''; position: absolute; inset: -4px; }
    }
    :host { position: relative; display: inline-block; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SaveButton {
  readonly eventId = input.required<string>();
  readonly name = input('event');
  private readonly account = inject(Account);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  protected readonly saved = computed(() => this.account.savedIds().has(this.eventId()));

  protected toggle(click: MouseEvent): void {
    // The button often sits on top of a card that is itself a link.
    click.preventDefault();
    click.stopPropagation();
    if (!this.auth.isSignedIn()) {
      void this.router.navigate(['/auth/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.account.setSaved(this.eventId(), !this.saved()).subscribe({
      error: (error: Error) => this.toasts.show(error.message)
    });
  }
}
