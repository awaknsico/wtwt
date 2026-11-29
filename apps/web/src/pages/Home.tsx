import { Link } from 'react-router-dom';
import { ArrowRight, Film, Sparkles, Users } from 'lucide-react';
import { useEditorsPicks, useTrending } from '@/hooks/useCatalog';
import { FilmGrid } from '@/components/catalog/FilmGrid';
import { Button } from '@/components/ui/Button';

export default function Home() {
  const { data: trendingData, isLoading: trendingLoading } = useTrending();
  const { data: picksData, isLoading: picksLoading } = useEditorsPicks();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-wtwt-border bg-gradient-to-br from-wtwt-surface via-wtwt-dark to-wtwt-green/15 p-6 sm:p-10 md:p-14">
        <div className="max-w-2xl space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-wtwt-accent-soft px-3 py-1 text-xs font-medium text-wtwt-accent">
            <Sparkles className="h-3.5 w-3.5" />
            Curated Cinema for the Culture
          </span>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-wtwt-text">
            Discover indie &amp; Nollywood cinema without the YouTube noise.
          </h1>
          <p className="text-sm sm:text-base text-wtwt-muted leading-relaxed">
            Hand-picked short films, classics, documentaries, and synchronized watch parties built for cinephiles and filmmakers.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to="/catalog">
              <Button size="lg">
                Explore Catalog
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/circles">
              <Button variant="secondary" size="lg">
                <Users className="h-4 w-4" />
                Join a Circle
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Trending */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-wtwt-text flex items-center gap-2">
            <Film className="h-5 w-5 text-wtwt-accent" />
            Trending Now
          </h2>
          <Link to="/catalog" className="text-xs font-medium text-wtwt-accent hover:underline">
            View all
          </Link>
        </div>
        <FilmGrid
          films={trendingData?.films ?? []}
          isLoading={trendingLoading}
          skeletonCount={4}
          emptyMessage="Trending films will appear here once the catalog is seeded."
        />
      </section>

      {/* Editor's Picks */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-wtwt-text">Editor&apos;s Picks</h2>
          <Link to="/catalog" className="text-xs font-medium text-wtwt-accent hover:underline">
            Browse catalog
          </Link>
        </div>
        <FilmGrid
          films={picksData?.films ?? []}
          isLoading={picksLoading}
          skeletonCount={4}
          emptyMessage="Editor's picks are curated weekly."
        />
      </section>
    </div>
  );
}
