import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, effect, inject, input, signal } from '@angular/core';

/** A QR code drawn as a single vector path, so it stays sharp at any size. */
@Component({
  selector: 'app-qr-code',
  template: `
    @if (code(); as qr) {
      <svg [attr.viewBox]="'0 0 ' + qr.size + ' ' + qr.size" shape-rendering="crispEdges" role="img" aria-label="Ticket QR code">
        <path [attr.d]="qr.path" fill="#000" />
      </svg>
    }
  `,
  styles: `:host { display: block; aspect-ratio: 1; background: #fff; } svg { display: block; width: 100%; height: 100%; }`,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class QrCode {
  readonly value = input.required<string>();
  protected readonly code = signal<{ size: number; path: string } | null>(null);

  constructor() {
    const inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    effect(() => {
      const value = this.value();
      if (inBrowser) void this.draw(value);
    });
  }

  private async draw(value: string): Promise<void> {
    const { create } = await import('qrcode').then((module) => module.default ?? module);
    const { size, data } = create(value, { errorCorrectionLevel: 'M' }).modules;
    let path = '';
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) if (data[y * size + x]) path += `M${x} ${y}h1v1h-1z`;
    }
    if (value === this.value()) this.code.set({ size, path });
  }
}
