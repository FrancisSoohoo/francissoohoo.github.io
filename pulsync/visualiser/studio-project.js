// AI-assisted Stage 4 (Claude Code): PULSYNC Studio project format version 1.
// Shared by the page and the Node tests. No DOM, storage or network access here.
// A project file holds the complete Studio composition. The native payload is the
// musical subset Bela plays. Neither holds session tokens or transient playback state.
const STUDIO = Object.freeze({
  format:'pulsync-studio-project', version:1, payload:1,
  channels:Object.freeze(['kick','snare','bass','hihat','clap','openhat','rim','808']),
  names:Object.freeze(['Kick','Snare','Bass','Hi-hat','Clap','Open hat','Rim','808']),
  letters:'ABCDEFGH', patterns:8, steps:32, lanes:4, maxClips:256, maxBars:64,
  rate:44100, bpm:90, backingFrames:5703600,
  maxFileBytes:262144, maxPayloadBytes:131072, chunkChars:4096, maxChunks:64,
  defaultSeed:0x5eed1
});

const studioPlain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const studioUnit = x => Number.isFinite(x) && x >= 0 && x <= 1;
const studioInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

// Steps in one pass of the arrangement. The backing fixes 776 steps (48.5 bars) at 90 BPM.
function studioTotalSteps(backing, bpm = STUDIO.bpm, rate = STUDIO.rate) {
  return backing ? Math.round(STUDIO.backingFrames / (rate * 15 / bpm)) : STUDIO.maxBars * 16;
}
const studioBars = backing => Math.ceil(studioTotalSteps(backing) / 16);

function studioKeys(o, allowed, where) {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw Error(`Unexpected field "${k}" in ${where}.`);
}

