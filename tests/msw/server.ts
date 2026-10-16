import { setupServer } from 'msw/node';
import { handlers } from './handlers';
import { analyticsHandlers } from './analytics-handlers';

export const server = setupServer(...handlers, ...analyticsHandlers);
