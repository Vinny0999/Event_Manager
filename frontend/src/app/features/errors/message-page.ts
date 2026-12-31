import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Empty } from '../../shared/async-state';

@Component({
  selector: 'app-message-page',
  imports: [Empty, RouterLink],
  template: `
    @if (kind() === 'forbidden') {
      <app-empty title="This page is for someone else" text="Your account doesn’t have access to it.">
        <a class="button small" routerLink="/dashboard">Go to your page</a>
      </app-empty>
    } @else {
      <app-empty title="There’s nothing at this address" text="The link may be old, or mistyped.">
        <a class="button small" routerLink="/events">Browse events</a>
      </app-empty>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MessagePage {
  readonly kind = input<string>();
}
