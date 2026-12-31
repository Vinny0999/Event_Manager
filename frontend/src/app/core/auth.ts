import { isPlatformBrowser } from '@angular/common';
import { HttpContext, HttpContextToken, HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Observable, catchError, finalize, map, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { Api } from './api';
import { Role, Session, User } from './models';
import { Toasts } from './toasts';

const STORAGE_KEY = 'event-manager.session';

/** Marks requests that must not trigger a session refresh, such as signing in with a wrong password. */
const WITHOUT_REFRESH = new HttpContextToken(() => false);
const withoutRefresh = () => new HttpContext().set(WITHOUT_REFRESH, true);

export interface Registration {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: 'user' | 'organizer';
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly api = inject(Api);
  private readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly session = signal<Session | null>(this.restore());
  private refreshing?: Observable<string>;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isSignedIn = computed(() => this.session() !== null);
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  readonly isOrganizer = computed(() => this.user()?.role === 'organizer' || this.isAdmin());

  signIn(credentials: { email: string; password: string }): Observable<User> {
    return this.open('/auth/login', credentials);
  }

  register(details: Registration): Observable<User> {
    return this.open('/auth/register', details);
  }

  signOut(): void {
    this.store(null);
  }

  /** Renews the session. Requests that fail together share one renewal. */
  refresh(): Observable<string> {
    const refreshToken = this.session()?.refreshToken;
    if (!refreshToken) return throwError(() => new Error('Not signed in'));

    this.refreshing ??= this.api.post<Session>('/auth/refresh-token', { refreshToken }, withoutRefresh()).pipe(
      tap((session) => this.store(session)),
      map((session) => session.token),
      finalize(() => (this.refreshing = undefined)),
      shareReplay(1)
    );
    return this.refreshing;
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.api.post<Session>('/users/change-password', { currentPassword, newPassword }).pipe(
      map((session) => this.store(session))
    );
  }

  requestPasswordReset(email: string): Observable<void> {
    return this.api.post('/auth/forgot-password', { email }, withoutRefresh());
  }

  resetPassword(token: string, password: string): Observable<void> {
    return this.api.post('/auth/reset-password', { token, password }, withoutRefresh());
  }

  verifyEmail(token: string): Observable<void> {
    return this.api.post<void>('/auth/verify-email', { token }, withoutRefresh()).pipe(
      tap(() => this.updateUser({ isVerified: true }))
    );
  }

  resendVerification(): Observable<void> {
    return this.api.post('/auth/resend-verification');
  }

  updateUser(changes: Partial<User>): void {
    const session = this.session();
    if (session) this.store({ ...session, user: { ...session.user, ...changes } });
  }

  private open(path: string, body: unknown): Observable<User> {
    return this.api.post<Session>(path, body, withoutRefresh()).pipe(
      tap((session) => this.store(session)),
      map((session) => session.user)
    );
  }

  private store(session: Session | null): void {
    this.session.set(session);
    if (!this.inBrowser) return;
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  }

  private restore(): Session | null {
    if (!this.inBrowser) return null;
    try {
      const session = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Session | null;
      return session?.token && session.user ? session : null;
    } catch {
      return null;
    }
  }
}

const withToken = (request: HttpRequest<unknown>, token: string) =>
  request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

/** Signs API requests, and renews an expired session once before giving up. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api')) return next(request);

  const auth = inject(Auth);
  const router = inject(Router);
  const toasts = inject(Toasts);
  const token = auth.token();
  const signed = token ? withToken(request, token) : request;
  if (!token || request.context.get(WITHOUT_REFRESH)) return next(signed);

  return next(signed).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) return throwError(() => error);

      return auth.refresh().pipe(
        catchError((refreshError) => {
          if (auth.isSignedIn()) {
            auth.signOut();
            toasts.show('Your session has ended. Please sign in again.');
            void router.navigate(['/auth/login'], { queryParams: { returnUrl: router.url } });
          }
          return throwError(() => refreshError);
        }),
        switchMap((renewed) => next(withToken(request, renewed)))
      );
    })
  );
};

/** Lets signed-in people through, optionally only those with one of the given roles. */
export const signedIn = (...roles: Role[]): CanActivateFn => (route, state) => {
  const user = inject(Auth).user();
  const router = inject(Router);
  if (!user) return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });
  return roles.length === 0 || roles.includes(user.role) || router.createUrlTree(['/unauthorized']);
};

export const signedOut: CanActivateFn = () => !inject(Auth).isSignedIn() || inject(Router).createUrlTree(['/dashboard']);
