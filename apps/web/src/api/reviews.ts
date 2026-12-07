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

interface RawReview {
  id: string;
  film_id: string;
  author_id: string;
  author_name?: string | null;
  rating: number;
  body?: string;
  like_count?: number;
  created_at?: string | null;
  updated_at?: string | null;
}

function mapReview(raw: RawReview): Review {
  return {
    id: raw.id,
    filmId: raw.film_id,
    userId: raw.author_id,
    userName: raw.author_name ?? 'Viewer',
    rating: raw.rating,
    body: raw.body ?? '',
    likesCount: raw.like_count ?? 0,
    createdAt: raw.created_at ?? new Date().toISOString(),
    updatedAt: raw.updated_at ?? undefined,
  };
}

export async function getReviews(
  filmId: string,
  page = 1
): Promise<{ reviews: Review[]; hasMore: boolean }> {
  const rows = await apiFetch<RawReview[]>(
    `/api/catalog/${encodeURIComponent(filmId)}/reviews?page=${page}`
  );
  return {
    reviews: rows.map(mapReview),
    hasMore: rows.length === 20,
  };
}

export async function createReview(
  filmId: string,
  data: { rating: number; body: string }
): Promise<{ review: Review }> {
  const row = await apiFetch<RawReview>(
    `/api/catalog/${encodeURIComponent(filmId)}/reviews`,
    {
      method: 'POST',
      body: data,
    }
  );
  return { review: mapReview(row) };
}

export async function updateReview(
  id: string,
  data: { rating: number; body: string }
): Promise<{ review: Review }> {
  const row = await apiFetch<RawReview>(`/api/catalog/reviews/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: data,
  });
  return { review: mapReview(row) };
}

export function deleteReview(id: string): Promise<void> {
  return apiFetch<void>(`/api/catalog/reviews/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function likeReview(id: string): Promise<{ likesCount: number }> {
  const res = await apiFetch<{ data?: { like_count?: number } }>(
    `/api/catalog/reviews/${encodeURIComponent(id)}/like`,
    { method: 'POST' }
  );
  return { likesCount: res.data?.like_count ?? 0 };
}
