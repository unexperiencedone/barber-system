/** Customer sign-in page (M0-S), coming back to where the person was. Server and client both build it. */
export const loginHref = (mode: 'login' | 'signup', next: string) =>
  `/login?as=customer&mode=${mode}&next=${encodeURIComponent(next)}`;