// Validate and return a normalised copy. Throws an Error with a reader-facing message.
// Nothing outside the returned copy is touched, so a rejection changes nothing.
function checkProject(data) {
  const fail = m => { throw Error(m); };
  if (!studioPlain(data)) fail('Not a PULSYNC Studio project.');
  if (data.format === 'pulsync-bar-v1') fail('This is a legacy one-bar file. Open it with One-bar exchange (legacy).');
  if (data.format !== STUDIO.format) fail('Not a PULSYNC Studio project.');
  if (!Number.isInteger(data.version) || data.version < 1) fail('Missing or invalid project version.');
  if (data.version > STUDIO.version)
    fail(`Project version ${data.version} is newer than this PULSYNC, which reads version ${STUDIO.version}. Nothing was changed.`);
  studioKeys(data, ['format','version','saved','tempo','length','swing','mode','pattern','channels',
    'patterns','clips','loop','mixer','preferences'], 'the project');
  if (data.saved !== undefined && (typeof data.saved !== 'string' || data.saved.length > 64)) fail('Invalid saved time.');
  const t = data.tempo;
  if (!studioPlain(t) || typeof t.backing !== 'boolean' || !Number.isFinite(t.bpm) || t.bpm < 50 || t.bpm > 200)
    fail('Tempo must give a BPM from 50 to 200 and whether the backing loop is on.');
  studioKeys(t, ['bpm','backing'], 'tempo');
  if (t.backing && t.bpm !== STUDIO.bpm) fail('The backing loop plays at 90 BPM only.');
  if (![16,32].includes(data.length)) fail('Pattern length must be 16 or 32 steps.');
  if (!studioInt(data.swing, 0, 100)) fail('Swing must be a whole number from 0 to 100.');
  if (!['song','pattern'].includes(data.mode)) fail('Play mode must be song or pattern.');
  if (!studioInt(data.pattern, 0, 7)) fail('Selected pattern must be A–H.');
  if (data.channels !== undefined && JSON.stringify(data.channels) !== JSON.stringify(STUDIO.channels))
    fail('Channels must be ' + STUDIO.channels.join(', ') + ' in that order.');
  if (!Array.isArray(data.patterns) || data.patterns.length !== 8) fail('A project holds exactly eight patterns, A–H.');
  const patterns = data.patterns.map((p, i) => {
    if (!studioPlain(p) || !Array.isArray(p.steps) || p.steps.length !== 8) fail(`Pattern ${STUDIO.letters[i]} needs eight channel rows.`);
    studioKeys(p, ['name','steps'], 'pattern ' + STUDIO.letters[i]);
    if (p.name !== undefined && p.name !== STUDIO.letters[i]) fail(`Pattern ${i + 1} must be named ${STUDIO.letters[i]}.`);
    return {name:STUDIO.letters[i], steps:p.steps.map((row, c) => {
      if (!Array.isArray(row) || row.length !== 32) fail(`Pattern ${STUDIO.letters[i]} ${STUDIO.names[c]} needs 32 steps.`);
      return row.map((cell, k) => {
        const where = `pattern ${STUDIO.letters[i]} ${STUDIO.names[c]} step ${k + 1}`;
        if (!Array.isArray(cell) || cell.length !== 4) fail('Each step is [on, velocity, pitch, chance] at ' + where + '.');
        const [o, v, pitch, chance] = cell;
        if (o !== 0 && o !== 1) fail('Step on must be 0 or 1 at ' + where + '.');
        if (!studioUnit(v)) fail('Velocity must be 0–1 at ' + where + '.');
        if (!studioInt(pitch, -12, 12)) fail('Pitch must be a whole number of semitones from −12 to +12 at ' + where + '.');
        if (!studioUnit(chance)) fail('Chance must be 0–1 at ' + where + '.');
        return [o, v, pitch, chance];
      });
    })};
  });
  const bars = studioBars(t.backing);
  if (!Array.isArray(data.clips) || data.clips.length > STUDIO.maxClips) fail(`Clips must be a list of at most ${STUDIO.maxClips}.`);
  const clips = data.clips.map((c, k) => {
    if (!studioPlain(c)) fail(`Clip ${k + 1} is not an object.`);
    studioKeys(c, ['lane','bar','bars','pattern'], 'clip ' + (k + 1));
    if (!studioInt(c.lane, 0, 3) || !studioInt(c.pattern, 0, 7) || !studioInt(c.bar, 0, bars - 1) ||
        !studioInt(c.bars, 1, bars) || c.bar + c.bars > bars)
      fail(`Clip ${k + 1} must sit on tracks 1–4 inside bars 1–${bars} and reference pattern A–H.`);
    return {lane:c.lane, bar:c.bar, bars:c.bars, pattern:c.pattern};
  });
  for (const a of clips) for (const b of clips)
    if (a !== b && a.lane === b.lane && a.bar < b.bar + b.bars && b.bar < a.bar + a.bars)
      fail(`Two clips overlap on track ${a.lane + 1}. Each track holds one clip per bar.`);
  const l = data.loop;
  if (!studioPlain(l) || typeof l.enabled !== 'boolean' || !studioInt(l.start, 0, bars - 1) ||
      !studioInt(l.end, 1, bars) || l.end <= l.start) fail(`Loop must start before it ends, inside bars 1–${bars}.`);
  studioKeys(l, ['enabled','start','end'], 'loop');
  const m = data.mixer;
  if (!studioPlain(m) || !Array.isArray(m.channels) || m.channels.length !== 8) fail('Mixer needs eight channel strips.');
  studioKeys(m, ['channels','master','filter','reverb','delay','duck'], 'mixer');
  const strips = m.channels.map((s, c) => {
    if (!studioPlain(s) || !studioUnit(s.volume) || !Number.isFinite(s.pan) || Math.abs(s.pan) > 1 ||
        typeof s.mute !== 'boolean' || typeof s.solo !== 'boolean') fail(`Invalid mixer strip for ${STUDIO.names[c]}.`);
    studioKeys(s, ['volume','pan','mute','solo'], 'mixer strip ' + STUDIO.names[c]);
    return {volume:s.volume, pan:s.pan, mute:s.mute, solo:s.solo};
  });
  if (![m.master, m.filter, m.reverb].every(studioUnit) || !Number.isFinite(m.delay) || m.delay < 0 || m.delay > .8 ||
      typeof m.duck !== 'boolean') fail('Master, filter and reverb must be 0–1, delay 0–0.8 and duck on or off.');
  const pref = data.preferences === undefined ? {} : data.preferences;
  if (!studioPlain(pref)) fail('Invalid preferences.');
  studioKeys(pref, ['record','metronome','selected','lane','euclid'], 'preferences');
  const preferences = {
    record:pref.record === undefined ? true : !!pref.record, metronome:!!pref.metronome,
    selected:studioInt(pref.selected, 0, 7) ? pref.selected : 0,
    lane:['v','p','c'].includes(pref.lane) ? pref.lane : 'v',
    euclid:studioInt(pref.euclid, 1, data.length) ? pref.euclid : Math.min(5, data.length)
  };
  return {format:STUDIO.format, version:STUDIO.version, ...(data.saved ? {saved:data.saved} : {}),
    tempo:{bpm:t.bpm, backing:t.backing}, length:data.length, swing:data.swing, mode:data.mode, pattern:data.pattern,
    channels:STUDIO.channels.slice(), patterns, clips, loop:{enabled:l.enabled, start:l.start, end:l.end},
    mixer:{channels:strips, master:m.master, filter:m.filter, reverb:m.reverb, delay:m.delay, duck:m.duck}, preferences};
}

