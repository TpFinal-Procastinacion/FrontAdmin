import { setupServer } from 'msw/node';
import { handlers } from './handlers';
import { analyticsHandlers } from './analytics-handlers';
import { tasksCompetenciesHandlers } from './tasks-competencies-handlers';
import { demographicsHandlers } from './demographics-handlers';

export const server = setupServer(...handlers, ...analyticsHandlers, ...tasksCompetenciesHandlers, ...demographicsHandlers);
