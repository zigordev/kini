import { type ApiPlugin, problemResponses } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import * as z from 'zod';

export const meSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  emailVerified: z.boolean(),
});

export const account: ApiPlugin = async (app) => {
  app.get(
    '/me',
    {
      schema: {
        summary: 'Say who is signed in',
        tags: ['account'],
        operationId: 'getMe',
        response: { 200: meSchema, ...problemResponses(401) },
      },
    },
    async (request) => {
      const { id, name, email, emailVerified } = userOf(request);
      return { id, name, email, emailVerified };
    }
  );
};
