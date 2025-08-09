import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { MatChipsModule } from '@angular/material/chips';
import { Subject, takeUntil, forkJoin } from 'rxjs';
import { AuthService, User } from '../../services/auth.service';
import { EventService, Event } from '../../services/event.service';
import { TicketService, Ticket } from '../../services/ticket.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTabsModule,
    MatChipsModule
  ],
  template: `
    <div class="dashboard-container">
      <div class="dashboard-header">
        <h1>Welcome back, {{currentUser?.firstName}}!</h1>
        <p>Here's what's happening with your events and tickets</p>
      </div>
      
      <div class="dashboard-stats" *ngIf="!isLoading">
        <mat-card class="stat-card">
          <mat-card-content>
            <div class="stat-content">
              <mat-icon color="primary">event</mat-icon>
              <div class="stat-info">
                <h3>{{upcomingEvents.length}}</h3>
                <p>Upcoming Events</p>
              </div>
            </div>
          </mat-card-content>
        </mat-card>
        
        <mat-card class="stat-card">
          <mat-card-content>
            <div class="stat-content">
              <mat-icon color="accent">confirmation_number</mat-icon>
              <div class="stat-info">
                <h3>{{myTickets.length}}</h3>
                <p>My Tickets</p>
              </div>
            </div>
          </mat-card-content>
        </mat-card>
        
        <mat-card class="stat-card" *ngIf="currentUser?.role === 'organizer' || currentUser?.role === 'admin'">
          <mat-card-content>
            <div class="stat-content">
              <mat-icon color="warn">event_available</mat-icon>
              <div class="stat-info">
                <h3>{{myEvents.length}}</h3>
                <p>My Events</p>
              </div>
            </div>
          </mat-card-content>
        </mat-card>
        
        <mat-card class="stat-card">
          <mat-card-content>
            <div class="stat-content">
              <mat-icon color="primary">favorite</mat-icon>
              <div class="stat-info">
                <h3>0</h3>
                <p>Favorites</p>
              </div>
            </div>
          </mat-card-content>
        </mat-card>
      </div>
      
      <div class="dashboard-content" *ngIf="!isLoading">
        <mat-tab-group>
          <mat-tab label="Upcoming Events">
            <div class="tab-content">
              <div class="section-header">
                <h2>Your Upcoming Events</h2>
                <button mat-raised-button color="primary" routerLink="/events">
                  Browse More Events
                </button>
              </div>
              
              <div class="events-grid" *ngIf="upcomingEvents.length > 0">
                <mat-card *ngFor="let event of upcomingEvents" class="event-card" [routerLink]="['/events', event._id]">
                  <div class="event-image">
                    <img [src]="getPrimaryImage(event)" [alt]="event.title" />
                    <div class="event-category">
                      <mat-chip [style.background-color]="event.category.color">
                        {{event.category.name}}
                      </mat-chip>
                    </div>
                  </div>
                  
                  <mat-card-content>
                    <h3 class="event-title">{{event.title}}</h3>
                    <p class="event-description">{{event.shortDescription}}</p>
                    
                    <div class="event-details">
                      <div class="event-date">
                        <mat-icon>event</mat-icon>
                        <span>{{formatDate(event.dateTime.start)}}</span>
                      </div>
                      
                      <div class="event-location">
                        <mat-icon>location_on</mat-icon>
                        <span>{{event.venue.address.city}}, {{event.venue.address.state}}</span>
                      </div>
                    </div>
                  </mat-card-content>
                </mat-card>
              </div>
              
              <div class="empty-state" *ngIf="upcomingEvents.length === 0">
                <mat-icon>event_busy</mat-icon>
                <h3>No upcoming events</h3>
                <p>Discover amazing events happening near you!</p>
                <button mat-raised-button color="primary" routerLink="/events">
                  Browse Events
                </button>
              </div>
            </div>
          </mat-tab>
          
          <mat-tab label="My Tickets">
            <div class="tab-content">
              <div class="section-header">
                <h2>Your Tickets</h2>
                <button mat-raised-button color="primary" routerLink="/tickets">
                  View All Tickets
                </button>
              </div>
              
              <div class="tickets-list" *ngIf="myTickets.length > 0">
                <mat-card *ngFor="let ticket of myTickets" class="ticket-card">
                  <mat-card-content>
                    <div class="ticket-content">
                      <div class="ticket-info">
                        <h3>{{ticket.event.title}}</h3>
                        <p class="ticket-type">{{ticket.ticketType.name}}</p>
                        <div class="ticket-details">
                          <div class="ticket-date">
                            <mat-icon>event</mat-icon>
                            <span>{{formatDate(ticket.event.dateTime.start)}}</span>
                          </div>
                          <div class="ticket-location">
                            <mat-icon>location_on</mat-icon>
                            <span>{{ticket.event.venue.name}}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div class="ticket-actions">
                        <div class="ticket-status" [ngClass]="getTicketStatusClass(ticket)">
                          <mat-icon>{{getTicketStatusIcon(ticket)}}</mat-icon>
                          <span>{{getTicketStatusText(ticket)}}</span>
                        </div>
                        
                        <div class="ticket-buttons">
                          <button mat-button color="primary" [routerLink]="['/tickets', ticket._id]">
                            View Details
                          </button>
                          <button mat-button (click)="downloadTicket(ticket)">
                            <mat-icon>download</mat-icon>
                            Download
                          </button>
                        </div>
                      </div>
                    </div>
                  </mat-card-content>
                </mat-card>
              </div>
              
              <div class="empty-state" *ngIf="myTickets.length === 0">
                <mat-icon>confirmation_number</mat-icon>
                <h3>No tickets yet</h3>
                <p>Purchase tickets for events you're interested in!</p>
                <button mat-raised-button color="primary" routerLink="/events">
                  Browse Events
                </button>
              </div>
            </div>
          </mat-tab>
          
          <mat-tab label="My Events" *ngIf="currentUser?.role === 'organizer' || currentUser?.role === 'admin'">
            <div class="tab-content">
              <div class="section-header">
                <h2>Events You're Organizing</h2>
                <button mat-raised-button color="primary" routerLink="/organizer/events/create">
                  Create New Event
                </button>
              </div>
              
              <div class="events-grid" *ngIf="myEvents.length > 0">
                <mat-card *ngFor="let event of myEvents" class="event-card organizer-event">
                  <div class="event-image">
                    <img [src]="getPrimaryImage(event)" [alt]="event.title" />
                    <div class="event-status" [ngClass]="getEventStatusClass(event)">
                      {{getEventStatusText(event)}}
                    </div>
                  </div>
                  
                  <mat-card-content>
                    <h3 class="event-title">{{event.title}}</h3>
                    <p class="event-description">{{event.shortDescription}}</p>
                    
                    <div class="event-stats">
                      <div class="stat">
                        <mat-icon>visibility</mat-icon>
                        <span>{{event.analytics.views}} views</span>
                      </div>
                      <div class="stat">
                        <mat-icon>people</mat-icon>
                        <span>{{event.analytics.registrations}} registered</span>
                      </div>
                    </div>
                    
                    <div class="event-actions">
                      <button mat-button color="primary" [routerLink]="['/events', event._id]">
                        View Event
                      </button>
                      <button mat-button [routerLink]="['/organizer/events', event._id, 'edit']">
                        Edit
                      </button>
                      <button mat-button [routerLink]="['/organizer/events', event._id, 'analytics']">
                        Analytics
                      </button>
                    </div>
                  </mat-card-content>
                </mat-card>
              </div>
              
              <div class="empty-state" *ngIf="myEvents.length === 0">
                <mat-icon>event_note</mat-icon>
                <h3>No events created yet</h3>
                <p>Start organizing your first event!</p>
                <button mat-raised-button color="primary" routerLink="/organizer/events/create">
                  Create Event
                </button>
              </div>
            </div>
          </mat-tab>
        </mat-tab-group>
      </div>
      
      <div class="loading-container" *ngIf="isLoading">
        <mat-spinner></mat-spinner>
        <p>Loading your dashboard...</p>
      </div>
    </div>
  `,
  styles: [`
    .dashboard-container {
      padding: 2rem;
      max-width: 1200px;
      margin: 0 auto;
    }
    
    .dashboard-header {
      text-align: center;
      margin-bottom: 2rem;
    }
    
    .dashboard-header h1 {
      font-size: 2.5rem;
      margin-bottom: 0.5rem;
      color: #333;
    }
    
    .dashboard-header p {
      font-size: 1.1rem;
      color: #666;
    }
    
    .dashboard-stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 1rem;
      margin-bottom: 2rem;
    }
    
    .stat-card {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
    }
    
    .stat-card:nth-child(2) {
      background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
    }
    
    .stat-card:nth-child(3) {
      background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
    }
    
    .stat-card:nth-child(4) {
      background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
    }
    
    .stat-content {
      display: flex;
      align-items: center;
    }
    
    .stat-content mat-icon {
      font-size: 2.5rem;
      width: 2.5rem;
      height: 2.5rem;
      margin-right: 1rem;
      color: white;
    }
    
    .stat-info h3 {
      font-size: 2rem;
      margin: 0;
      font-weight: 700;
    }
    
    .stat-info p {
      margin: 0;
      opacity: 0.9;
    }
    
    .tab-content {
      padding: 2rem 0;
    }
    
    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 2rem;
    }
    
    .section-header h2 {
      margin: 0;
      color: #333;
    }
    
    .events-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
      gap: 1.5rem;
    }
    
    .event-card {
      cursor: pointer;
      transition: transform 0.2s, box-shadow 0.2s;
      overflow: hidden;
    }
    
    .event-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 8px 16px rgba(0,0,0,0.15);
    }
    
    .event-image {
      position: relative;
      height: 200px;
      overflow: hidden;
    }
    
    .event-image img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    
    .event-category {
      position: absolute;
      top: 1rem;
      right: 1rem;
    }
    
    .event-category mat-chip {
      color: white;
      font-weight: 500;
    }
    
    .event-status {
      position: absolute;
      top: 1rem;
      left: 1rem;
      padding: 0.25rem 0.75rem;
      border-radius: 1rem;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
    }
    
    .event-status.published {
      background: #4caf50;
      color: white;
    }
    
    .event-status.draft {
      background: #ff9800;
      color: white;
    }
    
    .event-status.cancelled {
      background: #f44336;
      color: white;
    }
    
    .event-title {
      font-size: 1.25rem;
      font-weight: 600;
      margin: 0 0 0.5rem 0;
      line-height: 1.3;
    }
    
    .event-description {
      color: #666;
      margin: 0 0 1rem 0;
      line-height: 1.4;
    }
    
    .event-details {
      margin-bottom: 1rem;
    }
    
    .event-details > div {
      display: flex;
      align-items: center;
      margin-bottom: 0.5rem;
      font-size: 0.875rem;
      color: #666;
    }
    
    .event-details mat-icon {
      font-size: 1rem;
      width: 1rem;
      height: 1rem;
      margin-right: 0.5rem;
    }
    
    .event-stats {
      display: flex;
      gap: 1rem;
      margin-bottom: 1rem;
      font-size: 0.875rem;
      color: #666;
    }
    
    .stat {
      display: flex;
      align-items: center;
    }
    
    .stat mat-icon {
      font-size: 1rem;
      width: 1rem;
      height: 1rem;
      margin-right: 0.25rem;
    }
    
    .event-actions {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    
    .tickets-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    
    .ticket-card {
      border-left: 4px solid #2196f3;
    }
    
    .ticket-content {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    
    .ticket-info h3 {
      margin: 0 0 0.5rem 0;
      font-size: 1.1rem;
    }
    
    .ticket-type {
      color: #666;
      margin: 0 0 0.5rem 0;
      font-weight: 500;
    }
    
    .ticket-details > div {
      display: flex;
      align-items: center;
      margin-bottom: 0.25rem;
      font-size: 0.875rem;
      color: #666;
    }
    
    .ticket-details mat-icon {
      font-size: 1rem;
      width: 1rem;
      height: 1rem;
      margin-right: 0.5rem;
    }
    
    .ticket-actions {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 1rem;
    }
    
    .ticket-status {
      display: flex;
      align-items: center;
      padding: 0.25rem 0.75rem;
      border-radius: 1rem;
      font-size: 0.75rem;
      font-weight: 600;
    }
    
    .ticket-status.valid {
      background: #e8f5e8;
      color: #2e7d32;
    }
    
    .ticket-status.used {
      background: #fff3e0;
      color: #f57c00;
    }
    
    .ticket-status.cancelled {
      background: #ffebee;
      color: #c62828;
    }
    
    .ticket-status mat-icon {
      font-size: 1rem;
      width: 1rem;
      height: 1rem;
      margin-right: 0.25rem;
    }
    
    .ticket-buttons {
      display: flex;
      gap: 0.5rem;
    }
    
    .empty-state {
      text-align: center;
      padding: 4rem;
      color: #666;
    }
    
    .empty-state mat-icon {
      font-size: 4rem;
      width: 4rem;
      height: 4rem;
      margin-bottom: 1rem;
    }
    
    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 4rem;
    }
    
    .loading-container p {
      margin-top: 1rem;
      color: #666;
    }
    
    @media (max-width: 768px) {
      .dashboard-container {
        padding: 1rem;
      }
      
      .dashboard-stats {
        grid-template-columns: 1fr;
      }
      
      .events-grid {
        grid-template-columns: 1fr;
      }
      
      .section-header {
        flex-direction: column;
        gap: 1rem;
        align-items: stretch;
      }
      
      .ticket-content {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
      }
      
      .ticket-actions {
        align-items: stretch;
      }
    }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  upcomingEvents: Event[] = [];
  myTickets: Ticket[] = [];
  myEvents: Event[] = [];
  isLoading = false;
  
  private destroy$ = new Subject<void>();

  constructor(
    private authService: AuthService,
    private eventService: EventService,
    private ticketService: TicketService
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
        if (user) {
          this.loadDashboardData();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadDashboardData(): void {
    this.isLoading = true;
    
    const requests = [
      this.eventService.getUpcomingEvents(6),
      this.ticketService.getMyTickets(1, 10)
    ];
    
    if (this.currentUser?.role === 'organizer' || this.currentUser?.role === 'admin') {
      requests.push(this.eventService.getMyEvents());
    }
    
    forkJoin(requests).subscribe({
      next: (responses: any[]) => {
        this.upcomingEvents = responses[0].events || [];
        this.myTickets = responses[1].tickets || [];
        
        if (responses[2]) {
          this.myEvents = responses[2].events || [];
        }
        
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading dashboard data:', error);
        this.isLoading = false;
      }
    });
  }

  getPrimaryImage(event: Event): string {
    const primaryImage = event.images?.find(img => img.isPrimary);
    return primaryImage?.url || '/assets/images/default-event.jpg';
  }

  formatDate(dateString: Date): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getEventStatusClass(event: Event): string {
    if (event.status === 'cancelled') return 'cancelled';
    if (event.status === 'draft') return 'draft';
    return 'published';
  }

  getEventStatusText(event: Event): string {
    switch (event.status) {
      case 'cancelled': return 'Cancelled';
      case 'draft': return 'Draft';
      default: return 'Published';
    }
  }

  getTicketStatusClass(ticket: Ticket): string {
    if (ticket.status === 'cancelled') return 'cancelled';
    if (ticket.status === 'used') return 'used';
    return 'valid';
  }

  getTicketStatusIcon(ticket: Ticket): string {
    if (ticket.status === 'cancelled') return 'cancel';
    if (ticket.status === 'used') return 'check_circle';
    return 'confirmation_number';
  }

  getTicketStatusText(ticket: Ticket): string {
    if (ticket.status === 'cancelled') return 'Cancelled';
    if (ticket.status === 'used') return 'Used';
    return 'Valid';
  }

  downloadTicket(ticket: Ticket): void {
    this.ticketService.downloadTicketPDF(ticket._id).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `ticket-${ticket._id}.pdf`;
        link.click();
        window.URL.revokeObjectURL(url);
      },
      error: (error) => {
        console.error('Error downloading ticket:', error);
      }
    });
  }
}