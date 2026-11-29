import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import * as catalogApi from '@/api/catalog';
import type { CatalogFilters } from '@/api/catalog';

export function useFilms(filters: CatalogFilters = {}) {
  return useInfiniteQuery({
    queryKey: ['catalog', 'films', filters],
    queryFn: ({ pageParam = 1 }) =>
      catalogApi.getFilms({
        ...filters,
        page: pageParam,
        limit: filters.limit ?? 20,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.page + 1 : undefined,
  });
}

export function useFilm(slug: string) {
  return useQuery({
    queryKey: ['catalog', 'film', slug],
    queryFn: () => catalogApi.getFilm(slug),
    enabled: Boolean(slug),
  });
}

export function useTrending() {
  return useQuery({
    queryKey: ['catalog', 'trending'],
    queryFn: () => catalogApi.getTrending(),
  });
}

export function useEditorsPicks() {
  return useQuery({
    queryKey: ['catalog', 'editors-picks'],
    queryFn: () => catalogApi.getEditorsPicks(),
  });
}

export function useRecommended() {
  return useQuery({
    queryKey: ['catalog', 'recommended'],
    queryFn: () => catalogApi.getRecommended(),
  });
}
