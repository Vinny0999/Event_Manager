import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from './auth.service';

export interface TicketType {
  _id?: string;
  name: string;
  description: string;
  price: number;
  quantity: number;
  sold: number;
  maxPerUser: number;
  isActive: boolean;
  salesStart?: Date;
  salesEnd?: Date;
}

export interface Venue {
  name: string;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  capacity: number;
  amenities?: string[];
  description?: string;
  website?: string;
  phone?: string;
}

export interface Event {
  _id: string;
  title: string;
  description: string;
  shortDescription: string;
  organizer: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    bio?: string;
    company?: string;
    website?: string;
    phone?: string;
    avatar?: string;
  };
  category: {
    _id: string;
    name: string;
    slug: string;
    color: string;
    icon: string;
  };
  images: Array<{
    url: string;
    alt: string;
    isPrimary: boolean;
  }>;
  venue: Venue;
  dateTime: {
    start: Date;
    end: Date;
    timezone: string;
  };
  ticketTypes: TicketType[];
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  visibility: 'public' | 'private' | 'unlisted';
  tags: string[];
  features: {
    isOnline: boolean;
    allowRefunds: boolean;
    refundPolicy?: string;
    ageRestriction?: {
      minAge: number;
      requiresGuardian: boolean;
    };
    parking?: {
      available: boolean;
      cost?: number;
      instructions?: string;
    };
  };
  analytics: {
    views: number;
    shares: number;
    favorites: number;
    registrations: number;
    revenue?: number;
  };
  settings: {
    enableWaitlist: boolean;
    maxAttendeesPerTicket: number;
    requireApproval: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
  // Virtual properties
  totalTickets?: number;
  soldTickets?: number;
  remainingTickets?: number;
  isSoldOut?: boolean;
  minPrice?: number;
  maxPrice?: number;
  isUpcoming?: boolean;
  isOngoing?: boolean;
  isPast?: boolean;
}

export interface EventsResponse {
  success: boolean;
  events: Event[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface EventResponse {
  success: boolean;
  event: Event;
}

export interface EventFilters {
  category?: string;
  city?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  tags?: string[];
  search?: string;
  status?: string;
  visibility?: string;
  organizer?: string;
}

@Injectable({
  providedIn: 'root'
})
export class EventService {
  private apiUrl = 'http://localhost:3000/api/events';

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  getEvents(
    page: number = 1,
    limit: number = 12,
    filters: EventFilters = {},
    sortBy: string = 'dateTime.start',
    sortOrder: 'asc' | 'desc' = 'asc'
  ): Observable<EventsResponse> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('limit', limit.toString())
      .set('sortBy', sortBy)
      .set('sortOrder', sortOrder);

    // Add filters
    Object.keys(filters).forEach(key => {
      const value = filters[key as keyof EventFilters];
      if (value !== undefined && value !== null && value !== '') {
        if (Array.isArray(value)) {
          value.forEach(v => params = params.append(key, v));
        } else {
          params = params.set(key, value.toString());
        }
      }
    });

    return this.http.get<EventsResponse>(this.apiUrl, { params })
      .pipe(catchError(this.handleError));
  }

  getEvent(id: string): Observable<EventResponse> {
    return this.http.get<EventResponse>(`${this.apiUrl}/${id}`)
      .pipe(catchError(this.handleError));
  }

  createEvent(eventData: FormData): Observable<EventResponse> {
    const headers = this.authService.getAuthHeaders();
    // Remove Content-Type header to let browser set it with boundary for FormData
    headers.delete('Content-Type');
    
    return this.http.post<EventResponse>(this.apiUrl, eventData, { headers })
      .pipe(catchError(this.handleError));
  }

  updateEvent(id: string, eventData: FormData): Observable<EventResponse> {
    const headers = this.authService.getAuthHeaders();
    headers.delete('Content-Type');
    
    return this.http.put<EventResponse>(`${this.apiUrl}/${id}`, eventData, { headers })
      .pipe(catchError(this.handleError));
  }

  deleteEvent(id: string): Observable<any> {
    const headers = this.authService.getAuthHeaders();
    
    return this.http.delete(`${this.apiUrl}/${id}`, { headers })
      .pipe(catchError(this.handleError));
  }

  getEventsByOrganizer(
    organizerId: string,
    page: number = 1,
    limit: number = 12
  ): Observable<EventsResponse> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('limit', limit.toString());

    return this.http.get<EventsResponse>(`${this.apiUrl}/organizer/${organizerId}`, { params })
      .pipe(catchError(this.handleError));
  }

  getMyEvents(
    page: number = 1,
    limit: number = 12,
    status?: string
  ): Observable<EventsResponse> {
    const headers = this.authService.getAuthHeaders();
    let params = new HttpParams()
      .set('page', page.toString())
      .set('limit', limit.toString());

    if (status) {
      params = params.set('status', status);
    }

    const currentUser = this.authService.currentUserValue;
    if (!currentUser) {
      return throwError(() => new Error('User not authenticated'));
    }

    return this.getEventsByOrganizer(currentUser._id, page, limit);
  }

  searchEvents(query: string, filters: EventFilters = {}): Observable<EventsResponse> {
    return this.getEvents(1, 20, { ...filters, search: query });
  }

  getFeaturedEvents(limit: number = 6): Observable<EventsResponse> {
    return this.getEvents(1, limit, {}, 'analytics.views', 'desc');
  }

  getUpcomingEvents(limit: number = 12): Observable<EventsResponse> {
    const now = new Date().toISOString();
    return this.getEvents(1, limit, { startDate: now }, 'dateTime.start', 'asc');
  }

  private handleError(error: any): Observable<never> {
    let errorMessage = 'An error occurred';
    
    if (error.error?.message) {
      errorMessage = error.error.message;
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    console.error('Event Service Error:', error);
    return throwError(() => new Error(errorMessage));
  }
}