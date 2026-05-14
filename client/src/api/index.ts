import axios from 'axios';
import type { AuthResponse, Event, EventRequest, Ticket, User } from '../types';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth
export const authApi = {
  register: (data: { email: string; password: string; name?: string; role?: string }) =>
    api.post<AuthResponse>('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post<AuthResponse>('/auth/login', data),
};

// Users
export const usersApi = {
  getMe: () => api.get<User>('/users/me'),
  updateMe: (data: { name: string }) => api.put<User>('/users/me', data),
  getAll: () => api.get<User[]>('/users'),
  updateRole: (id: number, role: string) => api.put<User>(`/users/${id}/role`, { role }),
  delete: (id: number) => api.delete(`/users/${id}`),
};

// Events
export const eventsApi = {
  getAll: (params?: { category?: string; date_from?: string; date_to?: string }) =>
    api.get<Event[]>('/events', { params }),
  getOne: (id: number) => api.get<Event>(`/events/${id}`),
  getAllAdmin: () => api.get<Event[]>('/events/admin/all'),
  update: (id: number, data: Partial<Event>) => api.put<Event>(`/events/${id}`, data),
  delete: (id: number) => api.delete(`/events/${id}`),
  getCategories: () => api.get<string[]>('/events/meta/categories'),
};

// Event Requests
export const eventRequestsApi = {
  create: (data: FormData) =>
    api.post<{ message: string; eventRequest: EventRequest }>('/event-requests', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getMy: () => api.get<EventRequest[]>('/event-requests/my'),
  getAll: (status?: string) =>
    api.get<EventRequest[]>('/event-requests', { params: { status } }),
  getOne: (id: number) => api.get<EventRequest>(`/event-requests/${id}`),
  approve: (id: number) =>
    api.post<{ message: string; event: Event }>(`/event-requests/${id}/approve`),
  reject: (id: number, reason?: string) =>
    api.post<{ message: string; eventRequest: EventRequest }>(`/event-requests/${id}/reject`, { reason }),
};

// Tickets
export const ticketsApi = {
  purchase: (eventId: number) =>
    api.post<{ message: string; ticket: Ticket }>('/tickets/purchase', { event_id: eventId }),
  getMy: () => api.get<Ticket[]>('/tickets/my'),
  getOne: (id: number) => api.get<Ticket>(`/tickets/${id}`),
  use: (id: number) => api.post<{ message: string; ticket: Ticket }>(`/tickets/${id}/use`),
  cancel: (id: number) => api.post(`/tickets/${id}/cancel`),
};

export default api;
