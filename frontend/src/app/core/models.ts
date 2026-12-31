export type Role = 'user' | 'organizer' | 'admin';

export interface User {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  phone?: string;
  isVerified: boolean;
  isActive: boolean;
  favorites: string[];
  createdAt: string;
}

export interface Session {
  user: User;
  token: string;
  refreshToken: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  description?: string;
  eventsCount?: number;
}

export interface TicketType {
  _id: string;
  name: string;
  description?: string;
  price: number;
  quantity: number;
  sold: number;
  maxPerUser: number;
  isActive: boolean;
  salesStart?: string;
  salesEnd?: string;
}

export interface Venue {
  name: string;
  address: { street?: string; city: string; state?: string; zipCode?: string; country: string };
}

export interface EventDates {
  start: string;
  end: string;
  timezone: string;
}

export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';
export type EventVisibility = 'public' | 'private' | 'unlisted';

/** What lists return. */
export interface EventSummary {
  _id: string;
  title: string;
  shortDescription?: string;
  category: Pick<Category, '_id' | 'name' | 'slug' | 'icon' | 'color'>;
  organizer: { _id: string; firstName: string; lastName: string; email?: string };
  images: { url: string; alt?: string; isPrimary: boolean }[];
  venue: Venue;
  dateTime: EventDates;
  ticketTypes: TicketType[];
  status: EventStatus;
  visibility: EventVisibility;
  tags: string[];
  features?: {
    allowRefunds?: boolean;
    refundPolicy?: string;
    ageRestriction?: { minAge?: number };
    parking?: { available?: boolean; instructions?: string };
  };
  settings?: { showRemainingTickets?: boolean };
  analytics: { views: number; favorites: number };
  minPrice: number;
  maxPrice: number;
  totalTickets: number;
  totalSold: number;
  ticketsRemaining: number;
  isSoldOut: boolean;
}

export interface EventDetails extends EventSummary {
  description: string;
}

export type TicketStatus = 'pending' | 'confirmed' | 'cancelled' | 'refunded' | 'used';

export interface AttendeeInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}

export interface Ticket {
  _id: string;
  ticketNumber: string;
  qrCode: string;
  event: Pick<EventSummary, '_id' | 'title' | 'dateTime' | 'venue' | 'images' | 'status' | 'category' | 'features'>;
  ticketType: { id: string; name: string; price: number };
  quantity: number;
  totalAmount: number;
  status: TicketStatus;
  reservedUntil?: string;
  attendeeInfo: AttendeeInfo;
  checkIn?: { isCheckedIn: boolean; checkedInAt?: string };
  createdAt: string;
}

export type Attendee = Omit<Ticket, 'event' | 'qrCode'>;

export interface Page {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface EventQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  city?: string;
  organizer?: string;
  maxPrice?: number;
  startDate?: string;
  endDate?: string;
  when?: 'upcoming' | 'past' | 'all';
  sortBy?: 'date' | 'price' | 'title' | 'popularity' | 'created';
  sortOrder?: 'asc' | 'desc';
}
