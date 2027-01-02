import { describe, expect, it } from 'vitest';
import { isRefused, statusOf } from './failure';

describe('statusOf', () => {
  it('reads the status of a problem the API answered', () => {
    expect(statusOf({ status: 401, title: 'Unauthorized' })).toBe(401);
  });

  it('finds none in a failure without a status', () => {
    expect(statusOf(new TypeError('Network request failed'))).toBeUndefined();
    expect(statusOf(undefined)).toBeUndefined();
    expect(statusOf({ status: '401' })).toBeUndefined();
  });
});

describe('isRefused', () => {
  it('names an answer from 400 to 499, which asking again would not change', () => {
    expect([399, 400, 401, 404, 499, 500].map((status) => isRefused({ status }))).toEqual([
      false,
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(isRefused(new TypeError('Network request failed'))).toBe(false);
  });
});
