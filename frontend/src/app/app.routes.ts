import { Routes } from '@angular/router';
import { signedIn, signedOut } from './core/auth';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./features/home/home').then((m) => m.Home) },
  { path: 'events', title: 'Events', loadComponent: () => import('./features/events/events').then((m) => m.Events) },
  { path: 'events/:id', loadComponent: () => import('./features/event-detail/event-detail').then((m) => m.EventDetail) },

  {
    path: 'auth',
    children: [
      { path: 'login', title: 'Sign in', canActivate: [signedOut], loadComponent: () => import('./features/auth/login').then((m) => m.Login) },
      { path: 'register', title: 'Create an account', canActivate: [signedOut], loadComponent: () => import('./features/auth/register').then((m) => m.Register) },
      { path: 'forgot-password', title: 'Reset your password', loadComponent: () => import('./features/auth/forgot-password').then((m) => m.ForgotPassword) },
      { path: 'reset-password', title: 'Choose a new password', loadComponent: () => import('./features/auth/reset-password').then((m) => m.ResetPassword) },
      { path: 'verify', title: 'Verify your email', loadComponent: () => import('./features/auth/verify-email').then((m) => m.VerifyEmail) }
    ]
  },

  { path: 'dashboard', title: 'For you', canActivate: [signedIn()], loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard) },
  { path: 'tickets', title: 'Tickets', canActivate: [signedIn()], loadComponent: () => import('./features/tickets/tickets').then((m) => m.Tickets) },
  { path: 'profile', title: 'Account', canActivate: [signedIn()], loadComponent: () => import('./features/profile/profile').then((m) => m.Profile) },

  {
    path: 'organizer',
    canActivate: [signedIn('organizer', 'admin')],
    children: [
      { path: '', title: 'Your events', loadComponent: () => import('./features/organizer/organizer-events').then((m) => m.OrganizerEvents) },
      { path: 'events/new', title: 'New event', loadComponent: () => import('./features/organizer/event-editor').then((m) => m.EventEditor) },
      { path: 'events/:id', title: 'Manage event', loadComponent: () => import('./features/organizer/manage-event').then((m) => m.ManageEvent) },
      { path: 'events/:id/edit', title: 'Edit event', loadComponent: () => import('./features/organizer/event-editor').then((m) => m.EventEditor) }
    ]
  },
  { path: 'admin', title: 'Admin', canActivate: [signedIn('admin')], loadComponent: () => import('./features/admin/admin').then((m) => m.Admin) },

  { path: 'unauthorized', title: 'No access', data: { kind: 'forbidden' }, loadComponent: () => import('./features/errors/message-page').then((m) => m.MessagePage) },
  { path: '**', title: 'Page not found', data: { kind: 'missing' }, loadComponent: () => import('./features/errors/message-page').then((m) => m.MessagePage) }
];