// Studio page state (the localStorage shape) to a version 1 project.
function projectFromStudio(st, tempo) {
  const bars = studioBars(tempo.backing);
  const loopStart = studioInt(st.lA, 0, bars - 1) ? st.lA : 0;
  const loopEnd = studioInt(st.lB, loopStart + 1, bars) ? st.lB : Math.min(bars, loopStart + 1);
  return checkProject({format:STUDIO.format, version:STUDIO.version, saved:new Date().toISOString(),
    tempo:{bpm:tempo.bpm, backing:!!tempo.backing}, length:st.len, swing:st.swing, mode:st.song ? 'song' : 'pattern',
    pattern:st.view, channels:STUDIO.channels.slice(),
    patterns:st.pats.map((p, i) => ({name:STUDIO.letters[i], steps:p.map(row => row.map(c => [c.o ? 1 : 0, c.v, c.p, c.c]))})),
    clips:(st.clips || []).map(c => ({lane:c.l, bar:c.bar, bars:c.n, pattern:c.p})),
    loop:{enabled:!!st.loop, start:loopStart, end:loopEnd},
    mixer:{channels:st.ch.map(c => ({volume:c.vol, pan:c.pan, mute:!!c.m, solo:!!c.s})),
      master:st.mv, filter:st.cut, reverb:st.rev, delay:st.dly, duck:!!st.duck},
    preferences:{record:!!st.rec, metronome:!!st.metro, selected:st.sel, lane:st.lane, euclid:st.k}});
}

// Version 1 project to Studio page state. Display-only fields come from the previous state.
function studioFromProject(p, previous = {}) {
  return {pats:p.patterns.map(pt => pt.steps.map(row => row.map(([o, v, pitch, c]) => ({o, v, p:pitch, c})))),
    view:p.pattern, len:p.length, swing:p.swing, rec:p.preferences.record, song:p.mode === 'song',
    metro:p.preferences.metronome, slots:Array.isArray(previous.slots) ? previous.slots.slice() : [0,0,0,1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1],
    ch:p.mixer.channels.map(s => ({vol:s.volume, pan:s.pan, m:s.mute ? 1 : 0, s:s.solo ? 1 : 0})),
    sel:p.preferences.selected, lane:p.preferences.lane, k:p.preferences.euclid,
    mv:p.mixer.master, cut:p.mixer.filter, rev:p.mixer.reverb, dly:p.mixer.delay, duck:p.mixer.duck,
    clips:p.clips.map(c => ({l:c.lane, bar:c.bar, n:c.bars, p:c.pattern})),
    loop:p.loop.enabled, lA:p.loop.start, lB:p.loop.end, full:!!previous.full};
}

