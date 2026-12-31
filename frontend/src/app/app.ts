import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from './layout/footer';
import { Nav } from './layout/nav';
import { ToastStack } from './layout/toast-stack';

@Component({
  selector: 'app-root',
  imports: [Footer, Nav, RouterOutlet, ToastStack],
  template: `
    <a class="skip" href="#main" (click)="skip($event)">Skip to content</a>
    <app-nav />
    <main id="main" tabindex="-1"><router-outlet /></main>
    <app-footer />
    <app-toast-stack />
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 100dvh; }
    main { flex: 1; outline: 0; }
    .skip { position: fixed; top: 6px; left: 6px; z-index: 100; padding: 8px 14px; border-radius: 8px; background: #fff; transform: translateY(-200%); }
    .skip:focus { transform: none; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App {
  /** A plain #main link would navigate to the home page, because of <base href>. */
  protected skip(event: Event): void {
    event.preventDefault();
    document.getElementById('main')?.focus();
  }
}
