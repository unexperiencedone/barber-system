/** Opening-film keys and the pre-paint rule (M0-R), shared by the root layout (server) and Intro (client). */
export const SEEN = 'sc_intro'; // this visit (sessionStorage)
export const GUIDED = 'sc_guided'; // ever, in the browser (localStorage)
export const GUIDED_APP = 'sc_guided_app'; // ever, in the installed app (same storage as the browser on most phones)
const IN_APP = `(matchMedia('(display-mode: standalone)').matches||navigator.standalone===true)`;
/** Runs in <head> on every full page load: which film this visit gets, set before the cover can paint. */
export const INTRO_BEFORE_PAINT = `try{var d=document.documentElement;d.dataset.intro=sessionStorage.getItem('${SEEN}')||matchMedia('(prefers-reduced-motion: reduce)').matches?'off':localStorage.getItem(${IN_APP}?'${GUIDED_APP}':'${GUIDED}')?'brand':'guide'}catch(e){document.documentElement.dataset.intro='off'}`;
