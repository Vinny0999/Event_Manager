import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { localPath } from '../features/auth/login';
import { Api } from './api';
import { Auth, authInterceptor } from './auth';

const session = (token: string) => ({ user: { _id: '1', firstName: 'Ada', role: 'user' }, token, refreshToken: `refresh-${token}` });
const expired = { status: 401, statusText: 'Unauthorized' };

/** Node 25 defines its own localStorage, which hides the browser-like one and does nothing without a file. */
const memoryStorage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key)
  };
};

describe('session handling', () => {
  let http: HttpTestingController;
  let api: Api;
  let auth: Auth;
  const router = { navigate: vi.fn(), createUrlTree: vi.fn(), url: '/tickets' };

  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
    localStorage.setItem('event-manager.session', JSON.stringify(session('old')));
    router.navigate.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(Api);
    auth = TestBed.inject(Auth);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('renews once for several expired requests, then repeats them all', () => {
    const answers: unknown[] = [];
    api.get('/tickets').subscribe((data) => answers.push(data));
    api.get('/users/stats').subscribe((data) => answers.push(data));

    http.expectOne('/api/tickets').flush(null, expired);
    http.expectOne('/api/users/stats').flush(null, expired);
    http.expectOne('/api/auth/refresh-token').flush({ success: true, data: session('new') });

    for (const url of ['/api/tickets', '/api/users/stats']) {
      const repeated = http.expectOne(url);
      expect(repeated.request.headers.get('Authorization')).toBe('Bearer new');
      repeated.flush({ success: true, data: url });
    }
    expect(answers).toEqual(['/api/tickets', '/api/users/stats']);
    expect(auth.token()).toBe('new');
  });

  it('signs out and asks to sign in again when the session cannot be renewed', () => {
    const failed = vi.fn();
    api.get('/tickets').subscribe({ error: failed });
    http.expectOne('/api/tickets').flush(null, expired);
    http.expectOne('/api/auth/refresh-token').flush({ message: 'Token expired' }, expired);

    expect(failed).toHaveBeenCalledOnce();
    expect(auth.isSignedIn()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login'], { queryParams: { returnUrl: '/tickets' } });
  });

  it('reports a wrong password without touching the session', () => {
    const failed = vi.fn();
    auth.signIn({ email: 'a@b.co', password: 'nope' }).subscribe({ error: failed });
    http.expectOne('/api/auth/login').flush({ message: 'Incorrect email or password' }, expired);

    expect(failed.mock.calls[0][0].message).toBe('Incorrect email or password');
    expect(auth.isSignedIn()).toBe(true);
  });

  it('ignores a damaged saved session', () => {
    localStorage.setItem('event-manager.session', '{"token":"undefined"');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    expect(TestBed.inject(Auth).isSignedIn()).toBe(false);
    http = TestBed.inject(HttpTestingController);
  });
});

describe('the address to return to after signing in', () => {
  it('always stays inside the app', () => {
    expect(localPath('/events/1#tickets')).toBe('/events/1#tickets');
    for (const outside of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', undefined, '/auth/login']) {
      expect(localPath(outside)).toBe('/dashboard');
    }
  });
});
