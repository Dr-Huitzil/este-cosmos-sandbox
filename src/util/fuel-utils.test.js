import { describe, it, expect } from 'vitest';
import {
  isSafePhotoURL,
  parseLocalDate,
  calculateMPG,
  buildMpgMap,
  calculateAverageMPG,
  calculateHealth,
  sortFuelEntries,
} from './fuel-utils.jsx';

describe('isSafePhotoURL', () => {
  it('returns false for falsy values', () => {
    expect(isSafePhotoURL(null)).toBe(false);
    expect(isSafePhotoURL(undefined)).toBe(false);
    expect(isSafePhotoURL('')).toBe(false);
  });

  it('returns true for safe URLs (HTTPS, allowed domains)', () => {
    expect(isSafePhotoURL('https://something.google.com/photo.jpg')).toBe(true);
    expect(isSafePhotoURL('https://lh3.googleusercontent.com/a/some-id')).toBe(true);
    expect(isSafePhotoURL('https://api.googleapis.com/photo.jpg')).toBe(true);
    expect(isSafePhotoURL('https://avatars.githubusercontent.com/u/123')).toBe(true);
  });

  it('returns false for unsafe protocols (HTTP)', () => {
    expect(isSafePhotoURL('http://google.com/photo.jpg')).toBe(false);
    expect(isSafePhotoURL('http://lh3.googleusercontent.com/a/some-id')).toBe(false);
  });

  it('returns false for unsafe domains', () => {
    expect(isSafePhotoURL('https://example.com/photo.jpg')).toBe(false);
    expect(isSafePhotoURL('https://malicious-site.com/avatar')).toBe(false);
    // Domain should end with the allowed string, not just contain it
    expect(isSafePhotoURL('https://googleusercontent.com.malicious.com/a')).toBe(false);
  });

  it('returns false for malformed URL strings (error path)', () => {
    expect(isSafePhotoURL('not a url')).toBe(false);
    expect(isSafePhotoURL('://bad-url')).toBe(false);
    expect(isSafePhotoURL('http://')).toBe(false);
    expect(isSafePhotoURL('just a string')).toBe(false);
  });
});

describe('parseLocalDate', () => {
  it('parses YYYY-MM-DD in local timezone without shifting day', () => {
    const d = parseLocalDate('2024-03-15');
    expect(d.getFullYear()).toBe(2024);
    expect(d.getMonth()).toBe(2);
    expect(d.getDate()).toBe(15);
  });

  it('returns epoch for falsy or invalid input', () => {
    expect(parseLocalDate('').getTime()).toBe(0);
    expect(parseLocalDate(null).getTime()).toBe(0);
    expect(parseLocalDate('not-a-date').getTime()).toBe(0);
  });
});

describe('calculateMPG', () => {
  it('returns 0 for partial fill-ups', () => {
    expect(calculateMPG({ id: '2', odometer: 10300, fuelQuantity: 5, isFull: false, day: '2024-01-02' }, [])).toBe(0);
  });

  it('calculates MPG accurately including intermediate partial fill-ups and unsorted input', () => {
    const entries = [
      { id: '3', odometer: 10400, fuelQuantity: 10, isFull: true, day: '2024-01-01' },
      { id: '1', odometer: 10000, fuelQuantity: 12, isFull: true, day: '2024-01-01' },
      { id: '2', odometer: 10200, fuelQuantity: 6, isFull: false, day: '2024-01-01' },
    ];
    expect(calculateMPG(entries[0], entries)).toBe(25);
  });

  it('returns 0 when no previous full tank exists or distance <= 0', () => {
    const entries = [
      { id: '1', odometer: 10000, fuelQuantity: 10, isFull: false, day: '2024-01-01' },
      { id: '2', odometer: 10000, fuelQuantity: 10, isFull: true, day: '2024-01-02' },
    ];
    expect(calculateMPG(entries[1], entries)).toBe(0);
  });
});

describe('calculateAverageMPG', () => {
  it('returns "0" with fewer than two full fill-ups', () => {
    expect(calculateAverageMPG([])).toBe('0');
    expect(calculateAverageMPG([{ id: '1', odometer: 100, fuelQuantity: 10, isFull: true, day: '2024-01-01' }])).toBe('0');
  });

  it('averages full-to-full including partial fills in between', () => {
    const entries = [
      { id: '1', odometer: 10000, fuelQuantity: 10, isFull: true, day: '2024-01-01' },
      { id: '2', odometer: 10150, fuelQuantity: 5, isFull: false, day: '2024-01-02' },
      { id: '3', odometer: 10300, fuelQuantity: 5, isFull: true, day: '2024-01-03' },
    ];
    expect(calculateAverageMPG(entries)).toBe('30.0');
  });
});

describe('calculateHealth', () => {
  it('returns 100 when no matching service exists', () => {
    expect(calculateHealth([], 'Oil Change', 5000, [])).toBe(100);
  });

  it('clamps overdue maintenance health at 0', () => {
    const services = [{ serviceType: 'Oil Change', odometerReading: 10000 }];
    const fuel = [{ odometer: 16000 }];
    expect(calculateHealth(services, 'Oil Change', 5000, fuel)).toBe(0);
  });

  it('calculates remaining percentage linearly', () => {
    const services = [{ serviceType: 'Oil Change', odometerReading: 10000 }];
    const fuel = [{ odometer: 12500 }];
    expect(calculateHealth(services, 'Oil Change', 5000, fuel)).toBe(50);
  });
});

describe('sortFuelEntries', () => {
  it('sorts newest-first by local date then odometer descending', () => {
    const entries = [
      { id: 'a', day: '2024-01-01', odometer: 100 },
      { id: 'b', day: '2024-01-02', odometer: 200 },
      { id: 'c', day: '2024-01-02', odometer: 250 },
    ];
    expect(sortFuelEntries(entries).map((e) => e.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('buildMpgMap', () => {
  it('matches calculateMPG for full, partial, and out-of-order entries', () => {
    const entries = [
      { id: 'c', odometer: 1500, fuelQuantity: 8, isFull: true, day: '2026-01-15' },
      { id: 'a', odometer: 1000, fuelQuantity: 10, isFull: true, day: '2026-01-01' },
      { id: 'b', odometer: 1200, fuelQuantity: 5, isFull: false, day: '2026-01-08' },
      { id: 'd', odometer: 1800, fuelQuantity: 10, isFull: true, day: '2026-01-22' },
    ];
    const map = buildMpgMap(entries);
    for (const entry of entries) {
      expect(map.get(entry.id)).toBe(calculateMPG(entry, entries));
    }
  });
});
