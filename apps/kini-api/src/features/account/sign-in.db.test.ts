import { randomInt, randomUUID } from 'node:crypto';
import {
  createSoftwarePasskey,
  type GoogleStandIn,
  type PasskeyCreationOptions,
  type PasskeyRequestOptions,
  startGoogleStandIn,
  totpCode,
} from '@zigordev/auth/testing';
import {
  addToOutbox,
  type Database,
  deadLetterTopicOf,
  defineConsumer,
  startEvents,
} from '@zigordev/events';
import { createTopics } from '@zigordev/events/testing';
import {
  type EmailRequestedEvent,
  emailFailed,
  emailRequested,
  emailSent,
  pushFailed,
} from '@zigordev/notifications-events';
import { createLogger, type Logger } from '@zigordev/otel';
import { captureLogs, expectProblem, type LogLine, useApp } from '@zigordev/test/app';
import { uniqueTopic, useKafka } from '@zigordev/test/kafka';
import { useTestDatabase } from '@zigordev/test/postgres';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { LightMyRequestResponse } from 'fastify';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.ts';
import { readConfig } from '../../config.ts';
import { activities, teams } from '../../db/schema.ts';
import type { NotificationTopics } from '../../plugins/notifications.ts';
import type { Team } from '../teams/schemas.ts';

const appUrl = 'http://kini.localhost';
const password = 'correct horse battery staple';
const refused = '@refused.example.com';
const database = useTestDatabase();
const kafka = useKafka();
const logs = captureLogs();
const logger = createLogger({ service: 'kini-api', destination: logs });
const topics: NotificationTopics = {
  requests: uniqueTopic('notifications.requests.kini-api'),
  outcomes: uniqueTopic('notifications.outcomes.kini-api'),
  outcomesGroup: uniqueTopic('kini-api.notification-outcomes'),
};
let google: GoogleStandIn;
let pool: pg.Pool;
let notifications: NotificationsStandIn;

interface NotificationsStandIn {
  readonly requests: readonly EmailRequestedEvent[];
  stop(): Promise<void>;
}

async function answer(tx: Database, request: EmailRequestedEvent): Promise<void> {
  const at = new Date().toISOString();
  if (request.data.to.email.endsWith(refused)) {
    await addToOutbox(tx, {
      topic: topics.outcomes,
      event: emailFailed,
      data: { requestId: request.id, failedAt: at, attempts: 1, reason: 'rejected', smtpCode: 550 },
    });
    return;
  }
  await addToOutbox(tx, {
    topic: topics.outcomes,
    event: emailSent,
    data: { requestId: request.id, sentAt: at, attempts: 1 },
  });
}

function startNotificationsStandIn(db: Database, quiet: Logger): NotificationsStandIn {
  const requests: EmailRequestedEvent[] = [];
  const events = startEvents({
    connection: { clientId: 'notifications-api', ...kafka },
    db,
    logger: quiet,
    relay: false,
    consumers: [
      defineConsumer({
        group: uniqueTopic('notifications-api.requests'),
        topics: [topics.requests],
        events: [emailRequested],
        handle: async (request, { tx }) => {
          requests.push(request);
          await answer(tx, request);
        },
      }),
    ],
  });
  return { requests, stop: () => events.stop() };
}

beforeAll(async () => {
  google = await startGoogleStandIn();
  await createTopics({ clientId: 'kini-api-test', ...kafka }, [
    topics.requests,
    topics.outcomes,
    deadLetterTopicOf(topics.requests),
    deadLetterTopicOf(topics.outcomes),
  ]);
  pool = new pg.Pool({ connectionString: database.url, max: 3 });
  notifications = startNotificationsStandIn(
    drizzle({ client: pool, casing: 'snake_case' }),
    createLogger({ service: 'notifications-api', destination: captureLogs() })
  );
});

afterAll(async () => {
  await notifications.stop();
  await pool.end();
  await google.close();
});

