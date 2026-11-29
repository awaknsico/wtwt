import { apiFetch } from './client';

export interface Circle {
  id: string;
  slug: string;
  name: string;
  description: string;
  coverUrl?: string | null;
  memberCount: number;
  isMember?: boolean;
  isPrivate?: boolean;
  createdBy?: string;
  createdAt: string;
}

export interface CircleReply {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string | null;
  body: string;
  createdAt: string;
}

export interface CirclePost {
  id: string;
  circleId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string | null;
  title: string;
  body: string;
  upvotes: number;
  hasUpvoted?: boolean;
  repliesCount: number;
  replies?: CircleReply[];
  createdAt: string;
}

export function getCircles(): Promise<{ circles: Circle[] }> {
  return apiFetch<{ circles: Circle[] }>('/api/circles');
}

export function getCircle(slug: string): Promise<{ circle: Circle }> {
  return apiFetch<{ circle: Circle }>(`/api/circles/${encodeURIComponent(slug)}`);
}

export function joinCircle(id: string): Promise<void> {
  return apiFetch<void>(`/api/circles/${encodeURIComponent(id)}/join`, {
    method: 'POST',
  });
}

export function leaveCircle(id: string): Promise<void> {
  return apiFetch<void>(`/api/circles/${encodeURIComponent(id)}/leave`, {
    method: 'POST',
  });
}

export function getCirclePosts(
  id: string,
  page = 1
): Promise<{ posts: CirclePost[]; hasMore: boolean }> {
  return apiFetch<{ posts: CirclePost[]; hasMore: boolean }>(
    `/api/circles/${encodeURIComponent(id)}/posts?page=${page}`
  );
}

export function createPost(
  id: string,
  data: { title: string; body: string }
): Promise<{ post: CirclePost }> {
  return apiFetch<{ post: CirclePost }>(`/api/circles/${encodeURIComponent(id)}/posts`, {
    method: 'POST',
    body: data,
  });
}

export function createReply(
  id: string,
  postId: string,
  data: { body: string }
): Promise<{ reply: CircleReply }> {
  return apiFetch<{ reply: CircleReply }>(
    `/api/circles/${encodeURIComponent(id)}/posts/${encodeURIComponent(postId)}/replies`,
    {
      method: 'POST',
      body: data,
    }
  );
}

export function upvotePost(id: string, postId: string): Promise<{ upvotes: number }> {
  return apiFetch<{ upvotes: number }>(
    `/api/circles/${encodeURIComponent(id)}/posts/${encodeURIComponent(postId)}/upvote`,
    { method: 'POST' }
  );
}

export function reportPost(
  id: string,
  postId: string,
  data: { reason: string }
): Promise<void> {
  return apiFetch<void>(
    `/api/circles/${encodeURIComponent(id)}/posts/${encodeURIComponent(postId)}/report`,
    {
      method: 'POST',
      body: data,
    }
  );
}
