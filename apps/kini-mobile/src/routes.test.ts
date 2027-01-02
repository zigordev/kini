import { describe, expect, it } from 'vitest';
import {
  isFront,
  isOpening,
  returnAddress,
  screenOf,
  screensAfterSignIn,
  sessionViewOf,
} from './routes';

describe('screensAfterSignIn', () => {
  it('opens the account when nobody asked for a screen', () => {
    expect(screensAfterSignIn(undefined)).toEqual(['/account']);
    expect(screensAfterSignIn('')).toEqual(['/account']);
    expect(screensAfterSignIn('/account')).toEqual(['/account']);
    expect(screensAfterSignIn('/')).toEqual(['/account']);
  });

  it('opens the screen a person came for on top of the account, so going back leads there', () => {
    expect(screensAfterSignIn('/el-rondo')).toEqual(['/account', '/el-rondo']);
    expect(screensAfterSignIn('/el-rondo/new')).toEqual(['/account', '/el-rondo/new']);
  });

  it('never leaves the app for an address that a link brought along', () => {
    expect(screensAfterSignIn('https://evil.example')).toEqual(['/account']);
    expect(screensAfterSignIn('//evil.example')).toEqual(['/account']);
    expect(screensAfterSignIn(['/el-rondo', '/el-rondo/new'])).toEqual(['/account']);
  });
});

describe('screenOf', () => {
  const back = returnAddress('shop');

  it('is the sign-in screen that Google comes back to', () => {
    expect(back).toBe('shop://sign-in');
  });

  it.each(['code=abc', 'error=access_denied', 'state=x&code=abc'])(
    'opens no second screen for the answer %s, which the waiting screen takes itself',
    (answer) => {
      expect(screenOf({ path: `${back}?${answer}`, initial: false }, 'shop')).toBeNull();
    }
  );

  it('opens a fresh sign-in, without the code, when the answer had to start the app', () => {
    expect(screenOf({ path: `${back}?code=abc`, initial: true }, 'shop')).toBe('/sign-in');
  });

  it.each([
    'shop://sign-in',
    'shop://sign-in?next=%2Fel-rondo%2Fnew',
    'shop://el-rondo/new',
    'shop://sign-in-help?code=abc',
    'other://sign-in?code=abc',
    '/el-rondo',
  ])('leaves %s as it is', (path) => {
    expect(screenOf({ path, initial: false }, 'shop')).toBe(path);
    expect(screenOf({ path, initial: true }, 'shop')).toBe(path);
  });
});

describe('sessionViewOf', () => {
  it('goes on to the app as soon as the phone knows the person', () => {
    expect(sessionViewOf({ signedIn: true, asking: true, saved: undefined })).toBe('signed-in');
    expect(sessionViewOf({ signedIn: true, asking: false, saved: true })).toBe('signed-in');
  });

  it('greets a new person at once, without waiting for the API', () => {
    expect(sessionViewOf({ signedIn: false, asking: true, saved: false })).toBe('signed-out');
  });

  it('waits while the phone looks for a saved session, and while the API checks it', () => {
    expect(sessionViewOf({ signedIn: false, asking: true, saved: undefined })).toBe('waiting');
    expect(sessionViewOf({ signedIn: false, asking: false, saved: undefined })).toBe('waiting');
    expect(sessionViewOf({ signedIn: false, asking: true, saved: true })).toBe('waiting');
  });

  it('shows the start screen when the saved session is over, or the API gave no answer', () => {
    expect(sessionViewOf({ signedIn: false, asking: false, saved: true })).toBe('signed-out');
  });
});

describe('isOpening', () => {
  it('keeps the logo up until the phone knows whether somebody is signed in', () => {
    expect(isOpening('waiting', '/')).toBe(true);
    expect(isOpening('waiting', '/el-rondo/new')).toBe(true);
  });

  it.each(['/', '/sign-in', '/sign-up', '/forgot-password', '/two-factor'])(
    'keeps it up for a signed-in person until the app has left %s',
    (path) => {
      expect(isFront(path)).toBe(true);
      expect(isOpening('signed-in', path)).toBe(true);
      expect(isOpening('signed-out', path)).toBe(false);
    }
  );

  it.each(['/el-rondo', '/el-rondo/new', '/account', '/a-page-that-is-not-there'])(
    'shows %s to everybody',
    (path) => {
      expect(isFront(path)).toBe(false);
      expect(isOpening('signed-in', path)).toBe(false);
      expect(isOpening('signed-out', path)).toBe(false);
    }
  );
});
