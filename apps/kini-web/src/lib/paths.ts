export type AddressValue = string | readonly string[] | undefined;

const thisSite = 'https://this-site.invalid';
const refusedBySignIn = /\\|^[^?#]*%(?:2f|5c)/i;
const startPage = '/';

function readAsBrowser(value: string): URL | null {
  try {
    return new URL(value, thisSite);
  } catch {
    return null;
  }
}

export function localPath(value: AddressValue): string {
  const url = typeof value === 'string' && value.startsWith('/') ? readAsBrowser(value) : null;
  if (url?.origin !== thisSite || url.pathname.startsWith('//')) {
    return startPage;
  }
  const path = `${url.pathname}${url.search}${url.hash}`;
  return refusedBySignIn.test(path) ? startPage : path;
}

export function withNext(path: string, next: string): string {
  return next === startPage ? path : `${path}?next=${encodeURIComponent(next)}`;
}
