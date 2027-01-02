import { describe, expect, it } from 'vitest';
import { problemCode } from './api-problems.ts';

describe('the code of a problem', () => {
  it('is the one that the API gave', () => {
    expect(problemCode({ status: 409, code: 'team.too_many' })).toBe('team.too_many');
  });

  it.each([new Error('offline'), { code: 503 }, {}, null, undefined, 'team.too_many'])(
    'is nothing when the API gave none (%#)',
    (error) => {
      expect(problemCode(error)).toBeUndefined();
    }
  );
});
