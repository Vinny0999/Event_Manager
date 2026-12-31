import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Toasts } from '../core/toasts';

@Component({
  selector: 'app-toast-stack',
  template: `
    <div aria-live="polite" role="status">
      @for (toast of toasts.items(); track toast.id) {
        <button type="button" (click)="toasts.dismiss(toast.id)" animate.leave="leaving">{{ toast.message }}</button>
      }
    </div>
  `,
  styles: `
    div { position: fixed; inset: auto 16px max(24px, env(safe-area-inset-bottom)); z-index: 90; display: grid; justify-items: center; gap: 10px; pointer-events: none; }
    button {
      max-width: min(440px, 100%); padding: 13px 22px; border: 0; border-radius: 22px; pointer-events: auto; cursor: pointer;
      background: rgb(29 29 31 / 0.88); backdrop-filter: saturate(180%) blur(20px); color: #fff;
      font-size: 14px; line-height: 1.4; letter-spacing: -0.016em; animation: arrive 0.6s var(--spring);
    }
    .leaving { animation: leave 0.2s ease-in forwards; }
    @keyframes arrive { from { opacity: 0; transform: translateY(30px) scale(0.9); } }
    @keyframes leave { to { opacity: 0; transform: translateY(10px); } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ToastStack {
  protected readonly toasts = inject(Toasts);
}
