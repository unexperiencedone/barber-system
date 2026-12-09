/**
 * Salons on the desktop map and in the lists know each other by id (M0-T). Two window events, no shared store:
 * - PIN_HOT `{ id, picked? }`: the map says a pin is hovered (id or null) or was picked (picked: true).
 * - PIN_PICK `{ id }`: a list opened a salon (Fastest + nearest card), so the map picks it and draws its road.
 */
export const PIN_HOT = 'sc:pin-hot';
export const PIN_PICK = 'sc:pin-pick';
export type PinHot = { id: string | null; picked?: boolean };

export const sendPinHot = (detail: PinHot) => window.dispatchEvent(new CustomEvent(PIN_HOT, { detail }));
export const sendPinPick = (id: string) =>
  window.dispatchEvent(new CustomEvent(PIN_PICK, { detail: { id } }));

/** Subscribes to one of the two events; returns the unsubscribe. */
export function onPin<T>(name: string, fn: (detail: T) => void) {
  const h = (e: Event) => fn((e as CustomEvent<T>).detail);
  window.addEventListener(name, h);
  return () => window.removeEventListener(name, h);
}
