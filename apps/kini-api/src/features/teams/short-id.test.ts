import { describe, expect, it } from 'vitest';
import { newShortId } from './short-id.ts';

describe('newShortId', () => {
  it('makes eight characters that nobody confuses, and no vowel, so no word comes out', () => {
    const ids = Array.from({ length: 500 }, newShortId);

    for (const id of ids) {
      expect(id).toMatch(/^[2-9b-df-hjkmnp-tv-z]{8}$/);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});
