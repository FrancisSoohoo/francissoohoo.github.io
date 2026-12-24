// What the roof has to say, in one place. The record, the summary and the list of other parts are read from the Year 1
// catalogue (../index.html), so there is only one copy of them to keep up to date.
const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/', enc = s => encodeURIComponent(s).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29');
const file = (dir, name) => [`${COMMONS}transcoded/${dir}/${enc(name)}/${enc(name)}.mp3`, `${COMMONS}${dir}/${enc(name)}`];
/** from: where the music starts in the recording (seconds); say: one line for the music stand; at, page: where the recording comes from, if not from Wikimedia Commons */
export const PIECES = [
  { id: 'lieb', by: 'Liszt', name: 'Liebestraum No. 3', zh: '愛之夢', key: 'A-flat major, S. 541', year: 1850, from: 8.3, end: 281, src: file('0/02', 'Franz Liszt - Liebestraum, Ab Major.ogg'.replace(/ /g, '_')), who: 'Al Goldstein collection', licence: 'CC BY-SA 2.0', say: 'It began as a song: love, as long as you can love. The melody sits in the middle and is passed between the thumbs.' },
  { id: 'clair', by: 'Debussy', name: 'Clair de lune', zh: '月光', key: 'from Suite bergamasque', year: 1905, from: 1.9, end: 301, src: file('b/be', 'Clair de lune (Claude Debussy) Suite bergamasque.ogg'.replace(/ /g, '_')), who: 'Laurens Goedhart, 2011', licence: 'CC BY 3.0', say: 'Mostly very soft. The hard part is to let the quiet notes speak.' },
  { id: 'moon', by: 'Beethoven', name: 'Moonlight Sonata', zh: '月光奏鳴曲', key: 'C-sharp minor, Op. 27 No. 2, first movement', year: 1801, from: 3.9, end: 334, src: file('4/48', "Ludwig van Beethoven - sonata no. 14 in c sharp minor 'moonlight', op. 27 no. 2 - i. adagio sostenuto.ogg".replace(/ /g, '_')), who: 'Paul Pitman for Musopen', licence: 'public domain', say: 'Three notes that never stop, and a melody that waits for them.' },
  { id: 'rach', by: 'Rachmaninoff', name: 'Prelude in C-sharp minor', zh: '升C小調前奏曲', key: 'Op. 3 No. 2', year: 1892, from: 1, end: 224, src: ['audio/rach.mp3'], who: 'Luis Kolodin, 2023', licence: 'CC BY-SA 4.0', at: 'IMSLP', page: 'https://imslp.org/wiki/Morceaux_de_fantaisie,_Op.3_(Rachmaninoff,_Sergei)', say: 'Three notes like a bell, and everything grows out of them. The storm in the middle runs back into the same bell, as loud as a piano goes.' },
];
export const sourcePage = p => p.page || 'https://commons.wikimedia.org/wiki/File:' + p.src[1].split('/').pop();

let asked = null;
/** The catalogue, parsed once. */
export const catalogue = () => asked ||= fetch('../index.html').then(r => (r.ok ? r.text() : Promise.reject(new Error(r.status)))).then(t => new DOMParser().parseFromString(t, 'text/html'));
const tidy = s => s.replace(/\s+/g, ' ').trim();
/** The same as plain data, for the boards on the wall. */
export async function facts() {
  const d = await catalogue(), rows = [...d.querySelectorAll('#record tbody')].map(b => {
    const [head, more] = b.rows, c = [...head.cells].map(x => tidy(x.textContent)), g = more.querySelector('.grades'), cert = more.querySelector('.certs');
    return { no: c[0], role: c[1], org: c[2], place: c[3], when: c[4], text: g ? [...g.children].map(s => tidy(s.textContent)).join('  ·  ') : tidy(more.querySelector('p').textContent) + (cert ? ` Accredited: ${[...cert.querySelectorAll('.cert')].map(s => s.textContent).join(', ')}.` : '') };
  });
  const spec = [...d.querySelectorAll('.spec--hero .spec-table tr')].map(r => {
    const th = r.cells[0].cloneNode(true), zh = th.querySelector('[lang]'), td = r.cells[1].cloneNode(true), many = [...td.querySelectorAll('.skill-line')]; zh?.remove(); td.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
    return { name: tidy(th.textContent), zh: zh ? tidy(zh.textContent) : '', lines: many.length ? many.map(s => { const b = s.querySelector('b'); b?.remove(); return [tidy(b?.textContent || ''), tidy(s.textContent)]; }) : td.textContent.split('\n').map(s => ['', tidy(s)]) };
  });
  return { rows, spec };
}
/** A piece of the catalogue as HTML, without ids (they belong to the other page). */
export async function piece(sel) { const n = (await catalogue()).querySelector(sel); if (!n) return null; const c = document.importNode(n, true); c.removeAttribute('id'); c.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); c.querySelectorAll('a[href^="#"]').forEach(a => a.setAttribute('href', '../?plain' + a.getAttribute('href'))); return c; }

/* ---------- the plain page ---------- */
const li = (...kids) => { const l = document.createElement('li'); l.append(...kids); return l; }, el = (t, o = {}, ...kids) => { const e = Object.assign(document.createElement(t), o); e.append(...kids); return e; };
export function contactList(ul) {
  const C = window.CONTACT; if (!C || !ul) return;
  const line = (k, href, v, out) => li(el('span', { className: 'k' }, k), el('a', { href, ...(out ? { target: '_blank', rel: 'noopener' } : {}) }, v));
  ul.append(line('Email', 'mailto:' + C.email, C.email), line('LinkedIn', C.linkedin, C.linkedin.replace(/^https:\/\/www\./, ''), 1), line('Instagram', `https://www.instagram.com/${C.instagram}/`, '@' + C.instagram, 1)); if (C.phone) ul.append(line('Phone', 'tel:' + C.phone.replace(/\s/g, ''), C.phone));
}
{
  const ul = document.getElementById('pieces'); for (const p of PIECES) {
    const a = el('audio', { controls: true, preload: 'none' }); a.append(...p.src.map(src => el('source', { src, type: src.endsWith('.mp3') ? 'audio/mpeg' : 'audio/ogg' })));
    ul?.append(li(el('h3', {}, `${p.by}: ${p.name} `, el('span', { lang: 'zh-Hant' }, p.zh)), el('p', {}, `${p.key}. ${p.say}`), a, el('p', { className: 'roof-src' }, el('a', { href: sourcePage(p), target: '_blank', rel: 'noopener' }, `${p.who}, ${p.licence}, ${p.at || 'Wikimedia Commons'}`), p.at ? ' (converted to a smaller file)' : '')));
  }
  contactList(document.getElementById('contact-list'));
  if (!document.documentElement.classList.contains('has3d')) for (const n of document.querySelectorAll('[data-from]')) piece(n.dataset.from).then(c => c && n.replaceChildren(c)).catch(() => {});
}
