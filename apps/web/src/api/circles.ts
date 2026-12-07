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

interface RawCircle {
  id: string;
  slug: string;
  name: string;
  description?: string;
  cover_image_r2?: string | null;
  member_count?: number;
  is_official?: boolean;
  created_by?: string;
  created_at?: string | null;
}

interface RawReply {
  id: string;
  post_id: string;
  author_id: string;
  author_name?: string;
  author_avatar?: string | null;
  body: string;
  created_at?: string | null;
}

interface RawPost {
  id: string;
  circle_id: string;
  author_id: string;
  author_name?: string;
  author_avatar?: string | null;
  title: string;
  body: string;
  upvote_count?: number;
  reply_count?: number;
  replies?: RawReply[];
  created_at?: string | null;
}

function mapCircle(raw: RawCircle): Circle {
  return {
    id: raw.id,
    slug: raw.slug,
    name: raw.name,
    description: raw.description ?? '',
    coverUrl: raw.cover_image_r2 ?? null,
    memberCount: raw.member_count ?? 0,
    createdBy: raw.created_by,
    createdAt: raw.created_at ?? new Date().toISOString(),
  };
}

function mapReply(raw: RawReply): CircleReply {
  return {
    id: raw.id,
    postId: raw.post_id,
    authorId: raw.author_id,
    authorName: raw.author_name ?? 'Member',
    authorAvatar: raw.author_avatar ?? null,
    body: raw.body,
    createdAt: raw.created_at ?? new Date().toISOString(),
  };
}

function mapPost(raw: RawPost): CirclePost {
  return {
    id: raw.id,
    circleId: raw.circle_id,
    authorId: raw.author_id,
    authorName: raw.author_name ?? 'Member',
    authorAvatar: raw.author_avatar ?? null,
    title: raw.title,
    body: raw.body,
    upvotes: raw.upvote_count ?? 0,
    repliesCount: raw.reply_count ?? 0,
    replies: raw.replies?.map(mapReply),
    createdAt: raw.created_at ?? new Date().toISOString(),
  };
}

export async function getCircles(): Promise<{ circles: Circle[] }> {
  const rows = await apiFetch<RawCircle[]>('/api/circles/');
  return { circles: rows.map(mapCircle) };
}

export async function getCircle(slug: string): Promise<{ circle: Circle }> {
  const row = await apiFetch<RawCircle>(`/api/circles/${encodeURIComponent(slug)}`);
  return { circle: mapCircle(row) };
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

export async function getCirclePosts(
  id: string,
  page = 1
): Promise<{ posts: CirclePost[]; hasMore: boolean }> {
  const res = await apiFetch<{ items: RawPost[]; has_more?: boolean }>(
    `/api/circles/${encodeURIComponent(id)}/posts?page=${page}`
  );
  return {
    posts: (res.items ?? []).map(mapPost),
    hasMore: Boolean(res.has_more),
  };
}

export async function createPost(
  id: string,
  data: { title: string; body: string }
): Promise<{ post: CirclePost }> {
  const row = await apiFetch<RawPost>(`/api/circles/${encodeURIComponent(id)}/posts`, {
    method: 'POST',
    body: data,
  });
  return { post: mapPost(row) };
}

export async function createReply(
  id: string,
  postId: string,
  data: { body: string }
): Promise<{ reply: CircleReply }> {
  const row = await apiFetch<RawReply>(
    `/api/circles/${encodeURIComponent(id)}/posts/${encodeURIComponent(postId)}/replies`,
    {
      method: 'POST',
      body: data,
    }
  );
  return { reply: mapReply(row) };
}

export async function upvotePost(id: string, postId: string): Promise<{ upvotes: number }> {
  const res = await apiFetch<{ data?: { upvote_count?: number } }>(
    `/api/circles/${encodeURIComponent(id)}/posts/${encodeURIComponent(postId)}/upvote`,
    { method: 'POST' }
  );
  return { upvotes: res.data?.upvote_count ?? 0 };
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
