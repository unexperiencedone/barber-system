/** Service duration (formulae §2). */
import { defaultParams, type Params } from './config';
import { ceilStep } from './time';
import type { BookingItem, Service } from './types';

type Timed = Pick<Service, 'baseMin' | 'bufferMin'>;

/** D_b = ⌈ s_b × Σ base + max(buffer) ⌉₅ — buffers do not stack. */
export function serviceDuration(services: Timed[], speedFactor = 1, p: Params = defaultParams): number {
  if (services.length === 0) throw new Error('serviceDuration: no services');
  const work = speedFactor * services.reduce((sum, s) => sum + s.baseMin, 0);
  const buffer = Math.max(...services.map((s) => s.bufferMin));
  return ceilStep(work + buffer, p.durationStepMin);
}

/** Minutes an add-on adds to a session already in the chair: ⌈ s_b × base ⌉₅, no extra buffer. */
export const addOnMinutes = (service: Timed, speedFactor = 1, p: Params = defaultParams): number =>
  ceilStep(speedFactor * service.baseMin, p.durationStepMin);

export const totalPaise = (items: Pick<BookingItem, 'pricePaise'>[]): number =>
  items.reduce((sum, i) => sum + i.pricePaise, 0);
