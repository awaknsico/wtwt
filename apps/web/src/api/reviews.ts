import { apiFetch } from './client';

export interface Review {
  id: string;
  filmId: string;
  userId: string;
  userName: string;
  userAvatar?: string | null;
  rating: number;
  body: string;
  likesCount: number;
  hasLiked?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export function getReviews(
  filmId: string,
  page = 1
): Promise<{ reviews: Review[]; hasMore: boolean }> {
  return apiFetch<{ reviews: Review[]; hasMore: boolean }>(
    `/api/films/${encodeURIComponent(filmId)}/reviews?page=${page}`
  );
}

export function createReview(
  filmId: string,
  data: { rating: number; body: string }
): Promise<{ review: Review }> {
  return apiFetch<{ review: Review }>(
    `/api/films/${encodeURIComponent(filmId)}/reviews`,
    {
      method: 'POST',
      body: data,
    }
  );
}

export function updateReview(
  id: string,
  data: { rating?: number; body?: string }
): Promise<{ review: Review }> {
  return apiFetch<{ review: Review }>(`/api/reviews/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: data,
  });
}

export function deleteReview(id: string): Promise<void> {
  return apiFetch<void>(`/api/reviews/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function likeReview(id: string): Promise<{ likesCount: number }> {
  return apiFetch<{ likesCount: number }>(`/api/reviews/${encodeURIComponent(id)}/like`, {
    method: 'POST',
  });
}
