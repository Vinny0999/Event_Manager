import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { Subject, takeUntil } from 'rxjs';
import { EventService, Event } from '../../../services/event.service';
import { AuthService, User } from '../../../services/auth.service';

@Component({
  selector: 'app-event-details',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatTabsModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="event-details-container" *ngIf="!isLoading && event">
      <div class="event-hero">
        <div class="event-images">
          <img [src]="getPrimaryImage()" [alt]="event.title" class="primary-image" />
          <div class="image-gallery" *ngIf="event.images && event.images.length > 1">
            <img 
              *ngFor="let image of event.images.slice(1, 4)" 
              [src]="image.url" 
              [alt]="event.title"
              class="gallery-image"
              (click)="openImageGallery(image.url)"
            />
          </div>
        </div>
        
        <div class="event-info">
          <div class="event-category">
            <mat-chip [style.background-color]="event.category.color">
              {{event.category.name}}
            </mat-chip>
          </div>
          
          <h1 class="event-title">{{event.title}}</h1>
          <p class="event-description">{{event.shortDescription}}</p>
          
          <div class="event-meta">
            <div class="meta-item">
              <mat-icon>event</mat-icon>
              <div>
                <strong>{{formatDate(event.dateTime.start)}}</strong>
                <span *ngIf="event.dateTime.end"> - {{formatTime(event.dateTime.end)}}</span>
              </div>
            </div>
            
            <div class="meta-item">
              <mat-icon>location_on</mat-icon>
              <div>
                <strong>{{event.venue.name}}</strong>
                <span>{{event.venue.address.street}}, {{event.venue.address.city}}, {{event.venue.address.state}}</span>
              </div>
            </div>
            
            <div class="meta-item">
              <mat-icon>person</mat-icon>
              <div>
                <strong>Organized by</strong>
                <span>{{event.organizer.firstName}} {{event.organizer.lastName}}</span>
              </div>
            </div>
          </div>
          
          <div class="event-stats">
            <div class="stat">
              <mat-icon>visibility</mat-icon>
              <span>{{event.analytics.views}} views</span>
            </div>
            <div class="stat">
              <mat-icon>people</mat-icon>
              <span>{{event.analytics.registrations}} registered</span>
            </div>
            <div class="stat">
              <mat-icon>favorite</mat-icon>
              <span>{{event.analytics.favorites}} favorites</span>
            </div>
          </div>
        </div>
      </div>
      
      <div class="event-content">
        <div class="main-content">
          <mat-tab-group>
            <mat-tab label="About">
              <div class="tab-content">
                <h3>About This Event</h3>
                <div [innerHTML]="event.description"></div>
                
                <div class="event-tags" *ngIf="event.tags && event.tags.length > 0">
                  <h4>Tags</h4>
                  <mat-chip-listbox>
                    <mat-chip *ngFor="let tag of event.tags">{{tag}}</mat-chip>
                  </mat-chip-listbox>
                </div>
              </div>
            </mat-tab>
            
            <mat-tab label="Venue">
              <div class="tab-content">
                <h3>{{event.venue.name}}</h3>
                <p *ngIf="event.venue.description">{{event.venue.description}}</p>
                
                <div class="venue-details">
                  <div class="venue-address">
                    <h4>Address</h4>
                    <p>
                      {{event.venue.address.street}}<br>
                      {{event.venue.address.city}}, {{event.venue.address.state}} {{event.venue.address.zipCode}}<br>
                      {{event.venue.address.country}}
                    </p>
                  </div>
                  
                  <div class="venue-capacity" *ngIf="event.venue.capacity">
                    <h4>Capacity</h4>
                    <p>{{event.venue.capacity}} people</p>
                  </div>
                  
                  <div class="venue-amenities" *ngIf="event.venue.amenities && event.venue.amenities.length > 0">
                    <h4>Amenities</h4>
                    <mat-chip-listbox>
                      <mat-chip *ngFor="let amenity of event.venue.amenities">{{amenity}}</mat-chip>
                    </mat-chip-listbox>
                  </div>
                </div>
                
                <!-- Map placeholder -->
                <div class="venue-map">
                  <h4>Location</h4>
                  <div class="map-placeholder">
                    <mat-icon>map</mat-icon>
                    <p>Interactive map coming soon</p>
                  </div>
                </div>
              </div>
            </mat-tab>
            
            <mat-tab label="Organizer">
              <div class="tab-content">
                <div class="organizer-info">
                  <div class="organizer-avatar">
                    <mat-icon>person</mat-icon>
                  </div>
                  <div class="organizer-details">
                    <h3>{{event.organizer.firstName}} {{event.organizer.lastName}}</h3>
                    <p *ngIf="event.organizer.email">{{event.organizer.email}}</p>
                    <p *ngIf="event.organizer.bio">{{event.organizer.bio}}</p>
                  </div>
                </div>
                
                <div class="organizer-actions">
                  <button mat-raised-button color="primary" (click)="contactOrganizer()">
                    <mat-icon>email</mat-icon>
                    Contact Organizer
                  </button>
                  <button mat-button (click)="viewOrganizerEvents()">
                    View Other Events
                  </button>
                </div>
              </div>
            </mat-tab>
          </mat-tab-group>
        </div>
        
        <div class="sidebar">
          <mat-card class="ticket-card">
            <mat-card-header>
              <mat-card-title>Get Your Tickets</mat-card-title>
            </mat-card-header>
            
            <mat-card-content>
              <div class="ticket-types" *ngIf="event.ticketTypes && event.ticketTypes.length > 0">
                <div 
                  *ngFor="let ticketType of event.ticketTypes" 
                  class="ticket-type"
                  [class.sold-out]="ticketType.quantity <= ticketType.sold"
                >
                  <div class="ticket-info">
                    <h4>{{ticketType.name}}</h4>
                    <p *ngIf="ticketType.description">{{ticketType.description}}</p>
                    <div class="ticket-price">
                      <span class="price">\${{ticketType.price}}</span>
                      <span class="availability">
                        {{ticketType.quantity - ticketType.sold}} / {{ticketType.quantity}} available
                      </span>
                    </div>
                  </div>
                  
                  <button 
                    mat-raised-button 
                    color="primary"
                    [disabled]="ticketType.quantity <= ticketType.sold || !currentUser"
                    (click)="purchaseTicket(ticketType)"
                  >
                    {{ticketType.quantity <= ticketType.sold ? 'Sold Out' : 'Buy Now'}}
                  </button>
                </div>
              </div>
              
              <div class="auth-prompt" *ngIf="!currentUser">
                <p>Please log in to purchase tickets</p>
                <button mat-raised-button color="primary" routerLink="/auth/login">
                  Log In
                </button>
              </div>
              
              <div class="event-actions" *ngIf="currentUser">
                <button 
                  mat-button 
                  [color]="isFavorited ? 'warn' : 'primary'"
                  (click)="toggleFavorite()"
                >
                  <mat-icon>{{isFavorited ? 'favorite' : 'favorite_border'}}</mat-icon>
                  {{isFavorited ? 'Remove from Favorites' : 'Add to Favorites'}}
                </button>
                
                <button mat-button (click)="shareEvent()">
                  <mat-icon>share</mat-icon>
                  Share Event
                </button>
              </div>
            </mat-card-content>
          </mat-card>
          
          <mat-card class="event-status" *ngIf="event.isSoldOut || isEventPast()">
            <mat-card-content>
              <div class="status-message" *ngIf="event.isSoldOut">
                <mat-icon color="warn">event_busy</mat-icon>
                <h3>Event Sold Out</h3>
                <p>This event has reached maximum capacity.</p>
              </div>
              
              <div class="status-message" *ngIf="isEventPast()">
                <mat-icon color="accent">event_available</mat-icon>
                <h3>Event Completed</h3>
                <p>This event has already taken place.</p>
              </div>
            </mat-card-content>
          </mat-card>
        </div>
      </div>
    </div>
    
    <div class="loading-container" *ngIf="isLoading">
      <mat-spinner></mat-spinner>
      <p>Loading event details...</p>
    </div>
    
    <div class="error-container" *ngIf="!isLoading && !event">
      <mat-icon>error</mat-icon>
      <h3>Event Not Found</h3>
      <p>The event you're looking for doesn't exist or has been removed.</p>
      <button mat-raised-button color="primary" routerLink="/events">
        Browse Events
      </button>
    </div>
  `,
  styles: [`
    .event-details-container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem;
    }
    
    .event-hero {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 2rem;
      margin-bottom: 2rem;
    }
    
    .event-images {
      position: relative;
    }
    
    .primary-image {
      width: 100%;
      height: 400px;
      object-fit: cover;
      border-radius: 8px;
      box-shadow: 0 4px 8px rgba(0,0,0,0.1);
    }
    
    .image-gallery {
      display: flex;
      gap: 0.5rem;
      margin-top: 0.5rem;
    }
    
    .gallery-image {
      width: 80px;
      height: 60px;
      object-fit: cover;
      border-radius: 4px;
      cursor: pointer;
      transition: transform 0.2s;
    }
    
    .gallery-image:hover {
      transform: scale(1.05);
    }
    
    .event-info {
      padding: 1rem;
    }
    
    .event-category {
      margin-bottom: 1rem;
    }
    
    .event-category mat-chip {
      color: white;
      font-weight: 500;
    }
    
    .event-title {
      font-size: 2.5rem;
      font-weight: 700;
      margin: 0 0 1rem 0;
      line-height: 1.2;
    }
    
    .event-description {
      font-size: 1.1rem;
      color: #666;
      margin-bottom: 2rem;
      line-height: 1.5;
    }
    
    .event-meta {
      margin-bottom: 2rem;
    }
    
    .meta-item {
      display: flex;
      align-items: flex-start;
      margin-bottom: 1rem;
    }
    
    .meta-item mat-icon {
      margin-right: 1rem;
      margin-top: 0.25rem;
      color: #666;
    }
    
    .meta-item div {
      display: flex;
      flex-direction: column;
    }
    
    .meta-item strong {
      font-weight: 600;
      margin-bottom: 0.25rem;
    }
    
    .meta-item span {
      color: #666;
      font-size: 0.9rem;
    }
    
    .event-stats {
      display: flex;
      gap: 2rem;
    }
    
    .stat {
      display: flex;
      align-items: center;
      color: #666;
      font-size: 0.9rem;
    }
    
    .stat mat-icon {
      margin-right: 0.5rem;
      font-size: 1.2rem;
    }
    
    .event-content {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 2rem;
    }
    
    .tab-content {
      padding: 2rem 0;
    }
    
    .tab-content h3 {
      margin-bottom: 1rem;
      color: #333;
    }
    
    .tab-content h4 {
      margin: 1.5rem 0 0.5rem 0;
      color: #555;
    }
    
    .event-tags {
      margin-top: 2rem;
    }
    
    .venue-details {
      margin: 2rem 0;
    }
    
    .venue-address,
    .venue-capacity,
    .venue-amenities {
      margin-bottom: 1.5rem;
    }
    
    .venue-map {
      margin-top: 2rem;
    }
    
    .map-placeholder {
      height: 200px;
      background: #f5f5f5;
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #666;
    }
    
    .map-placeholder mat-icon {
      font-size: 3rem;
      width: 3rem;
      height: 3rem;
      margin-bottom: 1rem;
    }
    
    .organizer-info {
      display: flex;
      align-items: flex-start;
      margin-bottom: 2rem;
    }
    
    .organizer-avatar {
      width: 80px;
      height: 80px;
      background: #e0e0e0;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-right: 1rem;
    }
    
    .organizer-avatar mat-icon {
      font-size: 2rem;
      width: 2rem;
      height: 2rem;
    }
    
    .organizer-details h3 {
      margin: 0 0 0.5rem 0;
    }
    
    .organizer-actions {
      display: flex;
      gap: 1rem;
    }
    
    .sidebar {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    
    .ticket-card {
      position: sticky;
      top: 2rem;
    }
    
    .ticket-types {
      margin-bottom: 1rem;
    }
    
    .ticket-type {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem;
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      margin-bottom: 1rem;
    }
    
    .ticket-type.sold-out {
      opacity: 0.6;
      background: #f5f5f5;
    }
    
    .ticket-info h4 {
      margin: 0 0 0.5rem 0;
    }
    
    .ticket-info p {
      margin: 0 0 0.5rem 0;
      color: #666;
      font-size: 0.9rem;
    }
    
    .ticket-price {
      display: flex;
      flex-direction: column;
    }
    
    .price {
      font-size: 1.25rem;
      font-weight: 600;
      color: #2196f3;
    }
    
    .availability {
      font-size: 0.8rem;
      color: #666;
    }
    
    .auth-prompt {
      text-align: center;
      padding: 2rem;
      background: #f5f5f5;
      border-radius: 8px;
      margin-bottom: 1rem;
    }
    
    .event-actions {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    
    .event-status {
      background: #fff3e0;
    }
    
    .status-message {
      text-align: center;
      padding: 1rem;
    }
    
    .status-message mat-icon {
      font-size: 3rem;
      width: 3rem;
      height: 3rem;
      margin-bottom: 1rem;
    }
    
    .status-message h3 {
      margin: 0 0 0.5rem 0;
    }
    
    .loading-container,
    .error-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 4rem;
      text-align: center;
    }
    
    .error-container mat-icon {
      font-size: 4rem;
      width: 4rem;
      height: 4rem;
      margin-bottom: 1rem;
      color: #f44336;
    }
    
    @media (max-width: 768px) {
      .event-details-container {
        padding: 1rem;
      }
      
      .event-hero,
      .event-content {
        grid-template-columns: 1fr;
      }
      
      .event-title {
        font-size: 2rem;
      }
      
      .event-stats {
        flex-direction: column;
        gap: 0.5rem;
      }
      
      .organizer-actions {
        flex-direction: column;
      }
    }
  `]
})
export class EventDetailsComponent implements OnInit, OnDestroy {
  event: Event | null = null;
  currentUser: User | null = null;
  isLoading = false;
  isFavorited = false;
  
  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private eventService: EventService,
    private authService: AuthService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
      });

    this.route.params
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        const eventId = params['id'];
        if (eventId) {
          this.loadEvent(eventId);
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadEvent(eventId: string): void {
    this.isLoading = true;
    
    this.eventService.getEvent(eventId).subscribe({
      next: (response) => {
        this.event = response.event;
        this.isLoading = false;
        // TODO: Check if event is favorited by current user
      },
      error: (error) => {
        this.isLoading = false;
        console.error('Error loading event:', error);
      }
    });
  }

  getPrimaryImage(): string {
    if (!this.event?.images) return '/assets/images/default-event.jpg';
    const primaryImage = this.event.images.find(img => img.isPrimary);
    return primaryImage?.url || this.event.images[0]?.url || '/assets/images/default-event.jpg';
  }

  formatDate(dateString: Date): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  formatTime(dateString: Date): string {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  isEventPast(): boolean {
    if (!this.event) return false;
    return new Date(this.event.dateTime.start) < new Date();
  }

  purchaseTicket(ticketType: any): void {
    if (!this.currentUser) {
      this.router.navigate(['/auth/login']);
      return;
    }

    // TODO: Open ticket purchase dialog
    this.snackBar.open('Ticket purchase functionality coming soon!', 'Close', {
      duration: 3000
    });
  }

  toggleFavorite(): void {
    if (!this.currentUser || !this.event) return;

    // TODO: Implement favorite toggle
    this.isFavorited = !this.isFavorited;
    const message = this.isFavorited ? 'Added to favorites' : 'Removed from favorites';
    this.snackBar.open(message, 'Close', { duration: 2000 });
  }

  shareEvent(): void {
    if (!this.event) return;

    if (navigator.share) {
      navigator.share({
        title: this.event.title,
        text: this.event.shortDescription,
        url: window.location.href
      });
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard.writeText(window.location.href);
      this.snackBar.open('Event link copied to clipboard!', 'Close', { duration: 2000 });
    }
  }

  contactOrganizer(): void {
    if (!this.event?.organizer.email) return;
    
    const subject = `Inquiry about ${this.event.title}`;
    const mailtoLink = `mailto:${this.event.organizer.email}?subject=${encodeURIComponent(subject)}`;
    window.open(mailtoLink);
  }

  viewOrganizerEvents(): void {
    if (!this.event?.organizer._id) return;
    this.router.navigate(['/events'], { 
      queryParams: { organizer: this.event.organizer._id } 
    });
  }

  openImageGallery(imageUrl: string): void {
    // TODO: Open image gallery dialog
    console.log('Opening image gallery for:', imageUrl);
  }
}