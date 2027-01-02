import { userOf } from '@zigordev/auth/fastify';
import { addLiveUpdates, type LiveUpdates, pgListener } from '@zigordev/live/server';
import type { Logger } from '@zigordev/otel';
import type { FastifyInstance } from 'fastify';
import { personChannel } from '../features/teams/live.ts';

export interface LiveOptions {
  readonly url: string;
  readonly logger: Logger;
}

export function serveLive(app: FastifyInstance, options: LiveOptions): LiveUpdates {
  return addLiveUpdates(app, {
    listener: pgListener({ url: options.url, logger: options.logger }),
    channelsOf: (_principal, request) => [personChannel(userOf(request).id)],
  });
}
