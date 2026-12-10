import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { CATEGORIES, type Item } from '../lib/types';
import { ItemCard } from './ItemCard';
import { EmptyState } from './ui';

interface ItemsBoardProps {
  items: Item[];
  myItems: Item[];
  onOpenItem: (item: Item) => void;
}

export function ItemsBoard({ items, myItems, onOpenItem }: ItemsBoardProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [category, setCategory] = useState('');

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((i) => {
      if (typeFilter !== 'all' && i.type !== typeFilter) return false;
      if (category && i.category !== category) return false;
      if (term) {
        const hay = `${i.title} ${i.description} ${i.location_name} ${i.colors.join(' ')}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [items, search, typeFilter, category]);

  return (
    <div className="space-y-5" aria-label="Item board">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-rose-300" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search titles, descriptions, locations…"
            aria-label="Search items"
            className="w-full rounded-full border border-rose-200 bg-white py-2.5 pl-10 pr-4 text-rose-950 placeholder-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-300"
          />
        </div>
        <div className="flex rounded-full bg-rose-100 p-1" role="tablist" aria-label="Filter by type">
          {(['all', 'lost', 'found'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={typeFilter === t}
              onClick={() => setTypeFilter(t)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition-all ${
                typeFilter === t ? 'bg-white text-rose-800 shadow' : 'text-rose-500 hover:text-rose-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className="rounded-full border border-rose-200 bg-white px-4 py-2.5 text-sm text-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-300"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No items found" hint="Try different filters, or report something yourself." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              onOpen={onOpenItem}
              isOwner={myItems.some((m) => m.id === item.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
