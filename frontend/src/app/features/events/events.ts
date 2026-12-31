import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, PLATFORM_ID, afterNextRender, computed, inject, input, linkedSignal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { CategoriesApi, EventList, EventsApi } from '../../core/data';
import { EventQuery } from '../../core/models';
import { Empty } from '../../shared/async-state';
import { EventCard } from '../../shared/event-card';
import { Icon } from '../../shared/icon';
import { Reveal } from '../../shared/motion';

const PRICES: Record<string, number> = { free: 0, '50': 50, '100': 100 };
const DAY = 24 * 60 * 60 * 1000;
const SORTS = ['date', 'price', 'title', 'popularity'] as const;

/** The page's filters live in its address, so a search can be shared, bookmarked and stepped back through. */
@Component({
  selector: 'app-events',
  imports: [Empty, EventCard, Icon, Reveal, RouterLink],
  templateUrl: './events.html',
  styleUrl: './events.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Events {
  readonly search = input<string>();
  readonly category = input<string>();
  readonly city = input<string>();
  readonly when = input<string>();
  readonly price = input<string>();
  readonly sort = input<string>();
  readonly organizer = input<string>();
  readonly page = input<string>();
  readonly focus = input<string>();

  private readonly eventsApi = inject(EventsApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly router = inject(Router);
  private readonly searchField = viewChild.required<ElementRef<HTMLInputElement>>('searchField');
  private readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private typing?: ReturnType<typeof setTimeout>;

  private readonly query = computed((): EventQuery => {
    const days = { week: 7, month: 30 }[this.when() ?? ''];
    return {
      limit: 12,
      page: Number(this.page()) || 1,
      search: this.search(),
      category: this.category(),
      city: this.city(),
      organizer: this.organizer(),
      maxPrice: PRICES[this.price() ?? ''],
      // Rounded to the day, so the server and the browser ask the same question.
      endDate: days ? new Date(Math.ceil(Date.now() / DAY + days) * DAY).toISOString() : undefined,
      sortBy: SORTS.find((sort) => sort === this.sort()) ?? 'date'
    };
  });

  protected readonly results = rxResource({ params: this.query, stream: ({ params }) => this.eventsApi.list(params) });
  private readonly categoryList = rxResource({ stream: () => this.categoriesApi.all() });
  private readonly cityList = rxResource({ stream: () => this.eventsApi.cities() });

  /** Keeps the previous results on screen while the next ones load. */
  protected readonly shown = linkedSignal<EventList | undefined, EventList | undefined>({
    source: () => (this.results.hasValue() ? this.results.value() : undefined),
    computation: (current, previous) => current ?? previous?.value
  });
  protected readonly categories = computed(() => (this.categoryList.hasValue() ? this.categoryList.value() : []));
  protected readonly cities = computed(() => (this.cityList.hasValue() ? this.cityList.value() : []));
  protected readonly filtered = computed(() =>
    Boolean(this.search() || this.category() || this.city() || this.when() || this.price() || this.organizer())
  );
  protected readonly organizerName = computed(() => {
    const organizer = this.organizer() ? this.shown()?.events[0]?.organizer : undefined;
    return organizer && `${organizer.firstName} ${organizer.lastName}`;
  });
  protected readonly placeholders = Array.from({ length: 8 });

  constructor() {
    afterNextRender(() => {
      if (this.focus() !== 'search') return;
      this.searchField().nativeElement.focus();
      this.apply({ focus: null }, true);
    });
  }

  protected type(value: string): void {
    clearTimeout(this.typing);
    this.typing = setTimeout(() => this.apply({ search: value.trim() || null }, true), 250);
  }

  protected apply(changes: Record<string, string | null>, replaceUrl = false): void {
    void this.router.navigate([], {
      queryParams: { page: null, ...changes }, queryParamsHandling: 'merge', replaceUrl, scroll: 'manual'
    });
  }

  protected goToPage(page: number): void {
    this.apply({ page: page > 1 ? String(page) : null });
    if (this.inBrowser) scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected clear(): void {
    this.searchField().nativeElement.value = '';
    void this.router.navigate([], { queryParams: {} });
  }
}
