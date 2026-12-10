import { useMemo } from 'react';
import type { Item, Match } from '../lib/types';
import { formatDate } from './ItemCard';
import { MatchActions } from './MyReports';
import { EmptyState, ScoreBadge } from './ui';

interface MatchesViewProps {
  myItems: Item[];
  allItems: Item[];
  matches: Match[];
  currentUserId: string;
  onClaim: (matchId: string, answer: string) => void;
  onResolve: (matchId: string, status: 'confirmed' | 'rejected') => void;
}

export function MatchesView({ myItems, allItems, matches, currentUserId, onClaim, onResolve }: MatchesViewProps) {
  const rows = useMemo(() => {
    return matches
      .map((m) => {
        const lost = allItems.find((i) => i.id === m.lost_item_id);
        const found = allItems.find((i) => i.id === m.found_item_id);
        if (!lost || !found) return null;
        const mine = lost.user_id === currentUserId || found.user_id === currentUserId;
        if (!mine) return null;
        return { m, lost, found, isLostOwner: lost.user_id === currentUserId };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.m.score - a.m.score);
  }, [matches, allItems, currentUserId]);

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No matches yet"
        hint="When a lost report and a found report pair up, they appear here with a match score."
      />
    );
  }

  return (
    <ul className="space-y-4" aria-label="Item matches">
      {rows.map(({ m, lost, found, isLostOwner }) => (
        <li key={m.id} className="rounded-3xl border border-rose-100 bg-white p-4 sm:p-5 shadow-soft">
          <div className="flex flex-col gap-4 md:flex-row md:items-stretch">
            <div className="grid flex-1 grid-cols-1 sm:grid-cols-2 gap-3">
              <ItemSummary item={lost} label="Lost" />
              <ItemSummary item={found} label="Found" />
            </div>
            <div className="md:w-72 shrink-0 space-y-3 md:border-l md:border-rose-100 md:pl-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-rose-400">
                  Match strength
                </span>
                <ScoreBadge score={Math.round(Number(m.score))} />
              </div>
              <MatchActions
                match={m}
                isLostOwner={isLostOwner}
                counterpart={isLostOwner ? found : lost}
                onClaim={(answer) => onClaim(m.id, answer)}
                onResolve={(status) => onResolve(m.id, status)}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ItemSummary({ item, label }: { item: Item; label: string }) {
  return (
    <div className="flex gap-3 rounded-2xl bg-rose-50/60 p-3">
      {item.image_url ? (
        <img
          src={item.image_url}
          alt={`Photo of ${item.title}`}
          loading="lazy"
          className="h-16 w-16 shrink-0 rounded-xl border border-rose-100 object-cover"
        />
      ) : (
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-300 text-xs">
          No photo
        </div>
      )}
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wide text-rose-400">{label}</p>
        <p className="truncate font-semibold text-rose-950">{item.title}</p>
        <p className="text-xs text-rose-500">
          {item.location_name} · {formatDate(item.incident_date)}
          {item.incident_time !== 'unknown' && ` ${item.incident_time}`}
        </p>
        {item.colors.length > 0 && (
          <p className="mt-0.5 text-xs text-rose-400">Colors: {item.colors.join(', ')}</p>
        )}
      </div>
    </div>
  );
}
