import { CalendarDays, Clock, MapPin, Palette, User } from 'lucide-react';
import type { Item } from '../lib/types';
import { formatDate } from './ItemCard';
import { Modal } from './Modal';
import { ScoreBadge } from './ui';

interface ItemDetailProps {
  item: Item | null;
  score?: number;
  ownerName?: string;
  isOwner: boolean;
  onClose: () => void;
  onEdit?: (item: Item) => void;
  onMarkRecovered?: (item: Item) => void;
}

export function ItemDetail({ item, score, ownerName, isOwner, onClose, onEdit, onMarkRecovered }: ItemDetailProps) {
  if (!item) return null;
  return (
    <Modal open={!!item} onClose={onClose} title={`${item.type === 'lost' ? 'Lost' : 'Found'}: ${item.title}`}>
      <div className="space-y-4">
        {item.image_url && (
          <img
            src={item.image_url}
            alt={`Photo of ${item.title}`}
            className="max-h-72 w-full rounded-2xl border border-rose-100 object-cover"
          />
        )}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-0.5 text-xs font-bold uppercase tracking-wide text-white ${
              item.type === 'lost' ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
          >
            {item.type}
          </span>
          <span className="rounded-full bg-rose-50 border border-rose-100 px-3 py-0.5 text-xs text-rose-600">
            {item.category}
          </span>
          {item.status !== 'open' && (
            <span className="rounded-full bg-rose-950/80 px-3 py-0.5 text-xs font-semibold text-white capitalize">
              {item.status}
            </span>
          )}
          {score != null && <ScoreBadge score={score} />}
        </div>

        {item.description && <p className="text-sm leading-relaxed text-rose-800">{item.description}</p>}

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <Detail icon={MapPin} label="Location" value={item.location_name} />
          <Detail icon={CalendarDays} label="Date" value={formatDate(item.incident_date)} />
          <Detail icon={Clock} label="Time" value={item.incident_time === 'unknown' ? 'Not sure' : item.incident_time} />
          <Detail icon={User} label={isOwner ? 'Reported by' : 'Contact'} value={isOwner ? 'You' : ownerName ?? 'Community member'} />
          {item.colors.length > 0 && (
            <Detail icon={Palette} label="Colors" value={item.colors.join(', ')} />
          )}
          {item.latitude != null && item.longitude != null && (
            <Detail
              icon={MapPin}
              label="Pinned coordinates"
              value={`${item.latitude.toFixed(5)}, ${item.longitude.toFixed(5)}`}
            />
          )}
        </dl>

        {isOwner && (
          <div className="flex flex-wrap gap-2 border-t border-rose-100 pt-4">
            {onEdit && (
              <button
                onClick={() => onEdit(item)}
                className="rounded-full border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 transition-colors"
              >
                Edit report
              </button>
            )}
            {onMarkRecovered && item.status !== 'resolved' && (
              <button
                onClick={() => onMarkRecovered(item)}
                className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                {item.type === 'lost' ? 'Mark recovered' : 'Mark returned'}
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

function Detail({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl bg-rose-50/60 px-3 py-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden />
      <div className="min-w-0">
        <dt className="text-xs text-rose-400">{label}</dt>
        <dd className="truncate text-rose-900">{value}</dd>
      </div>
    </div>
  );
}
