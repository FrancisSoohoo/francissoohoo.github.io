/* The next room, made ready while you are still in this one. Chrome and Edge can load a page beforehand and keep it out of
   sight; going through the door then only shows it, and the last picture of this room melts into the first of the next (a view
   transition between the two pages). Other browsers load the next room when you get there, behind the last picture of this one. */
const able = () => HTMLScriptElement.supports?.('speculationrules') && 'onpagereveal' in window && !matchMedia('(pointer: coarse)').matches && !navigator.connection?.saveData && (navigator.deviceMemory ?? 8) > 2;
let rule = null, at = '';
/** Make the page at href ready ('' lets go of it again). It takes the graphics card a moment, so ask while nothing moves. */
export function prepare(href) {
  if (href === at || !able()) return; at = href; rule?.remove(); rule = null; if (!href) return;
  rule = Object.assign(document.createElement('script'), { type: 'speculationrules', textContent: JSON.stringify({ prerender: [{ urls: [href] }] }) }); document.head.append(rule);
}
// back on this page by the browser's own button: what was ready has been used up
addEventListener('pageshow', e => { if (!e.persisted || !at) return; const h = at; prepare(''); setTimeout(() => { if (!at) prepare(h); }, 1500); });
/** True while this page itself is being made ready, and nobody sees it yet. */
export const unseen = () => !!document.prerendering;
/** f runs when somebody is looking: now, or as soon as the door is opened. */
export const seen = f => { if (document.prerendering) document.addEventListener('prerenderingchange', f, { once: true }); else f(); };
/** What to draw a picture with. plain: without the graphics card, which stops for every new kind of brush; for what is drawn while
    somebody is looking, or made ready beforehand while the card is busy with the room you are in. */
export const pen = (c, plain = document.prerendering) => c.getContext('2d', plain ? { willReadFrequently: true } : undefined);
/** True once the visitor has clicked or typed anywhere on this site: then sound may go on from one room to the next by itself. */
export const mayPlay = () => !!navigator.userActivation?.hasBeenActive;
