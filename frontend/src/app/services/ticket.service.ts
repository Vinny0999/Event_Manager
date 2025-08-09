import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { Event } from './event.service';

export interface AttendeeInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}

export interface Ticket {
  _id: string;
  ticketNumber: string;
  event: Event;
  user: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  ticketType: {
    name: string;
    description: string;
    price: number;
  };
  quantity: number;
  totalAmount: number;
  status: 'active' | 'cancelled' | 'refunded' | 'used';
  paymentDetails: {
    paymentIntentId: string;
    paymentMethod: string;
    paidAt: Date;
  };
  qrCode: string;
  attendeeInfo: AttendeeInfo[];
  checkIn: {
    isCheckedIn: boolean;
    checkedInAt?: Date;
    checkedInBy?: string;
  };
  refund?: {
    amount: number;
    reason: string;
    refundedAt: Date;
    refundedBy: string;
  };
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
  // Virtual properties
  attendeeFullName?: string;
  isValid?: boolean;
  canBeRefunded?: boolean;
}

export interface TicketsResponse {
  success: boolean;
  tickets: Ticket[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface TicketResponse {
  success: boolean;
  ticket: Ticket;
}

export interface PurchaseTicketRequest {
  eventId: string;
  ticketTypeId: string;
  quantity: number;
  attendeeInfo: AttendeeInfo[];
  paymentMethodId: string;
}

export interface PurchaseTicketResponse {
  success: boolean;
  message: string;
  ticket: Ticket;
  paymentIntent: {
    id: string;
    clientSecret: string;
    status: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class TicketService {
  private apiUrl = 'http://localhost:3000/api/tickets';

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  getMyTickets(
    page: number = 1,
    limit: number = 10,
    status?: string
  ): Observable<TicketsResponse> {
    const headers = this.authService.getAuthHeaders();
    let params = new HttpParams()
      .set('page', page.toString())
      .set('limit', limit.toString());

    if (status) {
      params = params.set('status', status);
    }

    return this.http.get<TicketsResponse>(this.apiUrl, { params, headers })
      .pipe(catchError(this.handleError));
  }

  getTicket(id: string): Observable<TicketResponse> {
    const headers = this.authService.getAuthHeaders();
    
    return this.http.get<TicketResponse>(`${this.apiUrl}/${id}`, { headers })
      .pipe(catchError(this.handleError));
  }

  purchaseTicket(purchaseData: PurchaseTicketRequest): Observable<PurchaseTicketResponse> {
    const headers = this.authService.getAuthHeaders();
    
    return this.http.post<PurchaseTicketResponse>(`${this.apiUrl}/purchase`, purchaseData, { headers })
      .pipe(catchError(this.handleError));
  }

  cancelTicket(id: string, reason?: string): Observable<any> {
    const headers = this.authService.getAuthHeaders();
    const body = reason ? { reason } : {};
    
    return this.http.post(`${this.apiUrl}/${id}/cancel`, body, { headers })
      .pipe(catchError(this.handleError));
  }

  checkInTicket(id: string): Observable<any> {
    const headers = this.authService.getAuthHeaders();
    
    return this.http.post(`${this.apiUrl}/${id}/checkin`, {}, { headers })
      .pipe(catchError(this.handleError));
  }

  verifyTicketByQR(qrCode: string): Observable<TicketResponse> {
    const headers = this.authService.getAuthHeaders();
    
    return this.http.get<TicketResponse>(`${this.apiUrl}/qr/${qrCode}`, { headers })
      .pipe(catchError(this.handleError));
  }

  getTicketsByEvent(
    eventId: string,
    page: number = 1,
    limit: number = 50,
    status?: string
  ): Observable<TicketsResponse> {
    const headers = this.authService.getAuthHeaders();
    let params = new HttpParams()
      .set('page', page.toString())
      .set('limit', limit.toString())
      .set('eventId', eventId);

    if (status) {
      params = params.set('status', status);
    }

    return this.http.get<TicketsResponse>(this.apiUrl, { params, headers })
      .pipe(catchError(this.handleError));
  }

  downloadTicketPDF(id: string): Observable<Blob> {
    const headers = this.authService.getAuthHeaders();
    
    return this.http.get(`${this.apiUrl}/${id}/download`, {
      headers,
      responseType: 'blob'
    }).pipe(catchError(this.handleError));
  }

  sendTicketEmail(id: string): Observable<any> {
    const headers = this.authService.getAuthHeaders();
    
    return this.http.post(`${this.apiUrl}/${id}/send-email`, {}, { headers })
      .pipe(catchError(this.handleError));
  }

  getTicketStatistics(eventId?: string): Observable<any> {
    const headers = this.authService.getAuthHeaders();
    let params = new HttpParams();
    
    if (eventId) {
      params = params.set('eventId', eventId);
    }

    return this.http.get(`${this.apiUrl}/statistics`, { params, headers })
      .pipe(catchError(this.handleError));
  }

  private handleError(error: any): Observable<never> {
    let errorMessage = 'An error occurred';
    
    if (error.error?.message) {
      errorMessage = error.error.message;
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    console.error('Ticket Service Error:', error);
    return throwError(() => new Error(errorMessage));
  }
}