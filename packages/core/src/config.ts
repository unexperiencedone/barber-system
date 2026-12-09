/**
 * Every tunable scheduling parameter (formulae §12 + the ones the formulae imply).
 * Nothing in core uses a magic number; pass overrides with `withParams`.
 */
export const defaultParams = {
  // Grid and durations (D4)
  gridMin: 10, // slot START times snap to this grid (shop-local)
  durationStepMin: 5, // durations, buffers and extensions round up to this
  leadMin: 10, // earliest bookable slot is now + lead

  // Alerts (§5, M0-Q2, B5)
  leaveMarginMin: 3, // m: arrive this early
  alertDebounceMin: 10, // notify when |δ − δ_last| ≥ this
  maxDelayAlerts: 3,
  leaveReminderBeforeMin: 5, // leave reminder at T_leave − this
  delayLeaveLaterMin: 10, // δ ≥ this → "leave later"
  delayChooseMin: 15, // δ ≥ this → Wait / Shift / Cancel

  // Arrival and lateness (§7, M0-Q3, M0-B)
  earlyWindowMin: 45,
  lateWindowMin: 15,
  lateMoveAfterMin: 15,
  maxLateMoves: 1,

  // Predict (§4.1)
  reassignToleranceMin: 5,

  // Watchdog (§6)
  watchdogExtensionMin: 5,
  watchdogChimeAt: 3,
  watchdogPauseAt: 5,
  pauseWindowMin: 60,

  // Concurrency (§8)
  holdTtlSec: 120,
  barberLockSec: 5,
  undoWindowSec: 5,

  // Map pins and Home (§3.4–§3.6)
  pinGreenMin: 20,
  pinAmberMin: 60,
  nearbyRadiusKm: 3,
  nearbyMaxKm: 15, // M0-U: too few salons within the radius → the nearest ones up to here still show
  nearbyCount: 5,
  rebookCount: 3,

  // Day close (§9.1)
  autoCloseLookaheadMin: 30,

  // Travel (D6)
  travelFallbackKmh: 15,
  travelCacheMin: 10,
  travelCacheCellDeg: 0.005, // ≈ 500 m origin grid cell

  // Stage 2 (defined now, unused in Stage 1)
  geofenceM: 150,
};

export type Params = { [K in keyof typeof defaultParams]: number };

export const withParams = (overrides: Partial<Params> = {}): Params => ({ ...defaultParams, ...overrides });
