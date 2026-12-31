import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { CategoriesApi, EventsApi } from '../../core/data';
import { EventArt } from '../../shared/event-art';
import { EventCard } from '../../shared/event-card';
import { Gallery } from '../../shared/gallery';
import { Icon } from '../../shared/icon';
import { DarkSection, Reveal, ScrollProgress } from '../../shared/motion';
import { Pass } from '../../shared/pass';

const STATEMENT = 'No queue at the counter. No paper to lose. Your ticket stays with you, and it opens the door.';

/** Lays tiles out in rows of four columns, widening some so that every row is full. */
const spanOf = (index: number, count: number): number => {
  const row = Math.floor(index / 3);
  const left = count - row * 3;
  if (left < 3) return 4 / left;
  return index % 3 === (row % 2 ? 2 : 0) ? 2 : 1;
};

@Component({
  selector: 'app-home',
  imports: [DarkSection, EventArt, EventCard, Gallery, Icon, Pass, Reveal, RouterLink, ScrollProgress],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Home {
  private readonly eventsApi = inject(EventsApi);
  private readonly categoriesApi = inject(CategoriesApi);
  protected readonly auth = inject(Auth);

  protected readonly words = STATEMENT.split(' ');
  private readonly upcoming = rxResource({ stream: () => this.eventsApi.list({ limit: 12 }) });
  private readonly categories = rxResource({ stream: () => this.categoriesApi.popular(8) });

  protected readonly failed = computed(() => this.upcoming.status() === 'error');
  protected readonly events = computed(() => (this.upcoming.hasValue() ? this.upcoming.value().events : []));
  protected readonly topics = computed(() => {
    const topics = (this.categories.hasValue() ? this.categories.value() : []).filter((category) => category.eventsCount);
    return topics.map((category, index) => ({ category, span: spanOf(index, topics.length) }));
  });
  /** Three different-looking passes for the opening, the soonest one in front. */
  protected readonly fan = computed(() => {
    const kinds = new Set<string>();
    return this.events()
      .filter(({ category, isSoldOut }) => !isSoldOut && !kinds.has(category.icon) && kinds.add(category.icon))
      .slice(0, 3);
  });

  protected retry(): void {
    this.upcoming.reload();
    this.categories.reload();
  }
}
