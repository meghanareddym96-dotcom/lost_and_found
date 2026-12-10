import { CalendarDays, Image as ImageIcon, MapPin, User } from 'lucide-react';
import type { Item } from '../lib/types';
import { ScoreBadge } from './ui';

interface ItemCardProps {
  item: Item;
  score?: number;
  ownerName?: string;
  onOpen?: (item: Item) => void;
  isOwner?: boolean;
}

export function ItemCard({ item, score, ownerName, onOpen, isOwner }: ItemCardProps) {
  return (
    <article
      className="group flex flex-col overflow-hidden rounded-3xl border border-rose-100 bg-white shadow-soft hover:shadow-lift hover:-translate-y-0.5 transition-all"
      aria-label={`${item.type === 'lost' ? 'Lost' : 'Found'}: ${item.title}`}
    >
      <div className="relative h-40 bg-rose-100 overflow-hidden">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={`Photo of ${item.title}`}
            loading="lazy"
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-rose-300">
            <ImageIcon className="h-10 w-10" aria-hidden />
          </div>
        )}
        <span
          className={`absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white ${
            item.type === 'lost' ? 'bg-rose-500' : 'bg-emerald-500'
          }`}
        >
          {item.type}
        </span>
        {score != null && (
          <span className="absolute right-3 top-3">
            <ScoreBadge score={score} />
          </span>
        )}
        {item.status !== 'open' && (
          <span className="absolute bottom-3 left-3 rounded-full bg-rose-950/80 px-2.5 py-0.5 text-xs font-semibold text-white capitalize">
            {item.status}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display font-semibold text-rose-950 leading-snug">{item.title}</h3>
          <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-xs text-rose-600 border border-rose-100">
            {item.category}
          </span>
        </div>
        {item.description && (
          <p className="line-clamp-2 text-sm text-rose-500">{item.description}</p>
        )}
        <div className="mt-auto space-y-1.5 pt-2 text-xs text-rose-400">
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" aria-hidden /> {item.location_name}
          </p>
          <p className="flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden />
            {formatDate(item.incident_date)}
            {item.incident_time !== 'unknown' && ` · ${item.incident_time}`}
          </p>
          {ownerName && (
            <p className="flex items-center gap-1.5">
              <User className="h-3.5 w-3.5" aria-hidden /> {ownerName}
              {isOwner && <span className="font-semibold text-rose-600">(you)</span>}
            </p>
          )}
        </div>
        {onOpen && (
          <button
            onClick={() => onOpen(item)}
            className="mt-2 w-full rounded-full border border-rose-200 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 transition-colors"
          >
            View details
          </button>
        )}
      </div>
    </article>
  );
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
