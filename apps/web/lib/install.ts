/** Install prompt plumbing (M0-W), shared by the root layout (server) and the Install button (client). */
export const INSTALL_READY = 'sc:install-ready';

/** Runs in <head> before React, so an early prompt isn't lost; stops Chrome's own mini-bar (we show a button).
 *  Also marks the page as running JS (html[data-js]), which the landing page's scroll reveals rely on. */
export const INSTALL_CATCHER = `document.documentElement.dataset.js='1';addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__installPrompt=e;dispatchEvent(new Event('${INSTALL_READY}'))});addEventListener('appinstalled',function(){window.__installPrompt=null;window.__installed=true;dispatchEvent(new Event('${INSTALL_READY}'))});`;
