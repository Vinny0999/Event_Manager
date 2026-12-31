import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { NavigationStart, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Auth } from '../core/auth';
import { Icon } from '../shared/icon';
import { NavTone } from '../shared/motion';

@Component({
  selector: 'app-nav',
  imports: [Icon, RouterLink, RouterLinkActive],
  templateUrl: './nav.html',
  styleUrl: './nav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Nav {
  private readonly router = inject(Router);
  protected readonly auth = inject(Auth);
  protected readonly tone = inject(NavTone);
  protected readonly menuOpen = signal(false);
  private readonly accountMenu = viewChild<ElementRef<HTMLElement>>('accountMenu');

  protected readonly links = computed(() => [
    { path: '/events', label: 'Events' },
    ...(this.auth.isSignedIn() ? [{ path: '/dashboard', label: 'For you' }, { path: '/tickets', label: 'Tickets' }] : []),
    ...(this.auth.isOrganizer() ? [{ path: '/organizer', label: 'Organize' }] : []),
    ...(this.auth.isAdmin() ? [{ path: '/admin', label: 'Admin' }] : [])
  ]);

  constructor() {
    this.router.events
      .pipe(filter((event) => event instanceof NavigationStart), takeUntilDestroyed())
      .subscribe(() => {
        this.menuOpen.set(false);
        this.accountMenu()?.nativeElement.hidePopover?.();
      });
  }

  protected signOut(): void {
    this.auth.signOut();
    void this.router.navigateByUrl('/');
  }
}
