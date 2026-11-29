import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Clock, Globe, Share2 } from 'lucide-react';
import { createReview, getReviews } from '@/api/reviews';
import { useAuth } from '@/hooks/useAuth';
import { useFilm } from '@/hooks/useCatalog';
import { YouTubeFacade } from '@/components/catalog/YouTubeFacade';
import { FilmGrid } from '@/components/catalog/FilmGrid';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { StarRating } from '@/components/ui/StarRating';
import { formatDate, formatDuration } from '@/utils/format';

export default function FilmDetail() {
  const { slug = '' } = useParams();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { data, isLoading } = useFilm(slug);
  const film = data?.film;

  const [rating, setRating] = useState(4);
  const [reviewBody, setReviewBody] = useState('');

  const reviewsQuery = useQuery({
    queryKey: ['reviews', film?.id],
    queryFn: () => getReviews(film!.id),
    enabled: Boolean(film?.id),
  });

  const submitReviewMutation = useMutation({
    mutationFn: () => createReview(film!.id, { rating, body: reviewBody }),
    onSuccess: () => {
      setReviewBody('');
      queryClient.invalidateQueries({ queryKey: ['reviews', film?.id] });
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 space-y-6">
        <Skeleton className="aspect-video w-full" />
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (!film) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center space-y-3">
        <h1 className="text-2xl font-bold text-wtwt-text">Film not found</h1>
        <Link to="/catalog" className="text-sm text-wtwt-accent hover:underline">
          Back to catalog
        </Link>
      </div>
    );
  }

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Watch "${film.title}" on WTWT: ${window.location.href}`
  )}`;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 space-y-8">
      <YouTubeFacade
        videoId={film.youtubeId}
        title={film.title}
        thumbnailUrl={film.thumbnailUrl}
      />

      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold text-wtwt-text">{film.title}</h1>
            <p className="text-sm text-wtwt-muted">
              Directed by <span className="text-wtwt-text">{film.director}</span> ·{' '}
              {film.releaseYear}
            </p>
          </div>
          <a href={whatsappUrl} target="_blank" rel="noreferrer">
            <Button variant="secondary" size="sm">
              <Share2 className="h-4 w-4" />
              Share on WhatsApp
            </Button>
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">{film.format}</Badge>
          <Badge>
            <Clock className="h-3 w-3 mr-1" />
            {formatDuration(film.durationSeconds)}
          </Badge>
          <Badge>
            <Globe className="h-3 w-3 mr-1" />
            {film.country} · {film.language}
          </Badge>
          {film.genres.map((g) => (
            <Badge key={g}>{g}</Badge>
          ))}
          {film.moods.map((m) => (
            <Badge key={m} variant="green">
              {m}
            </Badge>
          ))}
        </div>

        {film.contentWarnings && film.contentWarnings.length > 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-wtwt-accent/30 bg-wtwt-accent-soft px-3 py-2 text-xs text-wtwt-accent">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Content warnings: {film.contentWarnings.join(', ')}</span>
          </div>
        )}

        <p className="text-sm text-wtwt-text/90 leading-relaxed">{film.synopsis}</p>
      </div>

      {/* Reviews */}
      <section className="space-y-4 pt-4 border-t border-wtwt-border">
        <h2 className="text-xl font-bold text-wtwt-text">Reviews</h2>

        {isAuthenticated ? (
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-wtwt-muted">Your rating</span>
              <StarRating value={rating} onChange={setRating} showValue />
            </div>
            <textarea
              rows={3}
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
              placeholder="Share your thoughts on the cinematography, pacing, or story..."
              className="w-full rounded-lg border border-wtwt-border bg-wtwt-dark p-3 text-sm text-wtwt-text placeholder:text-wtwt-muted focus:outline-none focus:ring-2 focus:ring-wtwt-accent"
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                isLoading={submitReviewMutation.isPending}
                disabled={!reviewBody.trim()}
                onClick={() => submitReviewMutation.mutate()}
              >
                Post Review
              </Button>
            </div>
          </Card>
        ) : (
          <p className="text-xs text-wtwt-muted">
            <Link to="/login" className="text-wtwt-accent hover:underline">
              Sign in
            </Link>{' '}
            to leave a review.
          </p>
        )}

        <div className="space-y-3">
          {(reviewsQuery.data?.reviews ?? []).map((rev) => (
            <Card key={rev.id} className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-wtwt-text">{rev.userName}</span>
                <StarRating value={rev.rating} readOnly size="sm" showValue />
              </div>
              <p className="text-sm text-wtwt-text/90">{rev.body}</p>
              <p className="text-[11px] text-wtwt-muted">{formatDate(rev.createdAt)}</p>
            </Card>
          ))}
        </div>
      </section>

      {data?.related && data.related.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-wtwt-border">
          <h2 className="text-xl font-bold text-wtwt-text">Related Films</h2>
          <FilmGrid films={data.related} />
        </section>
      )}
    </div>
  );
}
