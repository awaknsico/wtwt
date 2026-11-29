import { useMemo } from 'react';
import { useFilms } from '@/hooks/useCatalog';
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll';
import { useCatalogStore } from '@/store/catalogStore';
import { FilmGrid } from '@/components/catalog/FilmGrid';
import { FilterBar } from '@/components/catalog/FilterBar';
import { SearchBar } from '@/components/catalog/SearchBar';
import { Button } from '@/components/ui/Button';

export default function Catalog() {
  const { filters, setFilter } = useCatalogStore();
  const {
    data,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useFilms(filters);

  const films = useMemo(
    () => data?.pages.flatMap((page) => page.films) ?? [],
    [data]
  );

  const sentinelRef = useInfiniteScroll({
    hasMore: Boolean(hasNextPage),
    isLoading: isFetchingNextPage,
    onLoadMore: () => fetchNextPage(),
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-wtwt-text">Film Catalog</h1>
        <p className="text-sm text-wtwt-muted">
          Filter by format, genre, mood, language, or Nollywood era.
        </p>
      </div>

      <div className="space-y-3">
        <SearchBar
          value={filters.search ?? ''}
          onChange={(val) => setFilter('search', val)}
        />
        <FilterBar />
      </div>

      <FilmGrid films={films} isLoading={isLoading} />

      <div ref={sentinelRef} className="h-8 flex items-center justify-center">
        {isFetchingNextPage && (
          <span className="text-xs text-wtwt-muted">Loading more films...</span>
        )}
        {!isFetchingNextPage && hasNextPage && (
          <Button variant="secondary" size="sm" onClick={() => fetchNextPage()}>
            Load more
          </Button>
        )}
      </div>
    </div>
  );
}
