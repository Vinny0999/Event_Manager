import { RenderMode, ServerRoute } from '@angular/ssr';

// The session lives in the browser, so the server cannot know who is asking. Personal pages render there instead.
const personal = ['dashboard', 'tickets', 'profile', 'auth/**', 'organizer', 'organizer/**', 'admin', 'admin/**'];

export const serverRoutes: ServerRoute[] = [
  ...personal.map((path): ServerRoute => ({ path, renderMode: RenderMode.Client })),
  { path: '', renderMode: RenderMode.Server },
  { path: 'events', renderMode: RenderMode.Server },
  { path: 'events/:id', renderMode: RenderMode.Server },
  { path: 'unauthorized', renderMode: RenderMode.Server, status: 403 },
  { path: '**', renderMode: RenderMode.Server, status: 404 }
];
