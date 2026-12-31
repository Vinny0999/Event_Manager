import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class Toasts {
  private nextId = 0;
  readonly items = signal<Toast[]>([]);

  show(message: string, duration = 4500): void {
    const toast = { id: this.nextId++, message };
    // Two at most: a taller pile would hide the page.
    this.items.update((items) => [...items.slice(-1), toast]);
    setTimeout(() => this.dismiss(toast.id), duration);
  }

  dismiss(id: number): void {
    this.items.update((items) => items.filter((item) => item.id !== id));
  }
}
