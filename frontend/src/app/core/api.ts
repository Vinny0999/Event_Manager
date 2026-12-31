import { HttpClient, HttpContext, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

/** A failed request, with a message that can be shown as it is. */
export class ApiFailure extends Error {
  constructor(message: string, readonly status: number, readonly fields: Record<string, string> = {}) {
    super(message);
  }
}

const toFailure = (error: unknown): ApiFailure => {
  if (error instanceof ApiFailure) return error;
  if (!(error instanceof HttpErrorResponse)) return new ApiFailure('Something went wrong. Please try again.', 0);
  if (error.status === 0) return new ApiFailure('You seem to be offline. Check your connection and try again.', 0);

  const errors: { field: string; message: string }[] = error.error?.errors ?? [];
  return new ApiFailure(
    error.error?.message ?? 'The server is unavailable. Please try again shortly.',
    error.status,
    Object.fromEntries(errors.map(({ field, message }) => [field, message]))
  );
};

type Query = object;

const toParams = (query: Query = {}): HttpParams =>
  Object.entries(query).reduce(
    (params, [key, value]) => (value === undefined || value === null || value === '' ? params : params.set(key, String(value))),
    new HttpParams()
  );

/** The one place that knows the API's address and how it wraps its answers. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  get<T>(path: string, query?: Query): Observable<T> {
    return this.unwrap(this.http.get<Envelope<T>>(`/api${path}`, { params: toParams(query) }));
  }

  post<T>(path: string, body: unknown = {}, context?: HttpContext): Observable<T> {
    return this.unwrap(this.http.post<Envelope<T>>(`/api${path}`, body, { context }));
  }

  put<T>(path: string, body: unknown = {}): Observable<T> {
    return this.unwrap(this.http.put<Envelope<T>>(`/api${path}`, body));
  }

  delete<T>(path: string): Observable<T> {
    return this.unwrap(this.http.delete<Envelope<T>>(`/api${path}`));
  }

  private unwrap<T>(response: Observable<Envelope<T>>): Observable<T> {
    return response.pipe(
      map(({ data }) => data),
      catchError((error) => throwError(() => toFailure(error)))
    );
  }
}
