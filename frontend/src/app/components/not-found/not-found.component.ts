import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="not-found-container">
      <mat-card class="not-found-card">
        <mat-card-header>
          <mat-icon mat-card-avatar color="warn">error_outline</mat-icon>
          <mat-card-title>Page Not Found</mat-card-title>
          <mat-card-subtitle>The page you're looking for doesn't exist</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <h1 class="error-code">404</h1>
          <p>Sorry, we couldn't find the page you were looking for. It might have been moved, deleted, or you entered the wrong URL.</p>
        </mat-card-content>
        <mat-card-actions>
          <button mat-raised-button color="primary" (click)="goHome()">
            <mat-icon>home</mat-icon>
            Go Home
          </button>
          <button mat-button (click)="goBack()">
            <mat-icon>arrow_back</mat-icon>
            Go Back
          </button>
        </mat-card-actions>
      </mat-card>
    </div>
  `,
  styles: [`
    .not-found-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 60vh;
      padding: 20px;
    }

    .not-found-card {
      max-width: 500px;
      width: 100%;
      text-align: center;
    }

    .error-code {
      font-size: 4rem;
      font-weight: bold;
      color: #f44336;
      margin: 20px 0;
    }

    mat-card-actions {
      display: flex;
      justify-content: center;
      gap: 10px;
    }

    mat-icon[mat-card-avatar] {
      font-size: 40px;
      width: 40px;
      height: 40px;
    }
  `]
})
export class NotFoundComponent {
  constructor(private router: Router) {}

  goBack(): void {
    window.history.back();
  }

  goHome(): void {
    this.router.navigate(['/']);
  }
}