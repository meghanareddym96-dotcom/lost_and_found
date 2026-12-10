export type ValidationError = string | null;

export function validateEmail(email: string): ValidationError {
  if (!email.trim()) return 'Email is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return 'Enter a valid email address.';
  return null;
}

export function validatePassword(password: string): ValidationError {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include letters and numbers.';
  }
  return null;
}

export function validateDisplayName(name: string): ValidationError {
  if (!name.trim()) return 'Please tell us your name.';
  if (name.trim().length > 60) return 'Name is too long (max 60 characters).';
  return null;
}

export interface ItemDraft {
  title: string;
  description: string;
  category: string;
  location_name: string;
  incident_date: string;
  incident_time: string;
  latitude: number | null;
  longitude: number | null;
  colors: string[];
}

export function validateItem(draft: ItemDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (draft.title.trim().length < 3) errors.title = 'Title must be at least 3 characters.';
  if (draft.title.trim().length > 120) errors.title = 'Title is too long (max 120).';
  if (draft.description.length > 2000) errors.description = 'Description is too long (max 2000).';
  if (!draft.category) errors.category = 'Pick a category.';
  if (draft.location_name.trim().length < 2) errors.location_name = 'Where did this happen?';
  if (draft.location_name.trim().length > 160) errors.location_name = 'Location is too long.';
  if (!draft.incident_date) {
    errors.incident_date = 'Pick a date.';
  } else {
    const picked = new Date(draft.incident_date + 'T23:59:59');
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (picked > today) errors.incident_date = 'Date cannot be in the future.';
  }
  if (draft.incident_time !== 'unknown' && !/^\d{2}:\d{2}$/.test(draft.incident_time)) {
    errors.incident_time = 'Use a valid time or choose "Not sure".';
  }
  if ((draft.latitude != null) !== (draft.longitude != null)) {
    errors.location = 'Pin the location on the map.';
  }
  if (draft.latitude != null && (draft.latitude < -90 || draft.latitude > 90)) {
    errors.location = 'Invalid coordinates.';
  }
  if (draft.longitude != null && (draft.longitude < -180 || draft.longitude > 180)) {
    errors.location = 'Invalid coordinates.';
  }
  return errors;
}

export function sanitizeText(input: string, max: number): string {
  return input.replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Escape user text used inside a verification question regex. */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
