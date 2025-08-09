import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatDividerModule } from '@angular/material/divider';
import { Subject, takeUntil } from 'rxjs';
import { AuthService, User } from '../../services/auth.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatBadgeModule,
    MatSidenavModule,
    MatListModule,
    MatDividerModule
  ],
  template: `
    <div class="layout-container">
      <mat-toolbar color="primary" class="app-toolbar">
        <button mat-icon-button (click)="toggleSidenav()" *ngIf="currentUser">
          <mat-icon>menu</mat-icon>
        </button>
        
        <span class="app-title" routerLink="/">EventManager</span>
        
        <span class="spacer"></span>
        
        <div class="nav-links" *ngIf="!currentUser">
          <button mat-button routerLink="/events">Events</button>
          <button mat-button routerLink="/auth/login">Login</button>
          <button mat-raised-button color="accent" routerLink="/auth/register">Sign Up</button>
        </div>
        
        <div class="user-menu" *ngIf="currentUser">
          <button mat-icon-button routerLink="/tickets">
            <mat-icon matBadge="3" matBadgeColor="accent">confirmation_number</mat-icon>
          </button>
          
          <button mat-icon-button [matMenuTriggerFor]="userMenu">
            <mat-icon>account_circle</mat-icon>
          </button>
          
          <mat-menu #userMenu="matMenu">
            <div class="user-info">
              <p class="user-name">{{currentUser.firstName}} {{currentUser.lastName}}</p>
              <p class="user-email">{{currentUser.email}}</p>
            </div>
            <mat-divider></mat-divider>
            <button mat-menu-item routerLink="/profile">
              <mat-icon>person</mat-icon>
              <span>Profile</span>
            </button>
            <button mat-menu-item routerLink="/tickets">
              <mat-icon>confirmation_number</mat-icon>
              <span>My Tickets</span>
            </button>
            <button mat-menu-item routerLink="/events/my" *ngIf="currentUser.role === 'organizer' || currentUser.role === 'admin'">
              <mat-icon>event</mat-icon>
              <span>My Events</span>
            </button>
            <button mat-menu-item routerLink="/admin" *ngIf="currentUser.role === 'admin'">
              <mat-icon>admin_panel_settings</mat-icon>
              <span>Admin Panel</span>
            </button>
            <mat-divider></mat-divider>
            <button mat-menu-item (click)="logout()">
              <mat-icon>logout</mat-icon>
              <span>Logout</span>
            </button>
          </mat-menu>
        </div>
      </mat-toolbar>
      
      <mat-sidenav-container class="sidenav-container" *ngIf="currentUser">
        <mat-sidenav #sidenav mode="over" class="sidenav">
          <mat-nav-list>
            <a mat-list-item routerLink="/dashboard" routerLinkActive="active">
              <mat-icon matListItemIcon>dashboard</mat-icon>
              <span matListItemTitle>Dashboard</span>
            </a>
            <a mat-list-item routerLink="/events" routerLinkActive="active">
              <mat-icon matListItemIcon>event</mat-icon>
              <span matListItemTitle>Browse Events</span>
            </a>
            <a mat-list-item routerLink="/tickets" routerLinkActive="active">
              <mat-icon matListItemIcon>confirmation_number</mat-icon>
              <span matListItemTitle>My Tickets</span>
            </a>
            
            <mat-divider *ngIf="currentUser.role === 'organizer' || currentUser.role === 'admin'"></mat-divider>
            
            <div *ngIf="currentUser.role === 'organizer' || currentUser.role === 'admin'">
              <h3 matSubheader>Organizer</h3>
              <a mat-list-item routerLink="/events/my" routerLinkActive="active">
                <mat-icon matListItemIcon>event</mat-icon>
                <span matListItemTitle>My Events</span>
              </a>
              <a mat-list-item routerLink="/events/create" routerLinkActive="active">
                <mat-icon matListItemIcon>add_circle</mat-icon>
                <span matListItemTitle>Create Event</span>
              </a>
            </div>
            
            <mat-divider *ngIf="currentUser.role === 'admin'"></mat-divider>
            
            <div *ngIf="currentUser.role === 'admin'">
              <h3 matSubheader>Admin</h3>
              <a mat-list-item routerLink="/admin" routerLinkActive="active">
                <mat-icon matListItemIcon>admin_panel_settings</mat-icon>
                <span matListItemTitle>Admin Panel</span>
              </a>
              <a mat-list-item routerLink="/admin/users" routerLinkActive="active">
                <mat-icon matListItemIcon>people</mat-icon>
                <span matListItemTitle>Users</span>
              </a>
              <a mat-list-item routerLink="/admin/events" routerLinkActive="active">
                <mat-icon matListItemIcon>event</mat-icon>
                <span matListItemTitle>All Events</span>
              </a>
              <a mat-list-item routerLink="/admin/categories" routerLinkActive="active">
                <mat-icon matListItemIcon>category</mat-icon>
                <span matListItemTitle>Categories</span>
              </a>
            </div>
          </mat-nav-list>
        </mat-sidenav>
        
        <mat-sidenav-content class="main-content">
          <router-outlet></router-outlet>
        </mat-sidenav-content>
      </mat-sidenav-container>
      
      <div class="main-content" *ngIf="!currentUser">
        <router-outlet></router-outlet>
      </div>
    </div>
  `,
  styles: [`
    .layout-container {
      height: 100vh;
      display: flex;
      flex-direction: column;
    }
    
    .app-toolbar {
      position: sticky;
      top: 0;
      z-index: 1000;
    }
    
    .app-title {
      font-size: 1.5rem;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      color: inherit;
    }
    
    .spacer {
      flex: 1 1 auto;
    }
    
    .nav-links {
      display: flex;
      gap: 1rem;
      align-items: center;
    }
    
    .user-menu {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    
    .user-info {
      padding: 1rem;
      border-bottom: 1px solid #e0e0e0;
    }
    
    .user-name {
      margin: 0;
      font-weight: 500;
    }
    
    .user-email {
      margin: 0.25rem 0 0 0;
      font-size: 0.875rem;
      color: #666;
    }
    
    .sidenav-container {
      flex: 1;
    }
    
    .sidenav {
      width: 280px;
    }
    
    .main-content {
      flex: 1;
      overflow-y: auto;
    }
    
    .active {
      background-color: rgba(0, 0, 0, 0.04);
    }
    
    @media (max-width: 768px) {
      .nav-links {
        display: none;
      }
    }
  `]
})
export class LayoutComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  toggleSidenav(): void {
    // This will be handled by the sidenav reference
  }

  logout(): void {
    this.authService.logout();
  }
}