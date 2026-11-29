/**
 * Role of a user within a community circle.
 */
export type MemberRole = 'member' | 'moderator' | 'creator';

/**
 * Moderation status of a circle post or reply.
 */
export type PostStatus = 'approved' | 'flagged' | 'removed';

/**
 * Community film circle (discussion group).
 */
export interface Circle {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  cover_image_url: string | null;
  creator_id: string;
  is_private: boolean;
  member_count: number;
  post_count: number;
  created_at: string;
  updated_at: string;
}

/**
 * Membership record linking a user to a circle.
 */
export interface CircleMember {
  id: string;
  circle_id: string;
  user_id: string;
  role: MemberRole;
  joined_at: string;
}

/**
 * Top-level discussion post inside a circle.
 */
export interface CirclePost {
  id: string;
  circle_id: string;
  author_id: string;
  film_id: string | null;
  title: string;
  body: string;
  status: PostStatus;
  is_pinned: boolean;
  like_count: number;
  reply_count: number;
  created_at: string;
  updated_at: string;
}

/**
 * Reply to a circle post.
 */
export interface PostReply {
  id: string;
  post_id: string;
  author_id: string;
  parent_reply_id: string | null;
  body: string;
  status: PostStatus;
  like_count: number;
  created_at: string;
  updated_at: string;
}