const server = useApp(() =>
  buildApp({
    config: readConfig({
      OTEL_SERVICE_NAME: 'kini-api',
      DATABASE_URL: database.url,
      AUTH_SECRET: 'a-test-secret-that-is-long-enough-for-better-auth',
      AUTH_URL: appUrl,
      AUTH_GOOGLE_CLIENT_ID: google.clientId,
      AUTH_GOOGLE_CLIENT_SECRET: google.clientSecret,
      AUTH_GOOGLE_STAND_IN_URL: google.url,
      KAFKA_BROKERS: kafka.brokers.join(','),
      KAFKA_USERNAME: kafka.username,
      KAFKA_PASSWORD: kafka.password,
    }),
    logger,
    notifications: { topics, relayInterval: 100 },
  })
);

class Browser {
  private readonly jar = new Map<string, string>();
  private readonly ip = `10.1.${randomInt(256)}.${randomInt(1, 255)}`;

  headers(): Record<string, string> {
    const cookie = [...this.jar].map(([name, value]) => `${name}=${value}`).join('; ');
    return {
      origin: appUrl,
      'accept-language': 'en',
      'x-forwarded-for': this.ip,
      ...(cookie === '' ? {} : { cookie }),
    };
  }

  private keep(response: LightMyRequestResponse): LightMyRequestResponse {
    const header = response.headers['set-cookie'];
    const cookies = header === undefined ? [] : Array.isArray(header) ? header : [header];
    for (const cookie of cookies) {
      const [pair = ''] = cookie.split(';');
      const name = pair.slice(0, pair.indexOf('='));
      const value = pair.slice(pair.indexOf('=') + 1);
      if (value === '' || /max-age=0/i.test(cookie)) {
        this.jar.delete(name);
      } else {
        this.jar.set(name, value);
      }
    }
    return response;
  }

  async get(url: string): Promise<LightMyRequestResponse> {
    const target = new URL(url, appUrl);
    return this.keep(
      await server.app.inject({
        method: 'GET',
        url: `${target.pathname}${target.search}`,
        headers: this.headers(),
      })
    );
  }

  async delete(url: string): Promise<LightMyRequestResponse> {
    return this.keep(await server.app.inject({ method: 'DELETE', url, headers: this.headers() }));
  }

  async post(url: string, body: unknown): Promise<LightMyRequestResponse> {
    return this.keep(
      await server.app.inject({
        method: 'POST',
        url,
        headers: { ...this.headers(), 'content-type': 'application/json' },
        payload: JSON.stringify(body),
      })
    );
  }
}

async function eventually<T>(what: string, find: () => T | undefined): Promise<T> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const found = find();
    if (found !== undefined) {
      return found;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`${what} did not come within 20 seconds`);
}

function requestFor(kind: string, to: string): Promise<EmailRequestedEvent> {
  return eventually(`the ${kind} request to ${to}`, () =>
    notifications.requests.findLast(
      (request) => request.data.tags.template === kind && request.data.to.email === to
    )
  );
}

function logOf(event: string, requestId: string): Promise<LogLine> {
  return eventually(`the log line ${event} of ${requestId}`, () =>
    logs.find(event).find((line) => line.requestId === requestId)
  );
}

function linkOf(request: EmailRequestedEvent): string {
  const link = request.data.text?.match(/https?:\/\/\S+/)?.[0];
  if (link === undefined) {
    throw new Error(`the ${request.data.tags.template} email carries no link`);
  }
  return link;
}

async function untilNextToken(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 1_000));
}

async function signUp(address: string): Promise<Browser> {
  const browser = new Browser();
  const response = await browser.post('/api/auth/sign-up/email', {
    email: address,
    password,
    name: 'Ada Lovelace',
  });
  expect(response.statusCode).toBe(200);
  await browser.get(linkOf(await requestFor('verify-email', address)));
  return browser;
}

