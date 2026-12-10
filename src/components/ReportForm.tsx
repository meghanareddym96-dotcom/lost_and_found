import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ImagePlus, MapPin, Trash2 } from 'lucide-react';
import { CATEGORIES, COLOR_OPTIONS, type Item, type ItemType } from '../lib/types';
import { sanitizeText, validateItem, type ItemDraft } from '../lib/validation';
import { processImage } from '../lib/image';
import { LocationPicker } from './LocationPicker';
import { ErrorBanner } from './ui';

const EMPTY: ItemDraft = {
  title: '',
  description: '',
  category: '',
  location_name: '',
  incident_date: new Date().toISOString().slice(0, 10),
  incident_time: 'unknown',
  latitude: null,
  longitude: null,
  colors: [],
};

interface ReportFormProps {
  type: ItemType;
  existing?: Item | null;
  onSubmit: (draft: ItemDraft, photo: File | null, itemIdForPhoto?: string) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

export function ReportForm({ type, existing, onSubmit, onCancel, submitLabel }: ReportFormProps) {
  const isLost = type === 'lost';
  const [draft, setDraft] = useState<ItemDraft>(() =>
    existing
      ? {
          title: existing.title,
          description: existing.description,
          category: existing.category,
          location_name: existing.location_name,
          incident_date: existing.incident_date,
          incident_time: existing.incident_time,
          latitude: existing.latitude,
          longitude: existing.longitude,
          colors: existing.colors,
        }
      : EMPTY,
  );
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(existing?.image_url ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (photoPreview?.startsWith('blob:')) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  function set<K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function pickPhoto(file: File | null) {
    if (photoPreview?.startsWith('blob:')) URL.revokeObjectURL(photoPreview);
    if (!file) {
      setPhoto(null);
      setPhotoPreview(null);
      return;
    }
    if (!file.type.startsWith('image/')) {
      setErrors((e) => ({ ...e, photo: 'Please choose an image file.' }));
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setErrors((e) => ({ ...e, photo: 'Image is too large (max 20 MB).' }));
      return;
    }
    setErrors((e) => ({ ...e, photo: '' }));
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError('');
    const cleaned: ItemDraft = {
      ...draft,
      title: sanitizeText(draft.title, 120),
      description: draft.description.trim().slice(0, 2000),
      location_name: sanitizeText(draft.location_name, 160),
    };
    const errs = validateItem(cleaned);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setBusy(true);
    try {
      await onSubmit(cleaned, photo);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not save your report.');
    } finally {
      setBusy(false);
    }
  }

  const heading = existing
    ? 'Edit report'
    : isLost
      ? 'Report a lost item'
      : 'Report a found item';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5" aria-label={heading}>
      {serverError && <ErrorBanner message={serverError} onDismiss={() => setServerError('')} />}

      <div>
        <span className="mb-1.5 block text-sm font-medium text-rose-900">What happened?</span>
        <div className="flex rounded-full bg-rose-100 p-1 w-fit" role="radiogroup" aria-label="Report type">
          {(['lost', 'found'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={t === type}
              disabled={!!existing}
              onClick={() => t !== type && onCancel()}
              className={`rounded-full px-5 py-1.5 text-sm font-semibold transition-all ${
                t === type ? 'bg-white text-rose-800 shadow' : 'text-rose-500 hover:text-rose-700 disabled:opacity-50'
              }`}
            >
              {t === 'lost' ? 'I lost something' : 'I found something'}
            </button>
          ))}
        </div>
      </div>

      <LabeledField label="Title" error={errors.title} required>
        <input
          type="text"
          value={draft.title}
          onChange={(e) => set('title', e.target.value)}
          className={inputCls(!!errors.title)}
          placeholder={isLost ? 'Black leather wallet' : 'Gray backpack'}
          maxLength={120}
          required
        />
      </LabeledField>

      <LabeledField label="Category" error={errors.category} required>
        <select
          value={draft.category}
          onChange={(e) => set('category', e.target.value)}
          className={inputCls(!!errors.category)}
          required
        >
          <option value="">Choose a category…</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </LabeledField>

      <LabeledField label="Colors" hint="Pick every color that appears on the item">
        <div className="flex flex-wrap gap-2">
          {COLOR_OPTIONS.map((c) => {
            const active = draft.colors.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  set('colors', active ? draft.colors.filter((x) => x !== c) : [...draft.colors, c])
                }
                className={`rounded-full px-3 py-1 text-sm border transition-colors ${
                  active
                    ? 'bg-rose-500 border-rose-500 text-white'
                    : 'bg-white border-rose-200 text-rose-700 hover:bg-rose-50'
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
      </LabeledField>

      <LabeledField label="Description" error={errors.description} hint="Distinctive details improve matching: scratches, stickers, contents…">
        <textarea
          value={draft.description}
          onChange={(e) => set('description', e.target.value)}
          className={`${inputCls(false)} min-h-24 resize-y`}
          maxLength={2000}
          placeholder={isLost ? 'It has a small tear on the left pocket and a blue keychain loop.' : 'Found near the fountain, contains some documents.'}
        />
        <span className="mt-1 block text-right text-xs text-rose-300">{draft.description.length}/2000</span>
      </LabeledField>

      <LabeledField label="Where" error={errors.location_name || errors.location} required>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-rose-300" aria-hidden />
          <input
            type="text"
            value={draft.location_name}
            onChange={(e) => set('location_name', e.target.value)}
            className={`${inputCls(!!errors.location_name)} pl-10`}
            placeholder="Riverside Park, north entrance"
            maxLength={160}
            required
          />
        </div>
      </LabeledField>

      <LabeledField label="Pin on map" hint="Helps others search the area">
        <LocationPicker
          latitude={draft.latitude}
          longitude={draft.longitude}
          onChange={(lat, lng) => {
            set('latitude', lat);
            set('longitude', lng);
          }}
        />
      </LabeledField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <LabeledField label="Date" error={errors.incident_date} required>
          <input
            type="date"
            value={draft.incident_date}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => set('incident_date', e.target.value)}
            className={inputCls(!!errors.incident_date)}
            required
          />
        </LabeledField>
        <LabeledField label="Time" error={errors.incident_time}>
          <input
            type="time"
            value={draft.incident_time === 'unknown' ? '' : draft.incident_time}
            onChange={(e) => set('incident_time', e.target.value || 'unknown')}
            className={inputCls(!!errors.incident_time)}
            aria-label="Time of incident, leave empty if unsure"
          />
        </LabeledField>
      </div>

      <LabeledField label="Photo" error={errors.photo}>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => pickPhoto(e.target.files?.[0] ?? null)}
        />
        {photoPreview ? (
          <div className="relative w-fit">
            <img
              src={photoPreview}
              alt="Preview of the item photo"
              className="h-36 rounded-2xl border border-rose-200 object-cover"
            />
            <button
              type="button"
              onClick={() => {
                pickPhoto(null);
                if (fileRef.current) fileRef.current.value = '';
              }}
              className="absolute -top-2 -right-2 rounded-full bg-white p-1.5 text-rose-500 shadow border border-rose-200 hover:bg-rose-50"
              aria-label="Remove photo"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50/50 px-4 py-6 text-rose-500 hover:border-rose-300 hover:bg-rose-50 transition-colors"
          >
            <ImagePlus className="h-6 w-6" aria-hidden />
            <span className="text-sm font-medium">Add a photo (recommended)</span>
            <span className="text-xs text-rose-300">JPG or PNG, up to 20 MB — resized automatically</span>
          </button>
        )}
      </LabeledField>

      <div className="flex gap-3 pt-2">
        <button
          type="submit"
          disabled={busy}
          className="flex-1 rounded-full bg-rose-500 py-3 font-semibold text-white shadow-soft hover:bg-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 disabled:opacity-60 transition-colors"
        >
          {busy ? 'Saving…' : submitLabel ?? (existing ? 'Save changes' : 'Submit report')}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-rose-200 px-6 py-3 font-semibold text-rose-700 hover:bg-rose-50 transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function inputCls(hasError: boolean): string {
  return `w-full rounded-2xl border px-4 py-2.5 text-rose-950 placeholder-rose-300 bg-rose-50/50 focus:outline-none focus:ring-2 transition-shadow ${
    hasError ? 'border-red-300 focus:ring-red-300' : 'border-rose-200 focus:ring-rose-300'
  }`;
}

function LabeledField({
  label, error, hint, required, children,
}: {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className="mb-1.5 flex items-baseline gap-2">
        <span className="text-sm font-medium text-rose-900">
          {label}
          {required && <span className="text-rose-400"> *</span>}
        </span>
        {hint && <span className="text-xs text-rose-300">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-600" role="alert">{error}</span>}
    </div>
  );
}
