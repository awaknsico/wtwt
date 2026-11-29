/**
 * User review and rating for a film.
 */
export interface Review {
  id: string;
  film_id: string;
  user_id: string;
  rating: number;
  title: string | null;
  body: string | null;
  contains_spoilers: boolean;
  like_count: number;
  is_curator_pick: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * Like record on a film review.
 */
export interface ReviewLike {
  id: string;
  review_id: string;
  user_id: string;
  created_at: string;
}
