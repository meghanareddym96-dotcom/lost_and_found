import { useMemo } from 'react';
import { Bell, ClipboardList, HandHeart, PackageSearch, TrendingUp } from 'lucide-react';
import type { Item, Match, Notification } from '../lib/types';
import { ItemCard, formatDate } from './ItemCard';
import { ScoreBadge } from './ui';

interface DashboardProps {
  items: Item[];
  myItems: Item[];
  matches: Match[];
  notifications: Notification[];
  myName: string;
  onNavigate: (tab: 'items' | 'reports' | 'matches' | 'notifications') => void;
  onOpenItem: (item: Item) => void;
}

export function Dashboard({ items, myItems, matches, notifications, myName, onNavigate, onOpenItem }: DashboardProps) {
  const lostCount = items.filter((i) => i.type === 'lost' && i.status !== 'resolved').length;
  const foundCount = items.filter((i) => i.type === 'found' && i.status !== 'resolved').length;
  const recoveredCount = items.filter((i) => i.status === 'resolved').length;
  const unread = notifications.filter((n) => !n.read).length;
  const myMatches = matches.filter((m) =>
    myItems.some((i) => i.id === m.lost_item_id || i.id === m.found_item_id),
  );

  const recentItems = useMemo(() => items.slice(0, 4), [items]);
  const topMatches = useMemo(
    () =>
      myMatches
        .filter((m) => m.status === 'pending' || m.status === 'claimed')
        .sort((a, b) => b.score - a.score)
        .slice(0, 3),
    [myMatches],
  );

  return (
    <div className="space-y-8" aria-label="Dashboard">
      <div className="rounded-3xl bg-gradient-to-br from-rose-200 via-pink-100 to-rose-100 border border-rose-200 p-6 sm:p-8 shadow-soft">
        <p className="text-sm font-medium text-rose-500">Welcome back,</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-rose-950 mt-1">{myName}</h1>
        <p className="mt-2 max-w-lg text-rose-600">
          {lostCount + foundCount > 0
            ? 'New items are being reported by the community. Check your matches for promising news.'
            : 'Report something you lost — or something you found — and our matching engine will look for pairs.'}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            onClick={() => onNavigate('items')}
            className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-soft hover:bg-rose-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2"
          >
            <PackageSearch className="h-4 w-4" aria-hidden /> Browse items
          </button>
          {unread > 0 && (
            <button
              onClick={() => onNavigate('notifications')}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-rose-700 border border-rose-200 hover:bg-rose-50 transition-colors"
            >
              <Bell className="h-4 w-4" aria-hidden /> {unread} new notification{unread > 1 ? 's' : ''}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" role="list" aria-label="Platform statistics">
        <StatCard icon={ClipboardList} label="Lost items" value={lostCount} tone="bg-rose-100 text-rose-600" />
        <StatCard icon={HandHeart} label="Found items" value={foundCount} tone="bg-emerald-100 text-emerald-600" />
        <StatCard icon={TrendingUp} label="Active matches" value={myMatches.length} tone="bg-amber-100 text-amber-600" />
        <StatCard icon={Bell} label="Items recovered" value={recoveredCount} tone="bg-sky-100 text-sky-600" />
      </div>

      {topMatches.length > 0 && (
        <section aria-label="Your top matches">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-rose-950">Your top matches</h2>
            <button onClick={() => onNavigate('matches')} className="text-sm font-semibold text-rose-500 hover:text-rose-700 underline-offset-2 hover:underline">
              View all
            </button>
          </div>
          <ul className="space-y-3">
            {topMatches.map((m) => {
              const item = myItems.find((i) => i.id === m.lost_item_id || i.id === m.found_item_id);
              const counterpart = m.lost_item_id === item?.id ? m.found_item_id : m.lost_item_id;
              const other = items.find((i) => i.id === counterpart);
              if (!item || !other) return null;
              return (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-rose-100 bg-white px-4 py-3 shadow-soft"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-rose-950">
                      {item.title} <span className="text-rose-300">↔</span> {other.title}
                    </p>
                    <p className="text-xs text-rose-400 capitalize">{m.status} · {formatDate(other.incident_date)}</p>
                  </div>
                  <ScoreBadge score={Math.round(Number(m.score))} />
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-label="Recently reported items">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-rose-950">Latest reports</h2>
          <button onClick={() => onNavigate('items')} className="text-sm font-semibold text-rose-500 hover:text-rose-700 underline-offset-2 hover:underline">
            View all
          </button>
        </div>
        {recentItems.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-rose-200 bg-white/60 px-4 py-8 text-center text-rose-400">
            Nothing reported yet. Be the first to post.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentItems.map((item) => (
              <ItemCard key={item.id} item={item} onOpen={onOpenItem} isOwner={item.user_id === myItems[0]?.user_id && myItems.some((i) => i.id === item.id)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({
  icon: Icon, label, value, tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div role="listitem" className="flex items-center gap-3 rounded-2xl border border-rose-100 bg-white p-4 shadow-soft">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`} aria-hidden>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-2xl font-bold tabular-nums text-rose-950">{value}</p>
        <p className="text-xs text-rose-400">{label}</p>
      </div>
    </div>
  );
}
