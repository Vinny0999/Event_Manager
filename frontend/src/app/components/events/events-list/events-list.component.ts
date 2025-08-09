import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatChipsModule } from '@angular/material/chips';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';
import { EventService, Event, EventFilters } from '../../../services/event.service';
import { CategoryService, Category } from '../../../services/category.service';

@Component({
  selector: 'app-events-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatChipsModule,
    MatPaginatorModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="events-container">
      <div class="events-header">
        <h1>Discover Events</h1>
        <p>Find amazing events happening near you</p>
      </div>
      
      <div class="filters-section">
        <div class="search-bar">
          <mat-form-field appearance="outline" class="search-field">
            <mat-label>Search events...</mat-label>
            <input matInput [formControl]="searchControl" placeholder="Search by title, description, or location">
            <mat-icon matSuffix>search</mat-icon>
          </mat-form-field>
        </div>
        
        <div class="filter-controls">
          <mat-form-field appearance="outline">
            <mat-label>Category</mat-label>
            <mat-select [formControl]="categoryControl">
              <mat-option value="">All Categories</mat-option>
              <mat-option *ngFor="let category of categories" [value]="category._id">
                {{category.name}}
              </mat-option>
            </mat-select>
          </mat-form-field>
          
          <mat-form-field appearance="outline">
            <mat-label>City</mat-label>
            <input matInput [formControl]="cityControl" placeholder="Enter city">
          </mat-form-field>
          
          <mat-form-field appearance="outline">
            <mat-label>Sort By</mat-label>
            <mat-select [formControl]="sortControl">
              <mat-option value="dateTime.start:asc">Date (Earliest First)</mat-option>
              <mat-option value="dateTime.start:desc">Date (Latest First)</mat-option>
              <mat-option value="title:asc">Title (A-Z)</mat-option>
              <mat-option value="title:desc">Title (Z-A)</mat-option>
              <mat-option value="analytics.views:desc">Most Popular</mat-option>
            </mat-select>
          </mat-form-field>
        </div>
      </div>
      
      <div class="events-content">
        <div *ngIf="isLoading" class="loading-container">
          <mat-spinner></mat-spinner>
          <p>Loading events...</p>
        </div>
        
        <div *ngIf="!isLoading && events.length === 0" class="no-events">
          <mat-icon>event_busy</mat-icon>
          <h3>No events found</h3>
          <p>Try adjusting your search criteria or check back later for new events.</p>
        </div>
        
        <div *ngIf="!isLoading && events.length > 0" class="events-grid">
          <mat-card *ngFor="let event of events" class="event-card" [routerLink]="['/events', event._id]">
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
                
                <div class="event-price" *ngIf="event.minPrice !== undefined">
                  <mat-icon>attach_money</mat-icon>
                  <span *ngIf="event.minPrice === event.maxPrice">
                    \${{event.minPrice}}
                  </span>
                  <span *ngIf="event.minPrice !== event.maxPrice">
                    \${{event.minPrice}} - \${{event.maxPrice}}
                  </span>
                </div>
              </div>
              
              <div class="event-stats">
                <span class="views">
                  <mat-icon>visibility</mat-icon>
                  {{event.analytics.views}} views
                </span>
                
                <span class="availability" [class.sold-out]="event.isSoldOut">
                  <mat-icon>{{event.isSoldOut ? 'event_busy' : 'event_available'}}</mat-icon>
                  {{event.isSoldOut ? 'Sold Out' : event.remainingTickets + ' tickets left'}}
                </span>
              </div>
            </mat-card-content>
          </mat-card>
        </div>
        
        <mat-paginator
          *ngIf="!isLoading && events.length > 0"
          [length]="totalEvents"
          [pageSize]="pageSize"
          [pageIndex]="currentPage"
          [pageSizeOptions]="[12, 24, 48]"
          (page)="onPageChange($event)"
          showFirstLastButtons>
        </mat-paginator>
      </div>
    </div>
  `,
  styles: [`
    .events-container {
      padding: 2rem;
      max-width: 1200px;
      margin: 0 auto;
    }
    
    .events-header {
      text-align: center;
      margin-bottom: 2rem;
    }
    
    .events-header h1 {
      font-size: 2.5rem;
      margin-bottom: 0.5rem;
      color: #333;
    }
    
    .events-header p {
      font-size: 1.1rem;
      color: #666;
    }
    
    .filters-section {
      background: white;
      padding: 1.5rem;
      border-radius: 8px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      margin-bottom: 2rem;
    }
    
    .search-field {
      width: 100%;
      margin-bottom: 1rem;
    }
    
    .filter-controls {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1rem;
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
    
    .no-events {
      text-align: center;
      padding: 4rem;
      color: #666;
    }
    
    .no-events mat-icon {
      font-size: 4rem;
      width: 4rem;
      height: 4rem;
      margin-bottom: 1rem;
    }
    
    .events-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
      gap: 2rem;
      margin-bottom: 2rem;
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
      justify-content: space-between;
      align-items: center;
      font-size: 0.75rem;
      color: #888;
      border-top: 1px solid #eee;
      padding-top: 0.75rem;
    }
    
    .event-stats span {
      display: flex;
      align-items: center;
    }
    
    .event-stats mat-icon {
      font-size: 0.875rem;
      width: 0.875rem;
      height: 0.875rem;
      margin-right: 0.25rem;
    }
    
    .availability.sold-out {
      color: #f44336;
    }
    
    @media (max-width: 768px) {
      .events-container {
        padding: 1rem;
      }
      
      .events-grid {
        grid-template-columns: 1fr;
      }
      
      .filter-controls {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class EventsListComponent implements OnInit, OnDestroy {
  events: Event[] = [];
  categories: Category[] = [];
  isLoading = false;
  totalEvents = 0;
  currentPage = 0;
  pageSize = 12;
  
  searchControl = new FormControl('');
  categoryControl = new FormControl('');
  cityControl = new FormControl('');
  sortControl = new FormControl('dateTime.start:asc');
  
  private destroy$ = new Subject<void>();

  constructor(
    private eventService: EventService,
    private categoryService: CategoryService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.loadCategories();
    this.loadEvents();
    this.setupFilters();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupFilters(): void {
    // Search filter
    this.searchControl.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.currentPage = 0;
        this.loadEvents();
      });

    // Other filters
    this.categoryControl.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.currentPage = 0;
        this.loadEvents();
      });

    this.cityControl.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.currentPage = 0;
        this.loadEvents();
      });

    this.sortControl.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.currentPage = 0;
        this.loadEvents();
      });
  }

  private loadCategories(): void {
    this.categoryService.getFlatCategories().subscribe({
      next: (categories) => {
        this.categories = categories;
      },
      error: (error) => {
        console.error('Error loading categories:', error);
      }
    });
  }

  private loadEvents(): void {
    this.isLoading = true;
    
    const filters: EventFilters = {};
    
    if (this.searchControl.value) {
      filters.search = this.searchControl.value;
    }
    
    if (this.categoryControl.value) {
      filters.category = this.categoryControl.value;
    }
    
    if (this.cityControl.value) {
      filters.city = this.cityControl.value;
    }
    
    const [sortBy, sortOrder] = this.sortControl.value?.split(':') || ['dateTime.start', 'asc'];
    
    this.eventService.getEvents(
      this.currentPage + 1,
      this.pageSize,
      filters,
      sortBy,
      sortOrder as 'asc' | 'desc'
    ).subscribe({
      next: (response) => {
        this.events = response.events;
        this.totalEvents = response.pagination.total;
        this.isLoading = false;
      },
      error: (error) => {
        this.isLoading = false;
        this.snackBar.open('Error loading events. Please try again.', 'Close', {
          duration: 3000
        });
        console.error('Error loading events:', error);
      }
    });
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadEvents();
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
}