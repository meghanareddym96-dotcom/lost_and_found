import type { Item } from './types';

// Deterministic, explainable matching: weighted similarity across every signal
// the user provides. Scores are 0-100.

const W_CATEGORY = 30;
const W_COLORS = 20;
const W_TEXT = 25;
const W_LOCATION = 15;
const W_TIME = 10;

export interface ScoreBreakdown {
  total: number;
  category: number;
  colors: number;
  text: number;
  location: number;
  time: number;
}

const WORD_STOP = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'with', 'my',
  'i', 'was', 'is', 'it', 'for', 'from', 'near', 'this', 'that', 'there',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !WORD_STOP.has(w));
}

/** Inverse-frequency weighted token overlap (soft TF-IDF over two documents). */
export function textSimilarity(a: string, b: string): number {
  const ta = tokenize(a);
  const tb = tokenize(b);
  if (ta.length === 0 || tb.length === 0) return 0;
  const setA = new Set(ta);
  const setB = new Set(tb);
  const common = new Set([...setA].filter((w) => setB.has(w)));
  if (common.size === 0) return 0;
  // weight longer (more distinctive) words higher than short generic ones
  const idf = (w: string) => 1 + w.length / 8;
  let overlap = 0;
  common.forEach((w) => {
    overlap += idf(w);
  });
  const norm = Math.sqrt(
    [...setA].reduce((s, w) => s + idf(w), 0) * [...setB].reduce((s, w) => s + idf(w), 0),
  );
  return Math.min(1, overlap / Math.max(norm, 1e-6));
}

function categoryScore(a: Item, b: Item): number {
  return a.category.toLowerCase() === b.category.toLowerCase() ? 1 : 0;
}

function colorScore(a: Item, b: Item): number {
  const ca = a.colors.map((c) => c.toLowerCase());
  const cb = b.colors.map((c) => c.toLowerCase());
  if (ca.length === 0 || cb.length === 0) return 0.5; // unknown, neutral
  const shared = ca.filter((c) => cb.includes(c)).length;
  if (shared > 0) return Math.min(1, shared / Math.min(ca.length, cb.length) + 0.2);
  // near-match: e.g. "gray" vs "silver" handled by overlap failure -> low
  return 0.1;
}

/** Haversine distance in km. */
export function haversineKm(
  lat1: number | null, lng1: number | null,
  lat2: number | null, lng2: number | null,
): number | null {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function locationScore(a: Item, b: Item): number {
  const d = haversineKm(a.latitude, a.longitude, b.latitude, b.longitude);
  if (d == null) {
    // fall back to text similarity of location names
    return textSimilarity(a.location_name, b.location_name) * 0.8;
  }
  if (d <= 0.1) return 1;      // same spot
  if (d <= 1) return 0.85;
  if (d <= 5) return 0.6;
  if (d <= 20) return 0.35;
  if (d <= 100) return 0.15;
  return 0.05;
}

function timeScore(a: Item, b: Item): number {
  const dateDiff = Math.abs(
    (new Date(a.incident_date).getTime() - new Date(b.incident_date).getTime()) / 86_400_000,
  );
  if (dateDiff > 14) return 0.05;
  const datePart = dateDiff <= 1 ? 1 : dateDiff <= 3 ? 0.7 : dateDiff <= 7 ? 0.4 : 0.2;

  const ta = a.incident_time;
  const tb = b.incident_time;
  if (ta === 'unknown' || tb === 'unknown' || !ta || !tb) return datePart * 0.9;
  const mins = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
  };
  const ma = mins(ta);
  const mb = mins(tb);
  if (ma == null || mb == null) return datePart * 0.9;
  const diff = Math.abs(ma - mb);
  const hoursDiff = Math.min(diff, 24 * 60 - diff) / 60;
  const timePart = hoursDiff <= 2 ? 1 : hoursDiff <= 6 ? 0.7 : hoursDiff <= 12 ? 0.4 : 0.15;
  return datePart * 0.6 + timePart * 0.4;
}

export function scoreMatch(lost: Item, found: Item): ScoreBreakdown {
  const category = categoryScore(lost, found);
  const colors = colorScore(lost, found);
  const text = Math.max(
    textSimilarity(lost.title + ' ' + lost.description, found.title + ' ' + found.description),
    textSimilarity(lost.title, found.title) * 0.95,
  );
  const location = locationScore(lost, found);
  const time = timeScore(lost, found);
  const total = Math.round(
    (category * W_CATEGORY + colors * W_COLORS + text * W_TEXT + location * W_LOCATION + time * W_TIME) /
      (W_CATEGORY + W_COLORS + W_TEXT + W_LOCATION + W_TIME) *
      100,
  );
  return { total, category, colors, text, location, time };
}

/** Candidates for a lost item: score it against all found items of other users. */
export function findCandidates(lost: Item, foundItems: Item[], minScore = 15): { found: Item; breakdown: ScoreBreakdown }[] {
  return foundItems
    .filter((f) => f.user_id !== lost.user_id && f.status !== 'resolved')
    .map((f) => ({ found: f, breakdown: scoreMatch(lost, f) }))
    .filter((c) => c.breakdown.total >= minScore)
    .sort((a, b) => b.breakdown.total - a.breakdown.total);
}