describe('sign-in with email and a password', () => {
  it('sends the verification email to notifications, and its link signs the person in', async () => {
    const browser = await signUp('ada@example.com');

    const me = await browser.get('/api/v1/me');

    expect(me.statusCode).toBe(200);
    expect(me.json()).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      emailVerified: true,
    });
    const request = await requestFor('verify-email', 'ada@example.com');
    expect(request.data).toMatchObject({
      to: { email: 'ada@example.com', name: 'Ada Lovelace' },
      subject: 'Confirm your email address for Kini',
      html: expect.stringContaining(`src="${appUrl}/logo/email.png"`),
      tags: { template: 'verify-email', locale: 'en' },
    });
  });

  it('sends the link again to somebody who signs in before that, with the page they came for', async () => {
    const browser = new Browser();
    const person = { email: 'early@example.com', password };
    await browser.post('/api/auth/sign-up/email', { ...person, name: 'Ada Lovelace' });
    const first = await requestFor('verify-email', person.email);
    await untilNextToken();
    const callbackURL = '/en/account?from=email';

    const response = await browser.post('/api/auth/sign-in/email', { ...person, callbackURL });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });
    const second = await eventually('a second link', () =>
      notifications.requests.find(
        (request) => request.data.to.email === person.email && request.id !== first.id
      )
    );
    const landing = await browser.get(linkOf(second));
    expect(landing.statusCode).toBe(302);
    expect(landing.headers.location).toBe(callbackURL);
    expect((await browser.get('/api/v1/me')).statusCode).toBe(200);
  });

  it('signs in with the password once the address is verified', async () => {
    const browser = new Browser();

    const response = await browser.post('/api/auth/sign-in/email', {
      email: 'ada@example.com',
      password,
    });

    expect(response.statusCode).toBe(200);
    expect((await browser.get('/api/v1/me')).statusCode).toBe(200);
  });

  it('tells the web app to open the page it named, and refuses one that may lead elsewhere', async () => {
    const goOnTo = (callbackURL: string) =>
      new Browser().post('/api/auth/sign-in/email', {
        email: 'ada@example.com',
        password,
        callbackURL,
      });

    const page = '/en/account?from=email&q=Pe%C3%B1a#top';
    expect((await goOnTo(page)).json()).toMatchObject({ redirect: true, url: page });
    for (const refusedPage of ['//evil.example', '/account?q=a\\b', '/a%2Fb', '/a%5cb']) {
      const response = await goOnTo(refusedPage);
      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ code: 'INVALID_CALLBACK_URL' });
    }
  });

  it('answers 401 to nobody on the account route', async () => {
    expectProblem(await new Browser().get('/api/v1/me'), {
      status: 401,
      code: 'auth.unauthenticated',
    });
  });

  it('sets a new password through the reset email, which opens the page that the app names', async () => {
    await signUp('grace@example.com');
    const visitor = new Browser();
    await visitor.post('/api/auth/request-password-reset', {
      email: 'grace@example.com',
      redirectTo: '/en/reset-password?next=%2Faccount%3Ffrom%3Demail',
    });
    const landing = await visitor.get(
      linkOf(await requestFor('reset-password', 'grace@example.com'))
    );
    const opened = new URL(String(landing.headers.location));
    expect(opened.pathname).toBe('/en/reset-password');
    expect(opened.searchParams.get('next')).toBe('/account?from=email');
    const token = opened.searchParams.get('token');

    const reset = await visitor.post('/api/auth/reset-password', {
      newPassword: 'a brand new passphrase for grace',
      token,
    });

    expect(reset.statusCode).toBe(200);
    const fresh = await new Browser().post('/api/auth/sign-in/email', {
      email: 'grace@example.com',
      password: 'a brand new passphrase for grace',
    });
    expect(fresh.statusCode).toBe(200);
  });

  it('tells the owner of an address when someone signs up with it again', async () => {
    await signUp('mary@example.com');

    await new Browser().post('/api/auth/sign-up/email', {
      email: 'mary@example.com',
      password,
      name: 'Someone Else',
    });

    const notice = await requestFor('account-exists', 'mary@example.com');
    expect(notice.data.subject).toBe('Someone tried to sign up to Kini with your address');
  });

  it('sends that notice once in ten minutes, however often someone tries', async () => {
    await signUp('rosalind@example.com');
    const window = 10 * 60 * 1000;
    const left = window - (Date.now() % window);
    if (left < 15_000) {
      await new Promise((resolve) => setTimeout(resolve, left + 100));
    }
    const before = logs.find('email.requested').length;

    for (const name of ['Someone Else', 'Someone Else Again']) {
      await new Browser().post('/api/auth/sign-up/email', {
        email: 'rosalind@example.com',
        password,
        name,
      });
    }
    const saved = await eventually('two notices in the outbox', () => {
      const lines = logs
        .find('email.requested')
        .slice(before)
        .filter((line) => line.template === 'account-exists');
      return lines.length === 2 ? lines : undefined;
    });
    await signUp('marker@example.com');

    expect(saved[0]?.requestId).toBe(saved[1]?.requestId);
    expect(
      notifications.requests.filter(
        (request) =>
          request.data.tags.template === 'account-exists' &&
          request.data.to.email === 'rosalind@example.com'
      )
    ).toHaveLength(1);
  });
});

