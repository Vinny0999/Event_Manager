import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const ICONS = {
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.3 15.3 20 20',
  menu: 'M4 8.5h16M4 15.5h16',
  close: 'M6 6l12 12M18 6 6 18',
  left: 'M14.5 5.5 8 12l6.5 6.5',
  right: 'M9.5 5.5 16 12l-6.5 6.5',
  down: 'M5.5 9.5 12 16l6.5-6.5',
  heart: 'M12 20S3.8 15.2 3.8 9.2A4.4 4.4 0 0 1 12 6.9a4.4 4.4 0 0 1 8.2 2.3C20.2 15.2 12 20 12 20Z',
  calendar: 'M4.5 7.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2ZM4.5 10h15M8.5 3.5v3M15.5 3.5v3',
  pin: 'M12 21s6.8-6.2 6.8-11.2a6.8 6.8 0 0 0-13.6 0C5.2 14.8 12 21 12 21ZM12 12.3a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  ticket: 'M6 3.5h3a3 3 0 0 0 6 0h3a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM8 15.5h8',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5a7.5 7.5 0 0 1 15 0',
  check: 'm5 12.5 4.5 4.5L19 7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  share: 'M12 15V3.5M8 7l4-3.5L16 7M7 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1',
  tag: 'M4 5.5A1.5 1.5 0 0 1 5.5 4h6L20 12.5 12.5 20 4 11.5ZM8.300 8.300h.01',
  chart: 'M5 20v-6M12 20V4M19 20v-9',
  scan: 'M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M4 12h16',
  music: 'M9 17.5V5.5l10-2v12M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  technology: 'M7 7h10v10H7ZM10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5',
  arts: 'M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.600-2.100-.6-1.700.4-2.900 2-2.900h2.200a2.700 2.700 0 0 0 2.700-2.800c-.2-5.200-4-9.200-8.5-9.200ZM8 11h.01M11 7.5h.01M15.5 8.5h.01',
  food: 'M7 3.5h10l-.600 5.5a4.400 4.400 0 0 1-8.800 0ZM12 13.5v7M8.5 20.5h7',
  sports: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM5.5 6.5c4 2.5 4 8.5 0 11M18.5 6.5c-4 2.5-4 8.5 0 11',
  wellness: 'M12 20c-4.5 0-8-2.5-8.5-7 3 0 5.5 1 8.5 7ZM12 20c4.5 0 8-2.5 8.5-7-3 0-5.5 1-8.5 7ZM12 20c-3.5-5-3.5-11 0-16 3.5 5 3.5 11 0 16Z',
  business: 'M4 9a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 9v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18ZM9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M4 13h16',
  education: 'M2.5 9 12 4.5 21.5 9 12 13.5ZM6.5 11v5c3 2.300 8 2.300 11 0v-5',
  category: 'M12 4l2.200 5.300 5.800.5-4.400 3.800 1.300 5.700L12 16.300l-4.900 3 1.300-5.700L4 9.800l5.800-.5Z',
  all: 'M5 5h5v5H5ZM14 5h5v5h-5ZM5 14h5v5H5ZM14 14h5v5h-5Z'
} as const;

export type IconName = keyof typeof ICONS;

@Component({
  selector: 'app-icon',
  template: `<svg viewBox="0 0 24 24" [attr.fill]="filled() ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.6"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="path()" /></svg>`,
  styles: `:host { display: inline-flex; width: 1.25em; height: 1.25em; flex: none; } svg { width: 100%; height: 100%; }`,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Icon {
  readonly name = input.required<IconName | (string & {})>();
  readonly filled = input(false);
  protected readonly path = computed(() => ICONS[this.name() as IconName] ?? ICONS.category);
}
