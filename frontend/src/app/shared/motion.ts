import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Directive, ElementRef, Injectable, PLATFORM_ID, afterNextRender, effect, inject, input, signal } from '@angular/core';

export const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One scroll listener for the page, at most one update per frame. */
@Injectable({ providedIn: 'root' })
export class ScrollFrames {
  private readonly listeners = new Set<() => void>();
  private queued = false;

  watch(listener: () => void): () => void {
    if (this.listeners.size === 0) {
      addEventListener('scroll', this.queue, { passive: true });
      addEventListener('resize', this.queue);
    }
    this.listeners.add(listener);
    listener();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size > 0) return;
      removeEventListener('scroll', this.queue);
      removeEventListener('resize', this.queue);
    };
  }

  private readonly queue = () => {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      for (const listener of this.listeners) listener();
    });
  };
}

/**
 * Publishes how far an element has scrolled as the CSS variable --p, from 0 to 1.
 * "pin" runs while a tall section scrolls past; "enter" runs while the element rises into view.
 */
@Directive({ selector: '[appScrollProgress]' })
export class ScrollProgress {
  readonly mode = input<'pin' | 'enter' | ''>('pin', { alias: 'appScrollProgress' });

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const frames = inject(ScrollFrames);
    const destroyed = inject(DestroyRef);

    afterNextRender(() => {
      const stop = frames.watch(() => {
        const { top, height } = element.getBoundingClientRect();
        const progress = this.mode() === 'enter'
          ? (innerHeight - top) / (innerHeight * 0.75)
          : -top / Math.max(1, height - innerHeight);
        element.style.setProperty('--p', Math.min(1, Math.max(0, progress)).toFixed(4));
      });
      destroyed.onDestroy(stop);
    });
  }
}

/** Lets a dark section tell the navigation bar to match while it passes underneath. */
@Injectable({ providedIn: 'root' })
export class NavTone {
  readonly dark = signal(false);
}

@Directive({ selector: '[appDarkSection]' })
export class DarkSection {
  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const frames = inject(ScrollFrames);
    const tone = inject(NavTone);
    const destroyed = inject(DestroyRef);

    afterNextRender(() => {
      const stop = frames.watch(() => {
        const { top, bottom } = element.getBoundingClientRect();
        tone.dark.set(top < 24 && bottom > 24);
      });
      destroyed.onDestroy(() => {
        stop();
        tone.dark.set(false);
      });
    });
  }
}

/** Raises an element into place the first time it scrolls into view. */
@Directive({ selector: '[appReveal]' })
export class Reveal {
  /** Delay in steps, for items that should arrive one after another. */
  readonly step = input(0, { alias: 'appReveal', transform: (value: number | string) => Number(value) || 0 });

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyed = inject(DestroyRef);

    afterNextRender(() => {
      // Whatever is already on screen stays put. Hiding it now would make the page blink.
      if (prefersReducedMotion() || element.getBoundingClientRect().top < innerHeight) return;

      element.classList.add('reveal');
      element.style.setProperty('--step', String(this.step()));
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        element.classList.add('revealed');
        observer.disconnect();
      }, { rootMargin: '0px 0px -8% 0px' });
      observer.observe(element);
      destroyed.onDestroy(() => observer.disconnect());
    });
  }
}

/** Counts up to a number when it appears. The real value is in the page from the start. */
@Directive({ selector: '[appCountUp]', host: { '[textContent]': 'shown()' } })
export class CountUp {
  readonly value = input.required<number>({ alias: 'appCountUp' });
  readonly format = input<(value: number) => string>((value) => Math.round(value).toLocaleString('en-US'));
  protected readonly shown = signal('');

  constructor() {
    const animate = isPlatformBrowser(inject(PLATFORM_ID)) && !prefersReducedMotion();
    let frame = 0;
    inject(DestroyRef).onDestroy(() => animate && cancelAnimationFrame(frame));

    effect(() => {
      const target = this.value();
      const format = this.format();
      if (!animate || target === 0) {
        this.shown.set(format(target));
        return;
      }
      cancelAnimationFrame(frame);
      const started = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - started) / 1100);
        this.shown.set(format(t === 1 ? target : Math.floor(target * (1 - (1 - t) ** 4))));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
  }
}