describe('the mobile app', () => {
  function fromApp(url: string, body: unknown, cookie?: string) {
    return server.app.inject({
      method: 'POST',
      url,
      headers: {
        'expo-origin': 'kini://',
        'content-type': 'application/json',
        'x-forwarded-for': `10.4.${randomInt(256)}.${randomInt(1, 255)}`,
        ...(cookie === undefined ? {} : { cookie }),
      },
      payload: JSON.stringify(body),
    });
  }

  it('signs in and out from its own scheme, which the API trusts', async () => {
    await signUp('ada.mobile@example.com');

    const signIn = await fromApp('/api/auth/sign-in/email', {
      email: 'ada.mobile@example.com',
      password,
    });
    const header = signIn.headers['set-cookie'];
    const cookies = header === undefined ? [] : Array.isArray(header) ? header : [header];
    const session = cookies.find((cookie) => cookie.startsWith('kini.session_token='));
    const signOut = await fromApp('/api/auth/sign-out', {}, session?.split(';')[0]);

    expect(signIn.statusCode).toBe(200);
    expect(session).toBeDefined();
    expect(signOut.statusCode).toBe(200);
  });
});

describe('sign-in with Google', () => {
  it('signs in through the stand-in and creates the account with a verified address', async () => {
    google.signInAs({
      sub: 'google-katherine',
      email: 'katherine@example.com',
      name: 'Katherine Johnson',
    });
    const browser = new Browser();
    const start = await browser.post('/api/auth/sign-in/social', {
      provider: 'google',
      callbackURL: '/',
    });
    const atGoogle = await fetch((start.json() as { url: string }).url, { redirect: 'manual' });

    await browser.get(atGoogle.headers.get('location') ?? '');

    const me = await browser.get('/api/v1/me');
    expect(me.json()).toMatchObject({ email: 'katherine@example.com', emailVerified: true });
  });
});

describe('passkeys', () => {
  it('lets a signed-in person add a passkey, and then sign in with it', async () => {
    const owner = await signUp('hedy@example.com');
    const passkey = createSoftwarePasskey();
    const creation = await owner.get('/api/auth/passkey/generate-register-options');
    const added = await owner.post('/api/auth/passkey/verify-registration', {
      response: passkey.register(creation.json() as PasskeyCreationOptions, appUrl),
      name: 'Laptop',
    });
    expect(added.statusCode).toBe(200);

    const browser = new Browser();
    const options = await browser.get('/api/auth/passkey/generate-authenticate-options');
    const signedIn = await browser.post('/api/auth/passkey/verify-authentication', {
      response: passkey.assert(options.json() as PasskeyRequestOptions, appUrl),
    });

    expect(signedIn.statusCode).toBe(200);
    expect((await browser.get('/api/v1/me')).json()).toMatchObject({ email: 'hedy@example.com' });
  });
});

describe('two-factor', () => {
  it('asks for the authenticator code after the password, once two-factor is on', async () => {
    const owner = await signUp('margaret@example.com');
    const enable = await owner.post('/api/auth/two-factor/enable', { password });
    const { totpURI } = enable.json() as { totpURI: string };
    expect(
      (await owner.post('/api/auth/two-factor/verify-totp', { code: totpCode(totpURI) })).statusCode
    ).toBe(200);

    const browser = new Browser();
    const first = await browser.post('/api/auth/sign-in/email', {
      email: 'margaret@example.com',
      password,
    });
    expect(first.json()).toMatchObject({ twoFactorRedirect: true });
    expect((await browser.get('/api/v1/me')).statusCode).toBe(401);

    const second = await browser.post('/api/auth/two-factor/verify-totp', {
      code: totpCode(totpURI),
    });

    expect(second.statusCode).toBe(200);
    expect((await browser.get('/api/v1/me')).statusCode).toBe(200);
  });
});

