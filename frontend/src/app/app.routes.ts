import { Routes } from '@angular/router';
import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterModule } from '@angular/router';
import { AuthGuard } from './guards/auth.guard';
import { LayoutComponent } from './components/layout/layout.component';
import { LoginComponent } from './components/auth/login/login.component';
import { RegisterComponent } from './components/auth/register/register.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { EventsListComponent } from './components/events/events-list/events-list.component';
import { EventDetailsComponent } from './components/events/event-details/event-details.component';

// Placeholder components for routes that will be implemented later
@Component({
  selector: 'app-unauthorized',
  standalone: true,
  imports: [MatButtonModule, RouterModule],
  template: `
    <div class="error-container">
      <h1>403 - Unauthorized</h1>
      <p>You don't have permission to access this page.</p>
      <button mat-raised-button color="primary" routerLink="/dashboard">
        Go to Dashboard
      </button>
    </div>
  `,
  styles: [`
    .error-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 400px;
      text-align: center;
      padding: 2rem;
    }
    
    h1 {
      color: #f44336;
      margin-bottom: 1rem;
    }
    
    p {
      color: #666;
      margin-bottom: 2rem;
    }
  `]
})
export class UnauthorizedComponent {}

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [MatButtonModule, RouterModule],
  template: `
    <div class="error-container">
      <h1>404 - Page Not Found</h1>
      <p>The page you're looking for doesn't exist.</p>
      <button mat-raised-button color="primary" routerLink="/events">
        Browse Events
      </button>
    </div>
  `,
  styles: [`
    .error-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 400px;
      text-align: center;
      padding: 2rem;
    }
    
    h1 {
      color: #f44336;
      margin-bottom: 1rem;
    }
    
    p {
      color: #666;
      margin-bottom: 2rem;
    }
  `]
})
export class NotFoundComponent {}

export const routes: Routes = [
  {
    path: '',
    component: LayoutComponent,
    children: [
      {
        path: '',
        redirectTo: '/events',
        pathMatch: 'full'
      },
      {
        path: 'auth/login',
        component: LoginComponent
      },
      {
        path: 'auth/register',
        component: RegisterComponent
      },
      {
        path: 'dashboard',
        component: DashboardComponent,
        canActivate: [AuthGuard]
      },
      {
        path: 'events',
        component: EventsListComponent
      },
      {
        path: 'events/:id',
        component: EventDetailsComponent
      },
      {
        path: 'unauthorized',
        component: UnauthorizedComponent
      },
      {
        path: '**',
        component: NotFoundComponent
      }
    ]
  }
];
