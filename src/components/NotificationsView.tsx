import { Bell } from 'lucide-react';
import type { Notification } from '../lib/types';
import { EmptyState } from './ui';

interface NotificationsViewProps {
  notifications: Notification[];
  onMarkRead: (id: string) => void;
}

export function NotificationsView({ notifications, onMarkRead }: NotificationsViewProps) {
  if (notifications.length === 0) {
    return <EmptyState title="No notifications" hint="You'll hear from us when a match is found." />;
  }

  return (
    <ul className="space-y-3" aria-label="Notifications">
      {notifications.map((n) => (
        <li
          key={n.id}
          className={`flex items-start gap-3 rounded-2xl border p-4 transition-colors ${
            n.read ? 'border-rose-100 bg-white/60' : 'border-rose-200 bg-white shadow-soft'
          }`}
        >
          <span
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              n.read ? 'bg-rose-50 text-rose-300' : 'bg-rose-100 text-rose-600'
            }`}
            aria-hidden
          >
            <Bell className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className={`text-sm ${n.read ? 'text-rose-500' : 'font-semibold text-rose-950'}`}>{n.title}</p>
            <p className="mt-0.5 text-sm text-rose-500">{n.body}</p>
            <p className="mt-1 text-xs text-rose-300">
              {new Date(n.created_at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
          {!n.read && (
            <button
              onClick={() => onMarkRead(n.id)}
              className="shrink-0 rounded-full border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
            >
              Mark read
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