describe('account deletion', () => {
  it('deletes the account and its row through the confirmation link, opened while signed in', async () => {
    const owner = await signUp('barbara@example.com');
    await owner.post('/api/auth/delete-user', {});
    const request = await requestFor('delete-account', 'barbara@example.com');

    await owner.get(linkOf(request));

    expect((await owner.get('/api/v1/me')).statusCode).toBe(401);
    const again = await new Browser().post('/api/auth/sign-in/email', {
      email: 'barbara@example.com',
      password,
    });
    expect(again.statusCode).toBe(401);
    const left = await server.app.db.execute(
      sql`SELECT count(*)::int AS people FROM users WHERE email = 'barbara@example.com'`
    );
    expect(left.rows).toEqual([{ people: 0 }]);
  });

  it('takes along each team with nobody else in it, and leaves no name in its activity', async () => {
    const owner = await signUp('hedy.teams@example.com');
    const friend = await signUp('grace.teams@example.com');
    const alone = (await owner.post('/api/v1/teams', { name: 'Alone' })).json() as Team;
    const shared = (await friend.post('/api/v1/teams', { name: 'Shared' })).json() as Team;
    await server.app.db
      .insert(activities)
      .values({ teamId: shared.id, kind: 'team_made', actorId: await idOf(owner) });
    await owner.post('/api/auth/delete-user', {});

    await owner.get(linkOf(await requestFor('delete-account', 'hedy.teams@example.com')));

    expect((await owner.get('/api/v1/me')).statusCode).toBe(401);
    expect(await server.app.db.select({ id: teams.id }).from(teams)).toEqual([{ id: shared.id }]);
    expect((await friend.get(`/api/v1/teams/${shared.id}/activities`)).json()).toMatchObject({
      items: [
        { kind: 'team_made', by: null },
        { kind: 'team_made', by: 'Ada Lovelace' },
      ],
    });
    expect(logs.find('team.deleted')).toEqual([expect.objectContaining({ teamId: alone.id })]);
  });
});

interface DeviceBody {
  readonly id: string;
  readonly platform: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

async function idOf(browser: Browser): Promise<string> {
  return ((await browser.get('/api/v1/me')).json() as { id: string }).id;
}

async function ownerOfDevice(deviceId: string): Promise<unknown> {
  const rows = await server.app.db.execute(
    sql`SELECT owner_id, platform FROM devices WHERE id = ${deviceId}`
  );
  return rows.rows;
}

describe('the phones of a signed-in person', () => {
  it('registers a phone with 201 and its address, and never answers with its token', async () => {
    const grace = await signUp('grace.phones@example.com');

    const response = await grace.post('/api/v1/devices', {
      token: 'fcm-token-of-grace',
      platform: 'android',
    });

    expect(response.statusCode).toBe(201);
    const device = response.json() as DeviceBody;
    expect(response.headers.location).toBe(`/api/v1/devices/${device.id}`);
    expect(device).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      platform: 'android',
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
      updatedAt: device.createdAt,
    });
    expect(response.body).not.toContain('fcm-token-of-grace');
    expect(logs.find('device.registered')).toContainEqual(
      expect.objectContaining({ deviceId: device.id, created: true })
    );
    expect(await ownerOfDevice(device.id)).toEqual([
      { owner_id: await idOf(grace), platform: 'android' },
    ]);
  });

  it('answers 200 with the same device for a known token, and moves it to whoever registers it', async () => {
    const ada = await signUp('ada.phones@example.com');
    const alan = await signUp('alan.phones@example.com');
    const first = (
      await ada.post('/api/v1/devices', { token: 'fcm-token-shared', platform: 'android' })
    ).json() as DeviceBody;

    const again = await ada.post('/api/v1/devices', {
      token: 'fcm-token-shared',
      platform: 'android',
    });
    const moved = await alan.post('/api/v1/devices', {
      token: 'fcm-token-shared',
      platform: 'ios',
    });

    expect(again.statusCode).toBe(200);
    expect((again.json() as DeviceBody).id).toBe(first.id);
    expect(moved.statusCode).toBe(200);
    expect((moved.json() as DeviceBody).id).toBe(first.id);
    expect(await ownerOfDevice(first.id)).toEqual([
      { owner_id: await idOf(alan), platform: 'ios' },
    ]);
  });