// Open a file: a version 1 project, or a legacy Studio save (the browser storage shape).
function readProjectFile(text, legacyCheck) {
  if (typeof text !== 'string' || text.length > STUDIO.maxFileBytes) throw Error('Project file too large (limit 256 KB).');
  let data;
  try { data = JSON.parse(text); } catch { throw Error('Invalid JSON · choose a saved PULSYNC Studio project.'); }
  if (studioPlain(data) && data.format === undefined && legacyCheck && legacyCheck(data))
    return {project:projectFromStudio(data, {bpm:STUDIO.bpm, backing:true}), legacy:true};
  return {project:checkProject(data), legacy:false};
}

const studioAudible = (mix, c) => !mix.channels[c].mute && (!mix.channels.some(s => s.solo) || mix.channels[c].solo);
const studioActive = (p, c) => p.patterns.some(pt => pt.steps[c].some(cell => cell[0] && cell[1] > 0));

function projectSummary(p) {
  const total = studioTotalSteps(p.tempo.backing, p.tempo.bpm), sd = 15 / p.tempo.bpm;
  const used = new Set(p.mode === 'song' ? p.clips.map(c => c.pattern) : [p.pattern]);
  const notes = [...used].reduce((n, i) => n + p.patterns[i].steps.reduce((m, row) =>
    m + row.slice(0, p.length).filter(c => c[0]).length, 0), 0);
  const channels = STUDIO.names.filter((_, c) => [...used].some(i => p.patterns[i].steps[c].slice(0, p.length).some(x => x[0])));
  const lanes = new Set(p.clips.map(c => c.lane));
  const span = p.loop.enabled ? [p.loop.start * 16, Math.min(p.loop.end * 16, total)] : [0, total];
  return {seconds:total * sd, steps:total, bars:total / 16, loopSeconds:(span[1] - span[0]) * sd,
    patterns:[...used].sort().map(i => STUDIO.letters[i]), notes, channels, lanes:lanes.size, clips:p.clips.length,
    text:`${p.mode === 'song' ? 'Song' : 'Pattern ' + STUDIO.letters[p.pattern]} · ${(total / 16).toFixed(1)} bars · ` +
      `${Math.round(total * sd)} s${p.loop.enabled ? ` · loop bars ${p.loop.start + 1}–${p.loop.end}` : ''} · ` +
      `patterns ${[...used].sort().map(i => STUDIO.letters[i]).join('') || 'none'} · ${p.clips.length} clips on ${lanes.size} tracks · ` +
      `${notes} notes · ${channels.length ? channels.join(', ') : 'no channels'} · ${p.length} steps · swing ${p.swing}%`};
}

// Compact native payload. Field order is fixed so equal projects give equal CRCs.
function nativePayload(p, seed = STUDIO.defaultSeed) {
  if (!studioInt(seed, 1, 0xffffffff)) throw Error('Invalid chance seed.');
  return JSON.stringify({v:STUDIO.payload, bpm:p.tempo.bpm, backing:p.tempo.backing ? 1 : 0, len:p.length,
    swing:p.swing, song:p.mode === 'song' ? 1 : 0, pattern:p.pattern, seed,
    loop:[p.loop.enabled ? 1 : 0, p.loop.start, p.loop.end],
    mix:p.mixer.channels.map(s => [s.volume, s.pan, s.mute ? 1 : 0, s.solo ? 1 : 0]),
    master:[p.mixer.master, p.mixer.filter, p.mixer.reverb, p.mixer.delay, p.mixer.duck ? 1 : 0],
    clips:p.clips.map(c => [c.lane, c.bar, c.bars, c.pattern]),
    pats:p.patterns.map(pt => pt.steps)});
}

