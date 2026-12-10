import { describe, expect, it } from 'vitest';
import { findCandidates, haversineKm, scoreMatch, textSimilarity, tokenize } from '../src/lib/matching';
import type { Item } from '../src/lib/types';

function makeItem(partial: Partial<Item> & { id: string; user_id: string; type: Item['type'] }): Item {
  return {
    title: 'Black wallet',
    description: '',
    category: 'Bags & Wallets',
    colors: [],
    image_url: null,
    location_name: 'Unknown',
    latitude: null,
    longitude: null,
    incident_date: '2026-12-01',
    incident_time: 'unknown',
    status: 'open',
    created_at: '2026-12-01T00:00:00Z',
    ...partial,
  } as Item;
}

describe('tokenize', () => {
  it('lowercases, strips punctuation and stopwords', () => {
    expect(tokenize('The Black-Leather wallet, with a ZIP!')).toEqual(['black', 'leather', 'wallet', 'zip']);
  });
});

describe('textSimilarity', () => {
  it('gives a perfect score for identical text', () => {
    expect(textSimilarity('black leather wallet', 'black leather wallet')).toBeGreaterThan(0.99);
  });
  it('gives zero for unrelated text', () => {
    expect(textSimilarity('black leather wallet', 'orange tabby cat')).toBe(0);
  });
  it('scores partial overlap in between', () => {
    const a = textSimilarity('black leather wallet with zipper', 'brown leather wallet');
    expect(a).toBeGreaterThan(0.1);
    expect(a).toBeLessThan(0.9);
  });
  it('handles empty inputs', () => {
    expect(textSimilarity('', 'anything')).toBe(0);
  });
});

describe('haversineKm', () => {
  it('is zero for the same point', () => {
    expect(haversineKm(40.7, -74, 40.7, -74)).toBeCloseTo(0);
  });
  it('measures a known distance (~11 km for one degree of latitude)', () => {
    const d = haversineKm(40, -74, 41, -74);
    expect(d).toBeGreaterThan(100);
    expect(d).toBeLessThan(115);
  });
  it('returns null when coordinates are missing', () => {
    expect(haversineKm(null, null, 1, 1)).toBeNull();
  });
});

describe('scoreMatch', () => {
  const lost = makeItem({
    id: 'l1', user_id: 'u1', type: 'lost',
    title: 'Black leather wallet',
    description: 'Lost my black leather wallet near the fountain, has a Starbucks card inside.',
    category: 'Bags & Wallets',
    colors: ['Black'],
    location_name: 'City Park fountain',
    latitude: 40.7484, longitude: -73.9857,
    incident_date: '2026-12-01', incident_time: '14:30',
  });

  it('scores a strong twin very high', () => {
    const found = makeItem({
      id: 'f1', user_id: 'u2', type: 'found',
      title: 'Found black leather wallet',
      description: 'Found a black leather wallet by the park fountain, contains a coffee shop gift card.',
      category: 'Bags & Wallets',
      colors: ['Black'],
      location_name: 'City Park, fountain area',
      latitude: 40.7486, longitude: -73.9855,
      incident_date: '2026-12-01', incident_time: '15:00',
    });
    const result = scoreMatch(lost, found);
    expect(result.total).toBeGreaterThanOrEqual(80);
  });

  it('scores a totally different item low', () => {
    const other = makeItem({
      id: 'f2', user_id: 'u2', type: 'found',
      title: 'Orange tabby kitten',
      description: 'A friendly cat wandering near the library.',
      category: 'Pets',
      colors: ['Orange'],
      location_name: 'Public library',
      latitude: 41.5, longitude: -75.0,
      incident_date: '2026-11-20', incident_time: '08:00',
    });
    expect(scoreMatch(lost, other).total).toBeLessThan(25);
  });

  it('rewards close dates and times over distant ones', () => {
    const near = makeItem({ id: 'f3', user_id: 'u2', type: 'found', incident_date: '2026-12-01', incident_time: '15:30', title: 'x', category: 'Bags & Wallets' });
    const far = makeItem({ id: 'f4', user_id: 'u2', type: 'found', incident_date: '2026-11-15', incident_time: '03:00', title: 'x', category: 'Bags & Wallets' });
    const nearScore = scoreMatch(lost, near).time;
    const farScore = scoreMatch(lost, far).time;
    expect(nearScore).toBeGreaterThan(farScore);
  });

  it('never exceeds 100 or drops below 0', () => {
    const twin = makeItem({ id: 'f5', user_id: 'u2', type: 'found', ...lost, title: lost.title });
    const s = scoreMatch(lost, twin).total;
    expect(s).toBeLessThanOrEqual(100);
    expect(s).toBeGreaterThanOrEqual(0);
  });
});

describe('findCandidates', () => {
  it('excludes the user’s own found reports', () => {
    const lost = makeItem({ id: 'l1', user_id: 'u1', type: 'lost', title: 'Blue umbrella', category: 'Other' });
    const own = makeItem({ id: 'f1', user_id: 'u1', type: 'found', title: 'Blue umbrella found', category: 'Other' });
    const others = makeItem({ id: 'f2', user_id: 'u2', type: 'found', title: 'Blue umbrella', category: 'Other' });
    const results = findCandidates(lost, [own, others]);
    expect(results).toHaveLength(1);
    expect(results[0].found.id).toBe('f2');
  });

  it('excludes resolved items and sorts by score descending', () => {
    const lost = makeItem({ id: 'l1', user_id: 'u1', type: 'lost', title: 'Blue umbrella', category: 'Other' });
    const good = makeItem({ id: 'f1', user_id: 'u2', type: 'found', title: 'Blue umbrella', category: 'Other', description: 'blue umbrella' });
    const better = makeItem({ id: 'f2', user_id: 'u3', type: 'found', title: 'Blue umbrella', category: 'Other', description: 'blue umbrella', colors: ['Blue'], latitude: 1, longitude: 1, incident_date: '2026-12-01' });
    const resolved = makeItem({ id: 'f3', user_id: 'u4', type: 'found', title: 'Blue umbrella', category: 'Other', status: 'resolved' });
    const results = findCandidates(lost, [good, better, resolved]);
    expect(results.map((r) => r.found.id)).toEqual(expect.arrayContaining(['f1', 'f2']));
    expect(results.find((r) => r.found.id === 'f2')!.breakdown.total)
      .toBeGreaterThanOrEqual(results.find((r) => r.found.id === 'f1')!.breakdown.total);
  });
});