  it('answers 400 and names every invalid field', async () => {
    const mary = await signUp('mary.phones@example.com');

    const response = await mary.post('/api/v1/devices', {
      token: '   ',
      platform: 'windows',
      colour: 'red',
    });

    const problem = expectProblem(response, { status: 400, code: 'request.invalid' });
    expect(problem.params.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ in: 'body', pointer: '/token' }),
        expect.objectContaining({ in: 'body', pointer: '/platform' }),
        expect.objectContaining({ in: 'body', pointer: '/colour', code: 'unrecognized_key' }),
      ])
    );
  });

  it("forgets a phone with 204, and answers 404 for another person's phone or one already gone", async () => {
    const katherine = await signUp('katherine.phones@example.com');
    const dorothy = await signUp('dorothy.phones@example.com');
    const device = (
      await katherine.post('/api/v1/devices', { token: 'fcm-token-of-k', platform: 'android' })
    ).json() as DeviceBody;

    expectProblem(await dorothy.delete(`/api/v1/devices/${device.id}`), {
      status: 404,
      code: 'device.not_found',
    });
    expect((await katherine.delete(`/api/v1/devices/${device.id}`)).statusCode).toBe(204);
    expect(logs.find('device.removed')).toContainEqual(
      expect.objectContaining({ deviceId: device.id })
    );
    expect(await ownerOfDevice(device.id)).toEqual([]);
    expectProblem(await katherine.delete(`/api/v1/devices/${device.id}`), {
      status: 404,
      code: 'device.not_found',
    });
  });

  it('answers 401 without credentials', async () => {
    const response = await new Browser().post('/api/v1/devices', {
      token: 'fcm-token',
      platform: 'android',
    });

    expectProblem(response, { status: 401, code: 'auth.unauthenticated' });
  });

  it('forgets a phone once the notifications service says that Firebase no longer knows it', async () => {
    const lin = await signUp('lin.phones@example.com');
    const device = (
      await lin.post('/api/v1/devices', { token: 'fcm-token-of-lin', platform: 'android' })
    ).json() as DeviceBody;
    const requestId = randomUUID();

    await addToOutbox(drizzle({ client: pool, casing: 'snake_case' }), {
      topic: topics.outcomes,
      event: pushFailed,
      data: {
        requestId,
        deviceId: device.id,
        failedAt: new Date().toISOString(),
        attempts: 1,
        reason: 'unregistered',
      },
    });

    expect(await logOf('push.failed', requestId)).toMatchObject({
      level: 'info',
      deviceId: device.id,
      reason: 'unregistered',
      forgotten: true,
    });
    expect(await ownerOfDevice(device.id)).toEqual([]);
  });

  it('forgets every phone of a person whose account goes', async () => {
    const hedy = await signUp('hedy.phones@example.com');
    const device = (
      await hedy.post('/api/v1/devices', { token: 'fcm-token-of-hedy', platform: 'android' })
    ).json() as DeviceBody;

    await server.app.db.execute(sql`DELETE FROM users WHERE id = ${await idOf(hedy)}`);

    expect(await ownerOfDevice(device.id)).toEqual([]);
  });

  it('never writes a push token into a log line', () => {
    expect(logs.find('device.registered').length).toBeGreaterThan(0);
    expect(JSON.stringify(logs.lines)).not.toContain('fcm-token');
  });
});

describe('the outcomes', () => {
  it('logs the email that notifications sent, and the one it could not send, with its reason', async () => {
    await signUp('lin@example.com');
    const sent = await requestFor('verify-email', 'lin@example.com');
    await new Browser().post('/api/auth/sign-up/email', {
      email: `nobody${refused}`,
      password,
      name: 'Nobody',
    });
    const failed = await requestFor('verify-email', `nobody${refused}`);

    expect(await logOf('email.sent', sent.id)).toMatchObject({ level: 'info', attempts: 1 });
    expect(await logOf('email.failed', failed.id)).toMatchObject({
      level: 'warn',
      reason: 'rejected',
      smtpCode: 550,
    });
  });
});

describe('the logs of the emails', () => {
  it('carry the request and its kind, never the address or the link', () => {
    const lines = logs.lines.filter((line) => String(line.event).startsWith('email.'));

    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(Object.keys(line)).not.toContain('to');
      expect(JSON.stringify(line)).not.toMatch(/@example\.com|token=/);
    }
    expect(logs.find('auth.email_failed')).toEqual([]);
  });
});