// Native payload (sent or read back) to a project with default preferences.
function projectFromPayload(text) {
  if (typeof text !== 'string' || text.length > STUDIO.maxPayloadBytes) throw Error('Arrangement payload too large.');
  let d;
  try { d = JSON.parse(text); } catch { throw Error('Arrangement payload is not valid JSON.'); }
  if (!studioPlain(d) || d.v !== STUDIO.payload) throw Error('Unsupported arrangement payload version.');
  const arr = (x, n) => Array.isArray(x) && (n === undefined || x.length === n);
  if (!arr(d.loop, 3) || !arr(d.mix, 8) || !arr(d.master, 5) || !arr(d.clips) || !arr(d.pats, 8) || !studioInt(d.seed, 1, 0xffffffff))
    throw Error('Arrangement payload is incomplete.');
  const project = checkProject({format:STUDIO.format, version:STUDIO.version,
    tempo:{bpm:d.bpm, backing:d.backing === 1}, length:d.len, swing:d.swing, mode:d.song === 1 ? 'song' : 'pattern',
    pattern:d.pattern, patterns:d.pats.map((steps, i) => ({name:STUDIO.letters[i], steps})),
    clips:d.clips.map(c => arr(c, 4) ? {lane:c[0], bar:c[1], bars:c[2], pattern:c[3]} : null),
    loop:{enabled:d.loop[0] === 1, start:d.loop[1], end:d.loop[2]},
    mixer:{channels:d.mix.map(s => arr(s, 4) ? {volume:s[0], pan:s[1], mute:s[2] === 1, solo:s[3] === 1} : null),
      master:d.master[0], filter:d.master[1], reverb:d.master[2], delay:d.master[3], duck:d.master[4] === 1}});
  return {project, seed:d.seed};
}

// Equality at the precision Bela stores (32-bit float). Preferences are page-only.
function sameMusic(a, b) {
  const f = x => typeof x === 'number' ? Math.fround(x) : x;
  const walk = (x, y) => Array.isArray(x) ? Array.isArray(y) && x.length === y.length && x.every((v, i) => walk(v, y[i])) :
    studioPlain(x) ? studioPlain(y) && Object.keys(x).length === Object.keys(y).length && Object.keys(x).every(k => walk(x[k], y[k])) :
    f(x) === f(y);
  const strip = p => ({tempo:p.tempo, length:p.length, swing:p.swing, mode:p.mode, pattern:p.pattern,
    patterns:p.patterns, clips:p.clips, loop:p.loop, mixer:p.mixer});
  return walk(strip(a), strip(b));
}

function crc32(text) {
  let crc = ~0;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) & 0xff;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (~crc) >>> 0;
}

// What Bela can play. Blocking items stop the transfer; notes explain differences.
function nativeCompatibility(p, s, payloadLength) {
  const blocking = [], notes = [];
  const limits = s?.arrangement_limits;
  if (!s || s.arrangement_capability !== 1 || !limits) {
    blocking.push('This Bela build has no Studio arrangement support. Rebuild with the Stage 4 project, or use the legacy one-bar export by explicit choice.');
    return {blocking, notes};
  }
  if (s.mode !== 'create') blocking.push('Switch Bela to CREATE first.');
  if (p.tempo.bpm !== s.bpm || !Number.isInteger(s.bpm)) blocking.push(`Bela plays at ${s.bpm} BPM. This project is at ${p.tempo.bpm} BPM.`);
  if (p.tempo.backing && !s.backing_loaded) blocking.push('Bela has no CREATE backing loaded. Turn the backing loop off in Studio or restore create_backing.wav.');
  const extra = [4,5,6,7].filter(c => studioActive(p, c));
  if (extra.length && !s.studio_voices)
    blocking.push(`Bela is missing the extra voice samples (${extra.map(c => STUDIO.names[c]).join(', ')}). Nothing will be dropped silently, so the transfer is blocked.`);
  if (payloadLength > limits.max_bytes) blocking.push(`Arrangement is ${payloadLength} bytes; Bela accepts ${limits.max_bytes}.`);
  if (p.clips.length > limits.max_clips) blocking.push(`Bela accepts ${limits.max_clips} clips.`);
  if (p.mixer.reverb > 0) notes.push('Reverb uses Bela\'s approximate native reverb. The browser uses a random convolution that differs every session.');
  if (p.patterns.some(pt => pt.steps.some(row => row.some(c => c[0] && c[3] > 0 && c[3] < 1))))
    notes.push('Chance steps use Bela\'s seeded generator, so the pattern of skipped notes differs from the browser.');
  if (extra.some(c => p.patterns.some(pt => pt.steps[c].some(x => x[0] && x[2]))))
    notes.push('Pitched Clap, Open hat, Rim or 808 notes are resampled on Bela, so their length changes with pitch.');
  notes.push('Bela has no output compressor; levels follow the Studio mixer relative to the native voice level.');
  if (p.preferences.metronome) notes.push('The metronome is a Studio monitoring aid and is not sent.');
  notes.push('The live four-voice recording pattern on Bela is kept and keeps playing over the arrangement. Clear it separately if needed.');
  return {blocking, notes};
}

