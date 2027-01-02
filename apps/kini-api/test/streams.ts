import { afterEach, expect, vi } from 'vitest';
import type { App } from '../src/app.ts';

export interface Stream {
  readonly status: number;
  readonly events: () => string[];
  readonly news: () => string[];
}

async function readInto(messages: string[], body: NonNullable<Response['body']>): Promise<void> {
  let buffer = '';
  for await (const text of body.pipeThrough(new TextDecoderStream())) {
    const frames = (buffer + text).split('\n\n');
    buffer = frames.pop() ?? '';
    messages.push(...frames.filter((frame) => frame.startsWith('event: ')));
  }
}

export function useStreams(server: { readonly app: App }) {
  const leaving: AbortController[] = [];

  afterEach(() => {
    for (const controller of leaving.splice(0)) {
      controller.abort();
    }
  });

  return async function openStream(
    headers: Readonly<Record<string, string>>,
    drawnAt?: number
  ): Promise<Stream> {
    if (!server.app.server.listening) {
      await server.app.listen({ port: 0, host: '127.0.0.1' });
    }
    const { port } = server.app.server.address() as { readonly port: number };
    const controller = new AbortController();
    leaving.push(controller);
    const query = drawnAt === undefined ? '' : `?drawnAt=${drawnAt}`;
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/live${query}`, {
      headers,
      signal: controller.signal,
    });
    const messages: string[] = [];
    if (response.body !== null) {
      readInto(messages, response.body).catch(() => undefined);
    }
    return {
      status: response.status,
      events: () => messages.map((message) => message.slice(7, message.indexOf('\n'))),
      news: () =>
        messages
          .filter((message) => message.startsWith('event: change'))
          .map((message) => message.slice(message.indexOf('data: ') + 6)),
    };
  };
}

export function heard(stream: Stream, count: number): Promise<string[]> {
  return vi.waitFor(
    () => {
      expect(stream.news()).toHaveLength(count);
      return stream.news();
    },
    { timeout: 5_000, interval: 20 }
  );
}
