/** The server's clock for a request. Kept in one place so tests and demos can pin it later (core takes `now`). */
export const serverNow = (): number => Date.now();
