import { ChangeDetectionStrategy, Component, booleanAttribute, input, output } from '@angular/core';

/** What a list shows when it has nothing to show, or could not load. */
@Component({
  selector: 'app-empty',
  template: `
    <h2 class="tile-title">{{ title() }}</h2>
    @if (text()) { <p class="muted">{{ text() }}</p> }
    <ng-content />
    @if (retryable()) { <button class="button small" type="button" (click)="retry.emit()">Try again</button> }
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: clamp(56px, 9vw, 110px) 22px; text-align: center; }
    p { max-width: 30em; margin-bottom: 12px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Empty {
  readonly title = input.required<string>();
  readonly text = input<string>();
  readonly retryable = input(false, { transform: booleanAttribute });
  readonly retry = output<void>();
}
