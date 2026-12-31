import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EventDetail } from './event-detail';

const type = (id: string, sold: number, price = 20) =>
  ({ _id: id, name: `Type ${id}`, price, quantity: 10, sold, maxPerUser: 4, isActive: true });

const event = (ticketTypes: ReturnType<typeof type>[]) => ({
  _id: 'e1', title: 'Night Run', description: 'First.\n\nSecond.', category: { _id: 'c', name: 'Sports', icon: 'sports', color: '#34c759' },
  organizer: { _id: 'o', firstName: 'John', lastName: 'O' }, images: [], tags: [], status: 'published', visibility: 'public',
  venue: { name: 'Quai', address: { city: 'Paris', country: 'France' } }, analytics: { views: 1, favorites: 0 },
  dateTime: { start: '2090-01-16T20:00:00Z', end: '2090-01-16T23:00:00Z', timezone: 'Europe/Paris' },
  minPrice: 20, maxPrice: 20, isSoldOut: false, ticketTypes
});

describe('choosing tickets', () => {
  const setup = async (ticketTypes: ReturnType<typeof type>[]) => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(EventDetail);
    fixture.componentRef.setInput('id', 'e1');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const answer = async (types: ReturnType<typeof type>[]) => {
      http.expectOne('/api/events/e1').flush({ success: true, data: { event: event(types) } });
      await fixture.whenStable();
    };
    await answer(ticketTypes);
    const page = fixture.nativeElement as HTMLElement;
    const checked = () => page.querySelector('.option.selected strong')?.textContent;
    return { fixture, page, checked, answer };
  };

  it('starts on the first type with seats and never offers more than are left', async () => {
    const { page, checked, fixture } = await setup([type('a', 10), type('b', 8)]);
    expect(checked()).toBe('Type b');
    const more = page.querySelector<HTMLButtonElement>('[aria-label="More"]')!;
    more.click();
    await fixture.whenStable();
    expect(page.querySelector('output')?.textContent).toBe('2');
    expect(more.disabled).toBe(true);
  });

  it('keeps the choice when the counts refresh, and keeps the checkout when the last seat goes', async () => {
    const { page, checked, fixture, answer } = await setup([type('a', 0), type('b', 9)]);
    page.querySelectorAll<HTMLInputElement>('.option input')[1].dispatchEvent(new Event('change'));
    await fixture.whenStable();
    const refresh = (types: ReturnType<typeof type>[]) => {
      fixture.componentInstance['details'].reload();
      fixture.detectChanges();
      return answer(types);
    };

    await refresh([type('a', 1), type('b', 9)]);
    expect(checked()).toBe('Type b');
    await refresh([type('a', 10), type('b', 10)]);
    expect(checked()).toBeUndefined();
    expect(page.querySelector('app-checkout')).not.toBeNull();
  });
});
