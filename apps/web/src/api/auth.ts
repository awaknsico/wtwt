import { API_BASE_URL } from '@/utils/constants';
import { apiFetch } from './client';

export interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string | null;
  role: 'user' | 'curator' | 'admin';
  tier: 'free' | 'premium' | 'filmmaker';
  language?: string;
  dataSaver?: boolean;
  createdAt: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  displayName: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
}

export function register(data: RegisterPayload): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: data,
    skipAuthRefresh: true,
  });
}

export function login(data: LoginPayload): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: data,
    skipAuthRefresh: true,
  });
}

export function logout(): Promise<void> {
  return apiFetch<void>('/api/auth/logout', {
    method: 'POST',
    skipAuthRefresh: true,
  });
}

export function getMe(): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/me');
}

export function refreshToken(): Promise<void> {
  return apiFetch<void>('/api/auth/refresh', {
    method: 'POST',
    skipAuthRefresh: true,
  });
}

export function googleAuthRedirect(): void {
  window.location.href = `${API_BASE_URL}/api/auth/google`;
}