// Reference schedule: exactly the order and timing the native player uses, from Play
// at rest. rate and bpm must give a whole number of frames per minute ratio; chance
// uses xorshift32 seeded per Play. Returns triggers for all eight channels.
function referenceSchedule(p, {seed = STUDIO.defaultSeed, frames, rate = STUDIO.rate, backingFrames = STUDIO.backingFrames} = {}) {
  const bpm = p.tempo.bpm;
  if (!Number.isInteger(rate) || !Number.isInteger(bpm)) throw Error('Integer rate and BPM required.');
  const deadline = n => Math.ceil(n * rate * 15 / bpm - 1e-9);
  const total = p.tempo.backing ? Math.round(backingFrames / (rate * 15 / bpm)) : STUDIO.maxBars * 16;
  const loopFrames = p.tempo.backing ? backingFrames : deadline(total);
  const loopEnd = Math.min(p.loop.end * 16, total), loopStart = p.loop.start * 16;
  const swing = Math.round(p.swing / 100 * .5 * rate * 15 / bpm);
  const audible = [...Array(8)].map((_, c) => studioAudible(p.mixer, c));
  let x = seed >>> 0;
  const random = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  let position = 0, step = 0;
  if (p.loop.enabled && (step < loopStart || step >= loopEnd)) { step = loopStart; position = deadline(step); }
  let next = deadline(step);
  const out = [], pending = [];
  for (let elapsed = 0; elapsed < frames; elapsed++) {
    for (let i = 0; i < pending.length; i++) if (--pending[i].left === 0) {
      out.push({...pending[i].e, elapsed, position}); pending.splice(i--, 1);
    }
    if (position === next) {
      const bar = Math.floor(step / 16);
      const plays = p.mode === 'song' ?
        p.clips.filter(c => bar >= c.bar && bar < c.bar + c.bars).map(c => [c.pattern, (step - c.bar * 16) % p.length]) :
        [[p.pattern, step % p.length]];
      for (const [pat, i] of plays) for (let c = 0; c < 8; c++) {
        const [o, v, pitch, chance] = p.patterns[pat].steps[c][i];
        if (!o || !(Math.fround(v) > 0) || !audible[c]) continue;
        if (Math.fround(chance) < 1 && !(Math.fround(chance) > 0 && random() < Math.fround(chance))) continue;
        const e = {step, channel:c, velocity:Math.fround(v), pitch, pattern:pat, index:i};
        if (i % 2 && swing) pending.push({e, left:swing}); else out.push({...e, elapsed, position});
      }
      next = deadline(++step);
    }
    ++position;
    if (p.loop.enabled && position === deadline(loopEnd)) { step = loopStart; position = deadline(step); next = position; }
    else if (position === loopFrames) { step = 0; position = 0; next = 0; }
  }
  return out;
}

if (typeof module !== 'undefined') module.exports = {STUDIO, checkProject, projectFromStudio, studioFromProject,
  readProjectFile, projectSummary, nativePayload, projectFromPayload, sameMusic, crc32, nativeCompatibility,
  referenceSchedule, studioTotalSteps, studioBars, studioAudible};
