import { createContext } from 'react';
import type { AnalyticsStore } from './queries';
export const AnalyticsContext = createContext<AnalyticsStore | null>(null);
