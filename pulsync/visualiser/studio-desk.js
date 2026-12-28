/* The control screen in the studio: the same instrument as index.html alone, laid out for a wall. One bar on top (play, where you
   are, record your voice) and one page for each thing you do: Beat, Song, Mixer, Feel, More. What you see is what you hear: on
   Beat the part you are editing goes round, on Song the whole arrangement plays. Nothing is made twice: the controls index.html has
   built are moved to their places here and keep doing what they did.
   window.PulsyncDesk({ P, tk, touch, narrow, record(), relayout() }) -> { page(p), tick(now), sync(), pads() } */
window.PulsyncDesk = D => {
  const { P, tk, touch, narrow } = D, K = P.desk, $ = s => document.querySelector(s), dock = $('#dock'), el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const PAGES = [['beat', 'Beat', touch ? 'Tap the squares, or start from a sample beat. A tap on a name plays that sound.' : 'Click the squares, or start from a sample beat. Play along with ← ↑ ↓ → and Z X C V, or click a name.'], ['song', 'Song', 'Lay the parts out in time. You hear the whole song.'], ['mix', 'Mixer', 'How loud everything is, and how far left or right.'], ['feel', 'Feel', 'Tap along with the track.'], ['more', 'More', 'Files and extras.']];
  const css = document.createElement('style'); css.textContent = `
body.roomview #dock.desk{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;gap:12px;padding:16px 26px 10px!important;font-size:15px}
.desk>.bar,.desk #createView,.desk .cvrow,.desk #environment,.desk #demoView,.desk .arrPut,.desk #stSongSeg,.desk #stFull,.desk #load,.desk .keynote,.desk #modes{display:none!important}
.dTop{display:flex;align-items:center;gap:14px}.dTop .primary{height:48px;min-width:124px;font-size:17px;border-radius:11px}
.dTop .primary::before{content:'';display:inline-block;width:0;height:0;margin-right:10px;border:7px solid transparent;border-left:12px solid;border-right:0;vertical-align:-1px}.desk.running .dTop .primary::before{border:0;width:11px;height:14px;border-left:4px solid;border-right:4px solid;box-sizing:border-box}
.dPos{min-width:122px;font:600 19px/1.15 'Space Grotesk',Inter,sans-serif;font-variant-numeric:tabular-nums}.dPos{white-space:nowrap}.dPos small{display:block;font:500 13px Inter,sans-serif;color:var(--mute)}
.dTabs{display:flex;gap:4px;margin:0 auto;padding:4px;border-radius:12px;background:var(--cell)}.dTabs button{height:42px;padding:0 21px;border:0;border-radius:9px;background:none;font:600 16px Inter,sans-serif}.dTabs button:hover{background:var(--line)}.dTabs button[aria-selected=true]{background:var(--ink);color:var(--panel)}
.dTop .ghost{height:42px;font-size:14px}
#dRec{height:48px;padding:0 18px;border-radius:11px;border:2px solid #e5484d;background:none;font:600 15px Inter,sans-serif;white-space:nowrap;font-variant-numeric:tabular-nums}#dRec::before{content:'';display:inline-block;width:13px;height:13px;margin-right:10px;border-radius:50%;background:#e5484d;vertical-align:-1px}#dRec:hover{background:#e5484d33}#dRec.on{background:#e5484d;color:#fff}#dRec.on::before{border-radius:2px;background:#fff}
.dPage{display:flex;flex-direction:column;gap:11px;min-height:0}.dPage[hidden]{display:none}
.dRow{display:flex;align-items:center;gap:10px 14px;flex-wrap:wrap}.dRow .gap{flex:1 1 0}.dSay{color:var(--mute);font-size:14px;margin:0}
.desk .ghost,.desk .tg{height:38px;font-size:14px;white-space:nowrap}.desk .ctl{font-size:14px}.desk .seg button{font-size:14px}
.desk #stPats button{width:42px;height:38px;font-size:16px;font-weight:700}
.desk #stRack{min-width:0;gap:6px}.desk .scroll{overflow:visible}.desk .chname{font-size:14px}
.desk[data-page=beat] .chrow{grid-template-columns:132px 34px minmax(0,1fr);gap:8px}.desk[data-page=beat] .chrow>:is(.solo,input){display:none}
.desk[data-page=beat] :is(.chname,.ms,.stp button){height:37px}.desk[data-page=beat] .stp{gap:4px}.desk .stp button{border-radius:5px;font-size:12px}.desk .stp button.b{margin-left:7px}
.desk[data-page=beat].fine :is(.chname,.ms,.stp button){height:21px;font-size:12px}.desk[data-page=beat].fine #stRack{gap:3px}.desk:not(.fine) .dFine{display:none}.dFine{border-top:1px solid var(--line);padding-top:9px}.dFine #stGraph{height:66px}
.desk[data-page=mix] .chrow{grid-template-columns:132px 40px 40px minmax(0,1.5fr) minmax(0,1fr);gap:10px}.desk[data-page=mix] .stp{display:none}.desk[data-page=mix] :is(.chname,.ms){height:36px}
.dMix{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:8px 40px}.dMix h3{margin:0;font:600 14px Inter,sans-serif;color:var(--mute)}.dHead{display:grid;grid-template-columns:132px 40px 40px minmax(0,1.5fr) minmax(0,1fr);gap:10px;font-size:13px;color:var(--mute);text-align:center;margin-bottom:6px}.dMix .mix{font-size:15px;gap:13px 14px}.dMix .dRow{margin-top:16px}
.desk[data-page=song] .arrHead div{height:var(--lh);font-size:13px}.desk[data-page=song] .arrHead .ar{height:24px}.desk[data-page=song] .arrHead .aa{height:var(--ah)}.desk .arrTip{margin:0;font-size:14px}
.desk .keys{grid-template-columns:repeat(4,minmax(0,150px));grid-template-rows:64px;gap:10px}.desk .keys button{grid-area:auto!important;font-size:14px}.desk .lane{height:200px}
.dMore{display:grid;grid-template-columns:1fr 1fr;gap:14px 34px;align-items:start}.dMore details{padding:12px 16px;border:1px solid var(--line);border-radius:11px;font-size:14px;color:var(--mute)}.dMore .row{margin:9px 0 0}
.desk #status{font-size:14px}
@media(max-width:760px){body.roomview.onscreen #dock.desk{padding:0 10px 10px!important;gap:10px;grid-template-rows:auto auto auto;align-content:start}
.onscreen .dTop{position:sticky;top:0;z-index:3;margin:0 -10px;padding:10px;flex-wrap:wrap;gap:8px;background:#101116;border-bottom:1px solid var(--line)}.onscreen .dTop .primary{min-width:92px;height:42px;font-size:15px}.onscreen .dPos{min-width:0;flex:1;font-size:15px}.onscreen .dPos small{font-size:12px}.onscreen .dTabs{order:9;flex-basis:100%;margin:0}.onscreen .dTabs button{flex:1;padding:0;height:38px;font-size:14px}.onscreen .dTop #snd{display:none}.onscreen #dRec{height:42px;padding:0 12px;font-size:14px}
.onscreen .dPage{gap:10px}.onscreen .dRow{gap:8px}.onscreen .dRow .gap{display:none}.onscreen .desk .ghost,.onscreen .desk .tg{padding:0 11px}.onscreen .desk #stLen button{padding:0 10px}.onscreen .desk .stlow,.onscreen .dMix,.onscreen .dMore{grid-template-columns:minmax(0,1fr)}
.onscreen .desk[data-page=beat] .chrow{grid-template-columns:84px minmax(0,1fr);grid-template-rows:auto 1fr;gap:4px 8px}.onscreen .desk[data-page=beat] .stp{grid-column:2;grid-row:1/3;grid-template-columns:repeat(8,minmax(0,1fr))}.onscreen .desk[data-page=beat] .chname{padding:0 6px;font-size:13px}.onscreen .desk[data-page=beat] .chname small{display:none}.onscreen .desk[data-page=beat] .ms{height:28px;width:40px}.onscreen .desk[data-page=beat] #stRack{gap:12px}.onscreen .desk[data-page=beat].fine :is(.chname,.stp button){height:30px}
.onscreen .desk #stPats button{width:36px}.onscreen .dHead,.onscreen .desk[data-page=mix] .chrow{grid-template-columns:92px 34px 34px minmax(0,1.3fr) minmax(0,1fr);gap:6px}.onscreen .desk .keys{grid-template-columns:repeat(4,minmax(0,1fr))}}`;
  document.head.append(css); dock.classList.add('desk'); dock.scrollTop = 0;

  /* ---------- the bar on top ---------- */
  const top = el(`<header class="dTop"><div class="dPos"><span>Bar 1 · 1</span><small>0:00</small></div><nav class="dTabs" role="tablist" aria-label="Pages of the control screen">${PAGES.map(([k, n, t]) => `<button type="button" role="tab" id="dt-${k}" data-page="${k}" aria-controls="dp-${k}" title="${t}">${n}</button>`).join('')}</nav><button type="button" id="dRec">Record your voice</button></header>`);
  top.prepend($('#play')); top.insertBefore($('#snd'), top.lastChild); const posB = top.querySelector('.dPos span'), posT = top.querySelector('.dPos small'), recB = top.lastChild;
  const pg = {}, main = dock.querySelector('.main'); for (const [k, , t] of PAGES) { pg[k] = el(`<section class="dPage" id="dp-${k}" role="tabpanel" aria-labelledby="dt-${k}" hidden></section>`); pg[k].dataset.say = t; }
  const row = (...n) => { const r = el('<div class="dRow"></div>'); r.append(...n.flat()); return r; }, gap = () => el('<span class="gap"></span>'), text = t => el(`<p class="dSay">${t}</p>`), lab = id => $(id).closest('label') || $(id);
  const pats = $('#stPats'), rack = $('#stRack').parentElement, undo = [$('#stUndo'), $('#stRedo')], low = document.querySelector('.stlow').children, fine = low[0], mix = low[1], put = $('#stPut'), off = el('<button type="button" class="ghost">Remove block</button>'), fineB = el('<button type="button" class="tg" aria-pressed="false">Fine tuning</button>');
  off.onclick = () => K.unput();
  $('#stRec').textContent = '● Keep what I play'; $('#stRec').title = 'On: what you play on the keys, the drums or the row names while the music runs is written into the part'; $('#stClr').textContent = 'Clear'; $('#stDup').textContent = 'Copy to a new part'; $('#stClr').title = 'Empty this part. Undo brings it back'; $('#stDuck').textContent = 'Kick pushes the backing down'; $('#backCtl').lastChild.textContent = ' Backing track';

  /* ---------- Beat ---------- */
  const len = $('#stLen'), partL = el('<b>Part</b>'), beatRow = row(gap(), len, lab('#stSwing'), $('#stMetro'), $('#stRec')); fine.classList.add('dFine'); fine.querySelector('.row span').textContent = 'of the row you clicked last. Drag across the bars to draw.';
  const samples = el(`<div class="seg" role="group" aria-label="Sample beats">${[['starter', 'Starter'], ['four', 'Four on the floor'], ['half', 'Half-time']].map(([k, n]) => `<button type="button" data-sample="${k}" title="Fills this part with a ready beat. Undo brings yours back">${n}</button>`).join('')}</div>`); samples.onclick = e => { const b = e.target.closest('[data-sample]'); if (b) { K.sample(b.dataset.sample); b.blur(); if (!K.at().playing) $('#play').click(); } };
  const own = text(''), beatFoot = row(el('<b>Sample beat</b>'), samples, gap(), fineB, $('#stDup'), $('#stClr')); pg.beat.append(beatRow, own, beatFoot, fine);
  fineB.onclick = () => { const on = dock.classList.toggle('fine'); fineB.setAttribute('aria-pressed', on); D.relayout(); };
  /* ---------- Song ---------- */
  const songRow = row($('#stLoop'), gap(), off), tip = document.querySelector('.arrTip'), takes = $('#takeRow'); put.classList.add('ghost'); songRow.insertBefore(put, songRow.firstChild);
  tip.textContent = touch ? 'Tap an empty track to put the part there. Drag a block to move it, its right end to stretch it. Drag along the bar numbers to loop.' : 'Drag a letter onto a track, or click an empty one. Drag a block to move it, its right end to stretch it; a right-click removes it. Drag along the bar numbers to loop.';
  pg.song.append(songRow, document.querySelector('.arr'), tip, takes);
  /* ---------- Mixer ---------- */
  const mixL = el('<div><div class="dHead"><span></span><span>Mute</span><span>Solo</span><span>Volume</span><span>Left – right</span></div></div>'), mixR = el('<div></div>'), mixG = el('<div class="dMix"></div>'), copy = $('#stCopy'); mixR.append(mix.querySelector('.mix'), row($('#stDuck')), row($('#backCtl')), row($('#bpmCtl'))); mixG.append(mixL, mixR); pg.mix.append(mixG);
  /* ---------- Feel, More ---------- */
  pg.feel.append($('#feelView'), $('#keys')); const more = el('<div class="dMore"></div>'); $('#projectFiles').open = true; more.append($('#projectFiles'), $('#exchange'), row(copy), row(lab('#recock'), text('How long a ball launcher of the machine needs before it can fire again'))); pg.more.append(text('Keep your work as a file, or bring one back. Your own recordings stay in this page.'), more);
  const foot = $('#status'); main.before(top); for (const k in pg) main.append(pg[k]); main.append($('#storageWarning')); main.after(foot);

  let now = '', busy = false;
  function sizes() { const phone = narrow.matches; pg.song.style.setProperty('--lh', phone ? '34px' : '40px'); pg.song.style.setProperty('--ah', phone ? '44px' : '46px'); K.size({ LH: phone ? 34 : 40, AH: phone ? 44 : 46, BW: 30, fitBars: !phone }); }
  function show(p) {
    if (now === p) return; now = p; dock.dataset.page = p; for (const [k] of PAGES) { pg[k].hidden = k !== p; const b = top.querySelector(`[data-page=${k}]`); b.setAttribute('aria-selected', k === p); b.tabIndex = k === p ? 0 : -1; }
    if (p === 'beat') { beatRow.prepend(partL, pats); beatFoot.before(rack); beatFoot.insertBefore(undo[0], fineB); beatFoot.insertBefore(undo[1], fineB); } else if (p === 'song') { songRow.prepend(partL, pats); songRow.insertBefore(undo[0], off); songRow.insertBefore(undo[1], off); } else if (p === 'mix') mixL.append(rack);
    D.relayout(); if (p === 'song') requestAnimationFrame(() => K.draw());
  }
  // from the outside: what plays now decides which page it is
  function sync() { if (busy) return; if (K.isNative()) return; const m = K.mode(), st = K.st(); if (m === 'feel') show('feel'); else if (now === 'feel' || now === 'beat' && st.song || now === 'song' && !st.song) show(st.song ? 'song' : 'beat'); }
  function page(p) {
    busy = true; if (p === 'feel') { if (K.mode() !== 'feel') K.setMode('feel'); } else { if (K.mode() !== 'create') K.setMode('create'); if (p === 'beat' && K.st().song) K.setSong(false); if (p === 'song' && !K.st().song) K.setSong(true); } busy = false; show(p); K.status(PAGES.find(q => q[0] === p)[2]);
  }
  top.querySelector('nav').onclick = e => { const b = e.target.closest('button'); if (b) page(b.dataset.page); };
  top.querySelector('nav').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const i = PAGES.findIndex(q => q[0] === now), k = PAGES[(i + d + PAGES.length) % PAGES.length][0]; page(k); top.querySelector(`[data-page=${k}]`).focus(); };
  recB.onclick = () => { D.record(); recB.blur(); };

  let last = 0, said = '';
  function tick(t) {
    if (t - last < .08) return; last = t; const { n, playing, sec } = K.at(), feel = K.mode() === 'feel', s = `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`, st = K.st(), b = feel ? 'Feel track' : `Bar ${Math.floor(n / 16) + 1} · ${Math.floor(n % 16 / 4) + 1}`;
    if (posB.textContent !== b) posB.textContent = b; const u = feel ? s : `${s} · ${st.song ? 'song' : 'part ' + K.letters[st.view]}`; if (posT.textContent !== u) posT.textContent = u; if (dock.classList.contains('running') !== playing) dock.classList.toggle('running', playing);
    const r = tk.short() || (tk.get() && 'Record again') || 'Record your voice'; if (recB.textContent !== r) { recB.textContent = r; recB.classList.toggle('on', tk.busy()); }
    const T = tk.part(st.view), o = T ? `Part ${K.letters[st.view]} is your own recording, ${T.bars} bar${T.bars === 1 ? '' : 's'} long. What you add here plays along with it.` : ''; if (o !== said) { said = o; own.textContent = o; own.hidden = !o; D.relayout(); }
  }
  own.hidden = true; sizes(); narrow.addEventListener('change', () => { sizes(); K.draw(); D.relayout(); });
  const api = window.__desk = { page, tick, sync, pads: () => now === 'beat' && !dock.classList.contains('fine') };
  // The room begins with a beat going round. Whoever has built a song here before finds the song
  let had = false; try { had = !!localStorage.getItem('pulsync-studio-v1'); } catch (e) { } busy = true; const st = K.st(); if (!had) st.view = 0; const song = had && st.song; K.setCv('studio'); if (st.song !== song) K.setSong(song); busy = false; show(K.mode() === 'feel' ? 'feel' : song ? 'song' : 'beat'); K.status(PAGES[song ? 1 : 0][2]);
  return api;
};
