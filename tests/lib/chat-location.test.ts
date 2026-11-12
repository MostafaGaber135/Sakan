import { describe, expect, it } from 'vitest';
import { googleMapsUrl, isValidCoordinates, mapTiles } from '@/lib/chat-location';

const CAIRO_TOWER = { latitude: 30.0459, longitude: 31.2243 };

describe('isValidCoordinates', () => {
  it('accepts real places and rejects impossible ones', () => {
    expect(isValidCoordinates(CAIRO_TOWER)).toBe(true);
    expect(isValidCoordinates({ latitude: 91, longitude: 0 })).toBe(false);
    expect(isValidCoordinates({ latitude: 0, longitude: Number.NaN })).toBe(false);
  });
});

describe('googleMapsUrl', () => {
  it('points Google Maps at the coordinates', () => {
    expect(googleMapsUrl(CAIRO_TOWER)).toBe('https://www.google.com/maps?q=30.0459,31.2243');
  });
});

describe('mapTiles', () => {
  it('covers the whole box with tiles around the point', () => {
    const tiles = mapTiles(CAIRO_TOWER, 240, 140);

    expect(tiles.length).toBeGreaterThanOrEqual(1);
    expect(tiles.length).toBeLessThanOrEqual(4);
    expect(Math.min(...tiles.map((tile) => tile.left))).toBeLessThanOrEqual(0);
    expect(Math.min(...tiles.map((tile) => tile.top))).toBeLessThanOrEqual(0);
    expect(Math.max(...tiles.map((tile) => tile.left + 256))).toBeGreaterThanOrEqual(240);
    expect(Math.max(...tiles.map((tile) => tile.top + 256))).toBeGreaterThanOrEqual(140);
    expect(tiles[0].url).toMatch(/^https:\/\/tile\.openstreetmap\.org\/16\/\d+\/\d+\.png$/);
  });

  it('uses the tile that holds the point', () => {
    // A well-known reference: central London is tile 511/340 at zoom 10.
    const london = { latitude: 51.5074, longitude: -0.1278 };
    const holding = mapTiles(london, 2, 2, 10).map((tile) => tile.url);
    expect(holding).toEqual(['https://tile.openstreetmap.org/10/511/340.png']);
  });
});
