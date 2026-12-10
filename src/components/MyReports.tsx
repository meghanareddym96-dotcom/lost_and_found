import { useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Trash2, XCircle } from 'lucide-react';
import type { Item, Match } from '../lib/types';
import { ItemCard, formatDate } from './ItemCard';
import { EmptyState, ErrorBanner, ScoreBadge } from './ui';

interface MyReportsProps {
  myItems: Item[];
  allItems: Item[];
  matches: Match[];
  onOpenItem: (item: Item) => void;
  onEditItem: (item: Item) => void;
  onDeleteItem: (item: Item) => void;
  onMarkRecovered: (item: Item) => void;
}

export function MyReports({ myItems, allItems, matches, onOpenItem, onEditItem, onDeleteItem, onMarkRecovered }: MyReportsProps) {
  const [error, setError] = useState('');

  const openMatches = useMemo(
    () => matches.filter((m) => myItems.some((i) => i.id === m.lost_item_id || i.id === m.found_item_id)),
    [matches, myItems],
  );

  if (myItems.length === 0) {
    return <EmptyState title="You haven't reported anything yet" hint="Use the Report button to add a lost or found item." />;
  }

  return (
    <div className="space-y-4" aria-label="My reports">
      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      <ul className="space-y-4">
        {myItems.map((item) => {
          const itemMatches = openMatches.filter(
            (m) => m.lost_item_id === item.id || m.found_item_id === item.id,
          );
          return (
            <li key={item.id} className="rounded-3xl border border-rose-100 bg-white p-4 shadow-soft">
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="sm:w-56 shrink-0">
                  <ItemCard item={item} onOpen={onOpenItem} isOwner />
                </div>
                <div className="flex-1 min-w-0 space-y-3">
                  <div>
                    <h3 className="font-display font-semibold text-rose-950">{item.title}</h3>
                    <p className="text-xs text-rose-400">
                      Reported {formatDate(item.incident_date)} · {item.location_name}
                    </p>
                  </div>

                  {itemMatches.length > 0 ? (
                    <div>
                      <p className="mb-1.5 text-sm font-medium text-rose-900">
                        {itemMatches.length} possible match{itemMatches.length > 1 ? 'es' : ''}
                      </p>
                      <ul className="space-y-1.5">
                        {itemMatches.slice(0, 3).map((m) => {
                          const otherId = m.lost_item_id === item.id ? m.found_item_id : m.lost_item_id;
                          const other = allItems.find((i) => i.id === otherId);
                          return (
                            <li key={m.id} className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 px-3 py-1.5 text-sm">
                              <span className="truncate text-rose-800">{other?.title ?? 'Item'}</span>
                              <span className="flex items-center gap-2 shrink-0">
                                <span className="text-xs capitalize text-rose-500">{m.status}</span>
                                <ScoreBadge score={Math.round(Number(m.score))} />
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-sm text-rose-400">No matches yet — the engine scans every new report.</p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => onEditItem(item)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 px-3.5 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden /> Edit
                    </button>
                    {item.status !== 'resolved' && (
                      <button
                        onClick={() => onMarkRecovered(item)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100 transition-colors"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                        {item.type === 'lost' ? 'Mark recovered' : 'Mark returned'}
                      </button>
                    )}
                    <button
                      onClick={() => onDeleteItem(item)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3.5 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                    </button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function MatchActions({
  match,
  isLostOwner,
  onClaim,
  onResolve,
  counterpart,
}: {
  match: Match;
  isLostOwner: boolean;
  onClaim: (answer: string) => void;
  onResolve: (status: 'confirmed' | 'rejected') => void;
  counterpart: Item | undefined;
}) {
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');

  if (match.status === 'pending' && isLostOwner) {
    return (
      <div className="space-y-2">
        <label className="block text-sm font-medium text-rose-900">
          Ownership verification
          <span className="mt-1 block text-xs font-normal text-rose-400">
            Describe a detail only the owner would know ({counterpart ? `something about "${counterpart.title}"` : 'the item'}) — the finder will check it.
          </span>
        </label>
        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          maxLength={500}
          rows={2}
          className="w-full rounded-2xl border border-rose-200 bg-rose-50/50 px-4 py-2 text-rose-950 placeholder-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-300"
          placeholder="e.g. There's a Starbucks gift card in the front pocket."
          aria-label="Ownership verification answer"
        />
        {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
        <button
          onClick={() => {
            if (answer.trim().length < 5) {
              setError('Please write at least a few words.');
              return;
            }
            onClaim(answer.trim());
          }}
          className="rounded-full bg-rose-500 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-600 transition-colors"
        >
          Claim this match
        </button>
      </div>
    );
  }

  if (match.status === 'pending' && !isLostOwner) {
    return <p className="text-sm text-rose-400">Waiting for the owner to claim this match.</p>;
  }

  if (match.status === 'claimed') {
    if (!isLostOwner) {
      return (
        <div className="space-y-2">
          <div className="rounded-2xl bg-rose-50 border border-rose-100 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-400 mb-1">Verification answer</p>
            <p className="text-sm text-rose-900">“{match.verification_answer}”</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onResolve('confirmed')}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 transition-colors"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden /> Correct — hand it over
            </button>
            <button
              onClick={() => onResolve('rejected')}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
            >
              <XCircle className="h-4 w-4" aria-hidden /> Not the owner
            </button>
          </div>
        </div>
      );
    }
    return <p className="text-sm text-amber-600">Your claim is waiting for the finder to verify your answer.</p>;
  }

  if (match.status === 'confirmed') {
    return (
      <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600">
        <CheckCircle2 className="h-4 w-4" aria-hidden /> Verified — item recovery arranged
      </p>
    );
  }

  return <p className="text-sm text-rose-400">This match was declined.</p>;
}
