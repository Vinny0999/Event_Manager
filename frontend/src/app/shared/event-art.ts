import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input, signal } from '@angular/core';
import { Category, EventSummary } from '../core/models';
import { drawArtwork } from './artwork';

/** The picture for an event: its own photo when there is one, otherwise a generated poster. */
@Component({
  selector: 'app-event-art',
  template: `
    @if (photo(); as url) {
      <img [src]="url" alt="" (error)="failed.set(url)">
    } @else {
      <svg [attr.viewBox]="wide() ? '0 0 1200 500' : '0 0 400 500'" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        @for (shape of art().shapes; track $index) {
          <path [attr.d]="shape.d" [attr.fill]="shape.fill ?? 'none'" [attr.stroke]="shape.stroke"
            [attr.stroke-width]="shape.width" [attr.opacity]="shape.opacity" stroke-linecap="round" />
        }
      </svg>
    }
  `,
  styles: `
    :host { display: block; position: relative; overflow: hidden; }
    svg, img { position: absolute; inset: 0; width: 100%; height: 100%; }
    img { object-fit: cover; }
  `,
  host: { '[style.background]': 'art().background' },
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EventArt {
  readonly event = input<Pick<EventSummary, 'title' | 'images' | 'category'>>();
  readonly category = input<Pick<Category, 'name' | 'icon' | 'color'>>();
  readonly wide = input(false, { transform: booleanAttribute });

  protected readonly failed = signal('');
  protected readonly photo = computed(() => {
    const images = this.event()?.images ?? [];
    const url = (images.find((image) => image.isPrimary) ?? images[0])?.url;
    return url && url !== this.failed() ? url : null;
  });
  protected readonly art = computed(() => {
    const category = this.event()?.category ?? this.category();
    return drawArtwork(category?.icon ?? 'category', this.event()?.title ?? category?.name ?? '', this.wide(), category?.color);
  });
}
