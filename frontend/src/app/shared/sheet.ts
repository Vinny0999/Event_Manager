import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { Icon } from './icon';

/** A modal sheet. The browser's own dialog keeps focus inside and closes on Escape. */
@Component({
  selector: 'app-sheet',
  imports: [Icon],
  template: `
    <dialog #dialog autofocus [attr.aria-label]="label()" (close)="closed.emit()" (cancel)="onCancel($event)" (click)="onBackdrop($event)">
      <div class="content">
        <button class="round" type="button" (click)="close()" [disabled]="locked()" aria-label="Close"><app-icon name="close" /></button>
        <ng-content />
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(560px, calc(100vw - 32px)); max-height: min(860px, calc(100dvh - 48px)); padding: 0; border: 0; border-radius: var(--radius-large);
      color: inherit; background: #fff; overflow: auto; overscroll-behavior: contain;
      opacity: 0; transform: translateY(60px) scale(0.97);
      transition: opacity 0.25s, transform 0.5s var(--ease), overlay 0.5s allow-discrete, display 0.5s allow-discrete;
    }
    dialog[open] { opacity: 1; transform: none; }
    dialog:focus-visible { outline: 0; }
    @starting-style { dialog[open] { opacity: 0; transform: translateY(60px) scale(0.97); } }
    dialog::backdrop { background: rgb(0 0 0 / 0.4); backdrop-filter: blur(12px); animation: fade 0.3s; }
    @keyframes fade { from { opacity: 0; } }
    .content { position: relative; padding: clamp(28px, 6vw, 48px); }
    .round { position: absolute; top: 16px; right: 16px; width: 34px; height: 34px; z-index: 1; }
    @media (max-width: 560px) {
      dialog { width: 100vw; max-width: none; margin: auto 0 0; border-radius: var(--radius-large) var(--radius-large) 0 0; transform: translateY(100%); }
      @starting-style { dialog[open] { transform: translateY(100%); } }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Sheet {
  readonly label = input.required<string>();
  /** Prevents closing while something must finish, such as a payment. */
  readonly locked = input(false);
  readonly closed = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    this.dialog().nativeElement.showModal();
  }

  /** Closes when the person asks to, unless something must finish first. */
  close(): void {
    if (!this.locked()) this.finish();
  }

  /** Closes because the work is done. */
  finish(): void {
    this.dialog().nativeElement.close();
  }

  protected onCancel(event: Event): void {
    if (this.locked()) event.preventDefault();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }
}
