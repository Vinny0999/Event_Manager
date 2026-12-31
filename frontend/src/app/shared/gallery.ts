import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, signal, viewChild } from '@angular/core';
import { Icon } from './icon';

/** A row that runs off the edge of the screen, with buttons for people without a trackpad. */
@Component({
  selector: 'app-gallery',
  imports: [Icon],
  template: `
    <div class="track" #track role="region" [attr.aria-label]="label()" tabindex="0" (scroll)="measure()"><ng-content /></div>
    <div class="paddles">
      <button class="round" type="button" (click)="move(-1)" [disabled]="atStart()" aria-label="Previous"><app-icon name="left" /></button>
      <button class="round" type="button" (click)="move(1)" [disabled]="atEnd()" aria-label="Next"><app-icon name="right" /></button>
    </div>
  `,
  styles: `
    .track {
      display: flex; gap: 20px; padding: 12px var(--gutter) 28px; overflow-x: auto; overscroll-behavior-x: contain;
      scroll-snap-type: x mandatory; scroll-padding-inline: var(--gutter); scrollbar-width: none;
    }
    .track::-webkit-scrollbar { display: none; }
    .track:focus-visible { outline-offset: -4px; }
    .paddles { display: flex; justify-content: flex-end; gap: 14px; padding-inline: var(--gutter); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Gallery {
  readonly label = input.required<string>();
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  protected readonly atStart = signal(true);
  protected readonly atEnd = signal(false);

  constructor() {
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(this.track().nativeElement);
      destroyed.onDestroy(() => observer.disconnect());
    });
  }

  protected measure(): void {
    const { scrollLeft, scrollWidth, clientWidth } = this.track().nativeElement;
    this.atStart.set(scrollLeft < 8);
    this.atEnd.set(scrollLeft > scrollWidth - clientWidth - 8);
  }

  protected move(direction: 1 | -1): void {
    const track = this.track().nativeElement;
    const card = track.firstElementChild?.clientWidth ?? 320;
    const visible = Math.max(1, Math.floor(track.clientWidth / (card + 20)) - 1);
    track.scrollBy({ left: direction * visible * (card + 20), behavior: 'smooth' });
  }
}
