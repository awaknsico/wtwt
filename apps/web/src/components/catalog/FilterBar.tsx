import React from 'react';
import { X } from 'lucide-react';
import { useCatalogStore } from '@/store/catalogStore';
import {
  COUNTRIES,
  ERAS,
  FORMATS,
  GENRES,
  LANGUAGES,
  MOODS,
  type FilterOption,
} from '@/utils/constants';
import { Button } from '@/components/ui/Button';

interface FilterSelectProps {
  label: string;
  value?: string;
  options: readonly FilterOption[];
  onChange: (value: string | undefined) => void;
}

const FilterSelect: React.FC<FilterSelectProps> = ({ label, value, options, onChange }) => (
  <select
    aria-label={label}
    value={value ?? ''}
    onChange={(e) => onChange(e.target.value || undefined)}
    className="h-9 rounded-lg border border-wtwt-border bg-wtwt-surface px-3 text-xs text-wtwt-text focus:outline-none focus:ring-2 focus:ring-wtwt-accent shrink-0"
  >
    <option value="">{label}</option>
    {options.map((opt) => (
      <option key={opt.value} value={opt.value}>
        {opt.label}
      </option>
    ))}
  </select>
);

export const FilterBar: React.FC = () => {
  const { filters, setFilter, resetFilters } = useCatalogStore();

  const hasActiveFilters = Boolean(
    filters.format ||
      filters.genre ||
      filters.mood ||
      filters.country ||
      filters.language ||
      filters.era ||
      filters.search
  );

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-2">
      <FilterSelect
        label="All Formats"
        value={filters.format}
        options={FORMATS}
        onChange={(val) => setFilter('format', val)}
      />
      <FilterSelect
        label="All Genres"
        value={filters.genre}
        options={GENRES}
        onChange={(val) => setFilter('genre', val)}
      />
      <FilterSelect
        label="All Moods"
        value={filters.mood}
        options={MOODS}
        onChange={(val) => setFilter('mood', val)}
      />
      <FilterSelect
        label="All Countries"
        value={filters.country}
        options={COUNTRIES}
        onChange={(val) => setFilter('country', val)}
      />
      <FilterSelect
        label="All Languages"
        value={filters.language}
        options={LANGUAGES}
        onChange={(val) => setFilter('language', val)}
      />
      <FilterSelect
        label="All Eras"
        value={filters.era}
        options={ERAS}
        onChange={(val) => setFilter('era', val)}
      />
      {hasActiveFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={resetFilters}
          className="shrink-0 text-wtwt-muted hover:text-wtwt-text"
        >
          <X className="h-3.5 w-3.5" />
          Clear
        </Button>
      )}
    </div>
  );
};
