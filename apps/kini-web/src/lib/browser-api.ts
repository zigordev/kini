'use client';

import { createKiniApiClient } from 'kini-api-client';
import createQueryHooks from 'openapi-react-query';

export const browserApi = createQueryHooks(createKiniApiClient({ baseUrl: '' }));
