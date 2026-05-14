export type UserRole = 'user' | 'organizer' | 'admin';

export interface User {
  id: number;
  email: string;
  name: string | null;
  role: UserRole;
  created_at: string;
}

export interface Event {
  id: number;
  organizer_id: number;
  request_id: number | null;
  title: string;
  description: string | null;
  date: string;
  latitude: number;
  longitude: number;
  address: string | null;
  price: number;
  tickets_count: number;
  tickets_sold: number;
  category: string | null;
  image_url: string | null;
  status: 'active' | 'cancelled' | 'completed';
  organizer_name?: string;
  created_at: string;
  updated_at: string;
}

export interface EventRequest {
  id: number;
  organizer_id: number;
  title: string;
  description: string | null;
  date: string;
  latitude: number;
  longitude: number;
  address: string | null;
  price: number;
  tickets_count: number;
  category: string | null;
  documents: string[];
  photos: string[];
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  organizer_name?: string;
  organizer_email?: string;
  created_at: string;
  updated_at: string;
}

export interface Ticket {
  id: number;
  user_id: number;
  event_id: number;
  qr_code: string;
  status: 'active' | 'used' | 'cancelled';
  purchased_at: string;
  used_at: string | null;
  event_title?: string;
  event_description?: string;
  event_date?: string;
  event_latitude?: number;
  event_longitude?: number;
  event_address?: string;
  event_status?: string;
}

export interface AuthResponse {
  message: string;
  user: User;
  token: string;
}
