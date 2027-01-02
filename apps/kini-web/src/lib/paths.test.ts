import { describe, expect, it } from 'vitest';
import { localPath, withNext } from './paths.ts';

describe('localPath', () => {
  it.each([
    ['/el-rondo', '/el-rondo'],
    ['/el-rondo?round=31', '/el-rondo?round=31'],
    ['/el-rondo/new?from=/account#title', '/el-rondo/new?from=/account#title'],
    ['/el-rondo?q=Peña', '/el-rondo?q=Pe%C3%B1a'],
    ['/el-rondo?next=%2Fjoin%5C', '/el-rondo?next=%2Fjoin%5C'],
    ['/el-rondo/../account', '/account'],
    ['/', '/'],
  ])('keeps %s, a page of this site', (value, page) => {
    expect(localPath(value)).toBe(page);
  });

  it.each([[undefined], ['']])('opens the account page when %j asks for no page', (value) => {
    expect(localPath(value)).toBe('/account');
  });

  it.each([
    ['https://evil.example'],
    ['javascript:alert(1)'],
    ['evil.example'],
    ['//'],
    ['//evil.example/steal'],
    ['/\\evil.example'],
    ['/\\/evil.example'],
    ['/\t/evil.example'],
    ['/\n/evil.example'],
    ['/.//evil.example'],
    ['/%2e//evil.example'],
    ['/el-rondo/..//evil.example'],
  ])('opens the start page for %j, and never another site', (value) => {
    expect(localPath(value)).toBe('/');
  });

  it.each([['/el-rondo%2Fnew'], ['/el-rondo%5cnew'], ['/el-rondo?q=a\\b'], ['/el-rondo#a\\b']])(
    'opens the start page for %s, which the sign-in service refuses',
    (value) => {
      expect(localPath(value)).toBe('/');
    }
  );

  it('opens the start page for an address that names two pages', () => {
    expect(localPath(['/el-rondo', '/account'])).toBe('/');
  });
});

describe('withNext', () => {
  it('carries the page along, unless it is the one that opens anyway', () => {
    expect(withNext('/sign-up', '/el-rondo?round=31')).toBe(
      '/sign-up?next=%2Fel-rondo%3Fround%3D31'
    );
    expect(withNext('/sign-up', '/')).toBe('/sign-up?next=%2F');
    expect(withNext('/sign-up', '/account')).toBe('/sign-up');
  });

  it('gives back the same page when the next address is read', () => {
    const page = '/el-rondo?round=31&q=a%26b#top';
    const { searchParams } = new URL(withNext('/sign-in', page), 'https://this-site.example');

    expect(localPath(searchParams.get('next') ?? undefined)).toBe(page);
  });
});
