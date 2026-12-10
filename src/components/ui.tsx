import { HeartCrack, Loader2 } from 'lucide-react';

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-rose-400" role="status">
      <Loader2 className="w-8 h-8 animate-spin" />
      <span className="text-sm">{label}…</span>
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="text-center py-14 px-6">
      <HeartCrack className="w-10 h-10 mx-auto text-rose-300 mb-3" aria-hidden />
      <p className="font-display font-semibold text-rose-950">{title}</p>
      {hint && <p className="text-sm text-rose-400 mt-1">{hint}</p>}
    </div>
  );
}

export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800"
    >
      <span>{message}</span>
      {onDismiss && (
        <button onClick={onDismiss} className="text-red-500 hover:text-red-700 font-medium shrink-0" aria-label="Dismiss error">
          Dismiss
        </button>
      )}
    </div>
  );
}

const TONES: Record<string, string> = {
  high: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  medium: 'bg-amber-100 text-amber-800 border-amber-200',
  low: 'bg-rose-100 text-rose-700 border-rose-200',
};

export function ScoreBadge({ score }: { score: number }) {
  const tone = score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]}`}>
      {score}% match
    </span>
  );
}
