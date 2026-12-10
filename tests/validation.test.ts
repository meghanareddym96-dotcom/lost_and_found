import { describe, expect, it } from 'vitest';
import {
  escapeRegex, sanitizeText, validateDisplayName, validateEmail,
  validateItem, validatePassword,
} from '../src/lib/validation';

describe('validateEmail', () => {
  it('accepts normal addresses', () => {
    expect(validateEmail('jamie@example.com')).toBeNull();
  });
  it('rejects malformed addresses', () => {
    expect(validateEmail('nope')).toBeTruthy();
    expect(validateEmail('a@b')).toBeTruthy();
    expect(validateEmail('')).toBeTruthy();
  });
});

describe('validatePassword', () => {
  it('requires length, letters and numbers', () => {
    expect(validatePassword('short1')).toBeTruthy();
    expect(validatePassword('nonumbershere')).toBeTruthy();
    expect(validatePassword('12345678')).toBeTruthy();
    expect(validatePassword('goodpass1')).toBeNull();
  });
});

describe('validateDisplayName', () => {
  it('rejects blank and over-long names', () => {
    expect(validateDisplayName('   ')).toBeTruthy();
    expect(validateDisplayName('x'.repeat(61))).toBeTruthy();
    expect(validateDisplayName('Jamie')).toBeNull();
  });
});

describe('validateItem', () => {
  const base = {
    title: 'Black wallet',
    description: 'ok',
    category: 'Bags & Wallets',
    location_name: 'Park',
    incident_date: new Date().toISOString().slice(0, 10),
    incident_time: '14:00',
    latitude: 1,
    longitude: 2,
    colors: [],
  };

  it('accepts a valid draft', () => {
    expect(validateItem(base)).toEqual({});
  });

  it('rejects short titles and missing category/location/date', () => {
    const errors = validateItem({ ...base, title: 'ab', category: '', location_name: '', incident_date: '' });
    expect(errors.title).toBeTruthy();
    expect(errors.category).toBeTruthy();
    expect(errors.location_name).toBeTruthy();
    expect(errors.incident_date).toBeTruthy();
  });

  it('rejects future dates', () => {
    const future = new Date();
    future.setDate(future.getDate() + 5);
    const errors = validateItem({ ...base, incident_date: future.toISOString().slice(0, 10) });
    expect(errors.incident_date).toBeTruthy();
  });

  it('rejects a pin with only one coordinate', () => {
    const errors = validateItem({ ...base, longitude: null });
    expect(errors.location).toBeTruthy();
  });

  it('rejects out-of-range coordinates', () => {
    expect(validateItem({ ...base, latitude: 99 }).location).toBeTruthy();
    expect(validateItem({ ...base, longitude: -200 }).location).toBeTruthy();
  });
});

describe('sanitizeText', () => {
  it('collapses whitespace, trims and truncates', () => {
    expect(sanitizeText('  hello   world  ', 10)).toBe('hello worl');
  });
});

describe('escapeRegex', () => {
  it('escapes metacharacters', () => {
    expect(escapeRegex('a.b*c')).toBe('a\\.b\\*c');
  });
});
