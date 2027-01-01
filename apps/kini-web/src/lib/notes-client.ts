'use client';

import { createKiniApiClient } from 'kini-api-client';
import createQueryHooks from 'openapi-react-query';

export const notesClient = createQueryHooks(createKiniApiClient({ baseUrl: '' }));
