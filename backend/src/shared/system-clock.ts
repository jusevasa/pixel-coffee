import type { Clock } from '@/shared/clock.port';

export const systemClock: Clock = { now: () => new Date() };
