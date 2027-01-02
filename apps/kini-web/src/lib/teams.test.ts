import { describe, expect, it } from 'vitest';
import { lastUsed, shortIdIn, teamPath } from './teams.ts';

describe('the address of a team', () => {
  it('holds its short id, and then the place', () => {
    expect(teamPath('k7qp4dxm')).toBe('/p/k7qp4dxm');
    expect(teamPath('k7qp4dxm', '/stats')).toBe('/p/k7qp4dxm/stats');
  });

  it('says which team a page belongs to, and nothing for a page of no team', () => {
    expect(shortIdIn('/p/k7qp4dxm')).toBe('k7qp4dxm');
    expect(shortIdIn('/p/k7qp4dxm/team')).toBe('k7qp4dxm');
    for (const pathname of ['/', '/p', '/p/', '/teams', '/teams/new', '/account/p/k7qp4dxm']) {
      expect(shortIdIn(pathname)).toBeUndefined();
    }
  });
});

describe('the team that a person used last', () => {
  it('is theirs, and the first of their list when that one is not, or when there is none', () => {
    expect(lastUsed(['k7qp4dxm', 'm3t8wz2c'], 'm3t8wz2c')).toBe('m3t8wz2c');
    expect(lastUsed(['k7qp4dxm', 'm3t8wz2c'], 'zzzzzzzz')).toBe('k7qp4dxm');
    expect(lastUsed(['k7qp4dxm', 'm3t8wz2c'], undefined)).toBe('k7qp4dxm');
    expect(lastUsed([], 'k7qp4dxm')).toBeUndefined();
  });
});
