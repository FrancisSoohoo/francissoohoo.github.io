// One Gui session, one outstanding request, one bounded musical intent.
// The Gui admission reply has no request ID. Only a later audio snapshot proves execution.
class LiveBela {
  static endpoint(host, port) {
    const labels = host.split('.');
    if (!/^[1-9]\d{0,4}$/.test(port) || +port > 65535 || host.length > 253 ||
        labels.some(x => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(x)) ||
        (/^[\d.]+$/.test(host) && (labels.length !== 4 || labels.some(x => +x > 255)))) return null;
    try {
      const url = new URL('ws://' + host + ':' + port + '/gui_control');
      return url.hostname === host.toLowerCase() ? url.href : null;
    } catch { return null; }
  }

  static valid(s) {
    const count = x => typeof x === 'string' && /^\d{1,20}$/.test(x);
    const voice = v => Number.isInteger(v) && v >= 0 && v < 4;
    return [s.revision,s.frame,s.elapsed,s.duration_frames,s.bar,s.events,s.feel_cursor,s.feel_count,s.ack].every(count)
      && Number.isFinite(s.rate) && s.rate > 0 && Number.isFinite(s.bpm) && s.bpm > 0
      && ['create','feel'].includes(s.mode) && ['create','feel'].includes(s.requested_mode) && [0,1,2,3,4,5].includes(s.transport)
      && s.running === (s.transport === 2) && typeof s.ready === 'boolean'
      && typeof s.execution_accepted === 'boolean'
      && (s.mode === 'feel' ? s.step === -1 : Number.isInteger(s.step) && s.step >= 0 && s.step < 16)
      && Array.isArray(s.pattern) && s.pattern.length === 4
      && s.pattern.every(row => Array.isArray(row) && row.length === 16 && row.every(v => Number.isFinite(v) && v >= 0 && v <= 1))
      && Array.isArray(s.recording_used) && s.recording_used.length === 16 && s.joystick
      && s.recording_used.every(x => typeof x === 'boolean')
      && [0,1,2,3,4].includes(s.recording_result)
      && [s.mode_fault,s.joystick.valid,s.launcher_simulation,s.bass_ready,s.bass_waveform,
          s.bass_route_assigned,s.bass_split,s.bass_physical_enabled,s.bass_playing,s.bass_fault,
          s.fsr_acquiring,s.fsr_valid,s.fsr_calibrated,s.fsr_activation_enabled].every(x => typeof x === 'boolean')
      && Array.isArray(s.event_history) && s.event_history.length <= 32
      && s.event_history.every(e => e && voice(e.voice) && Number.isFinite(e.velocity) && count(e.elapsed))
      && Array.isArray(s.launchers) && s.launchers.length === 4
      && s.launchers.every((c,i) => c && c.channel_id === i && count(c.accepted));
  }

  constructor(render) {
    this.render = render;
    this.wake = () => {
      if (Date.now() - this.last >= 4500) this.close('Stale state', 'Session interrupted · reconnect');
      else this.refresh();
    };
    this.leave = () => this.close();
  }

  close(status = 'Disconnected', message = 'Bela playback may continue') {
    clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.wake);
    window.removeEventListener('pagehide', this.leave);
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      if (ws.readyState === 1 && this.token) {
        try { ws.send(JSON.stringify({event:'pulsync-control', command:'disconnect', session:this.token})); } catch {}
      }
      ws.close();
    }
    this.token = this.state = this.intent = this.request = null;
    const pending = this.pending;
    this.pending = this.job = null;
    if (pending) pending.reject(Error(message || status));
    this.status = status;
    this.message = message;
    this.render(this);
  }

  connect(host, port) {
    if (this.ws) return;
    const url = LiveBela.endpoint(host, port);
    if (!url) return this.close('Connection error','Enter a hostname or IPv4 address and port 1–65535');
    this.close(this.attempted ? 'Reconnecting' : 'Connecting','');
    this.attempted = true;
    this.last = Date.now();
    this.id = 0;
    this.revision = -1n;
    let ws;
    try { ws = this.ws = new WebSocket(url); }
    catch { return this.close('Connection error','Check browser permissions and address'); }
    this.render(this);
    document.addEventListener('visibilitychange', this.wake);
    window.addEventListener('pagehide', this.leave);
    this.timer = setTimeout(() => this.close('Connection error','Connection timed out'),4000);
    ws.onerror = () => this.close('Connection error','Check address, network and audio test project');
    ws.onclose = () => this.close('Disconnected','Connection lost · reconnect to check playback');
    ws.onopen = () => {
      this.status = 'Synchronising';
      this.render(this);
      ws.send(JSON.stringify({event:'connection-reply'}));
      this.send({command:'connect'});
    };
    ws.onmessage = e => {
      let s;
      try { s = JSON.parse(e.data); } catch { return; }
      if (s?.event === 'pulsync-state' && this.request) this.receive(s);
      else if (this.pending && this.request && s?.event === this.pending.event) this.settle(s);
    };
  }

  send(packet) {
    clearTimeout(this.timer);
    if (this.ws?.readyState !== 1) return this.close('Disconnected','Connection lost');
    this.request = packet;
    this.timer = setTimeout(() => this.close('Connection error',
      this.intent ? 'Command outcome unknown · reconnect before acting' : 'No response · run PULSYNC_AUDIO_TEST and reconnect'),2400);
    this.ws.send(JSON.stringify({event:'pulsync-control',session:this.token || '',...packet}));
  }

  refresh() {
    if (!this.token || this.request || this.job) return;
    if (Date.now() - this.last >= 4500) return this.close('Stale state','Reconnect after inactivity');
    this.send({command:'state'});
  }

  command(command, fields = {}, meta = {}) {
    if (!this.state || this.intent || this.job || this.status !== 'Bela connected') return;
    const age = Date.now() - this.last;
    if (age >= 4500) return this.close('Stale state','Reconnect to refresh playback');
    const s = this.state;
    if (this.id >= 0xfffffffb) return this.close('Disconnected','Reconnect to renew command IDs');
    if (+s.ack === this.id + 1) ++this.id; // ack can survive a previous session
    // AI-assisted Stage 4: arrangement commands carry the live pattern, recording and
    // arrangement revisions that the user reviewed; Bela rejects any change since.
    const arranged = command.startsWith('arrangement-');
    if (command === 'arrangement-commit')
      fields = {...fields, expected:s.pattern.flat(), expected_recording:s.recording_revision};
    if (arranged) fields = {...fields, expected_arrangement:s.arrangement?.revision ?? '0'};
    this.intent = {packet:{command,...fields,id:++this.id}, mode:s.mode, transport:s.transport, meta,
      pattern:['clear','replace','arrangement-commit'].includes(command) ? JSON.stringify(s.pattern) : null,
      recording:arranged ? s.recording_revision : null, arrangement:arranged ? s.arrangement?.revision : null,
      at:Date.now(), phase:'queued'};
    this.message = command === 'mode' ? 'Switching to ' + fields.value.toUpperCase() + '…' : 'Pending · ' + command;
    this.render(this);
    // A browser confirmation can block timers. Recheck the original intent
    // against a fresh snapshot before sending it after a long prompt.
    if (!this.request) {
      if (age >= 1000) this.refresh();
      else this.dispatch();
    }
  }

  dispatch() {
    const i = this.intent, p = i.packet, s = this.state;
    if (Date.now()-i.at > 1800 || i.mode !== s.mode || i.transport !== s.transport ||
        (i.pattern && i.pattern !== JSON.stringify(s.pattern)) ||
        (i.recording != null && i.recording !== s.recording_revision) ||
        (i.arrangement != null && i.arrangement !== s.arrangement?.revision) ||
        (p.command === 'add' && s.pattern[p.voice][p.step])) {
      this.intent = null;
      this.message = 'State changed · command cancelled';
      this.render(this);
      return this.refresh();
    }
    if (i.phase === 'refresh') {
      if (+s.ack === this.id + 1) ++this.id;
      i.packet = {...p,id:++this.id};
    }
    i.phase = 'sent';
    this.send(i.packet);
  }

  confirmed(s,p) {
    switch (p.command) {
      case 'mode': return s.mode === p.value && s.ready &&
        (this.intent.mode === p.value && this.intent.transport !== 5 || s.transport === 1 && +s.frame === 0);
      case 'stop': return s.transport === 4 && +s.frame === 0;
      case 'pause': return s.transport === 3;
      case 'replace': return s.pattern.flat().every((v,k)=>Math.fround(v)===Math.fround(p.cells[k]));
      case 'clear': return s.pattern.every(row => !row.some(Boolean));
      case 'add': return s.pattern[p.voice][p.step] > 0;
      case 'arrangement-commit': return !!s.arrangement?.active && s.arrangement.id === this.intent.meta.crc &&
        s.arrangement.revision === String(BigInt(p.expected_arrangement) + 1n);
      case 'arrangement-clear': return s.arrangement?.active === false;
      default: return s.running;
    }
  }

  receive(s) {
    const req = this.request, i = this.intent, now = Date.now();
    if (s.engine !== 'pulsync-controller-v1' || s.connected !== true || !/^\d+-[1-9]\d*$/.test(s.session) ||
        (this.token && this.token !== s.session) || [1,2].includes(s.admission))
      return this.close('Connection error','Invalid or expired session · reconnect');
    if (now - this.last >= 4500 || (i && now - i.at > 3200))
      return this.close('Stale state','Response delayed · reconnect to verify state');
    if (!/^\d{1,20}$/.test(s.revision) || !Number.isInteger(s.admission) || s.accepted !== (s.admission === 0))
      return this.close('Connection error','Invalid native response');
    const rev = BigInt(s.revision);
    if (rev < this.revision) return;
    // A repeated rejection can arrive while waiting for the recovery probe.
    if (req.command === 'state' && s.admission === 4 && i?.phase === 'refresh') return;
    this.request = null;
    clearTimeout(this.timer);
    if (req.command === 'connect') {
      if (!s.accepted) return this.close('Connection error','Handshake refused');
      this.token = s.session;
      this.revision = rev;
      return this.refresh();
    }
    if (req.id) {
      if (s.admission === 4 && !i.retried) {
        i.retried = true;
        i.phase = 'refresh';
        i.after = rev;
        this.message = 'Expired · refreshing before one retry';
      } else if (!s.accepted) {
        this.intent = null;
        this.message = 'Rejected · ' + (['','Disconnected','Session','Duplicate','Expired','Malformed','Queue full'][s.admission] || s.admission) +
          (req.command.startsWith('arrangement-') && s.transfer?.error ? ' · ' + s.transfer.error : '');
        this.onResult?.(req.command, false, this.message);
      } else {
        i.phase = 'ack';
        i.after = rev;
      }
      this.render(this);
      return this.refresh();
    }
    if (!s.accepted) return this.close('Connection error','State request rejected');
    if (s.fresh !== true || rev <= this.revision || (i?.after != null && rev <= i.after)) {
      if (now - this.last > 1800) return this.close('Stale state','No fresh audio snapshot · reconnect');
      this.status = this.state ? 'Stale state' : 'Synchronising';
      this.render(this);
      this.timer = setTimeout(() => this.refresh(),60);
      return;
    }
    if (!LiveBela.valid(s)) return this.close('Connection error','Invalid native snapshot');
    this.state = s;
    this.revision = rev;
    this.last = now;
    this.status = 'Bela connected';
    if (i?.phase === 'ack' && s.ack === String(i.packet.id)) {
      const ok = s.execution_accepted && this.confirmed(s,i.packet);
      this.message = !s.execution_accepted ? 'Controller rejected ' + i.packet.command +
        (i.packet.command.startsWith('arrangement-') && s.transfer?.error ? ' · ' + s.transfer.error : ' · check mode, recording and assets') :
        ok ? 'Confirmed · ' + i.packet.command : 'Unexpected result · check state';
      this.intent = null;
      this.onResult?.(i.packet.command, ok, this.message);
    }
    this.render(this);
    if (this.intent && i.phase !== 'ack') return this.dispatch();
    this.timer = setTimeout(() => this.refresh(), this.intent ? 55 : document.hidden ? 800 : s.running ? 125 : 650);
  }

  // ---- AI-assisted Stage 4 (Claude Code): bounded Studio arrangement transfer ----
  // Each request uses the single request slot; state polling waits until the job ends.
  exchange(packet, event) {
    return new Promise((resolve, reject) => {
      if (!this.token || this.request || this.status !== 'Bela connected') return reject(Error('Bela is busy or disconnected · try again'));
      this.pending = {event, resolve, reject};
      this.send(packet);
    });
  }

  settle(s) {
    if (s.session !== this.token) return this.close('Connection error','Invalid or expired session · reconnect');
    this.request = null;
    clearTimeout(this.timer);
    const p = this.pending;
    this.pending = null;
    p.resolve(s);
  }

  static transferText(r) {
    return ({busy:'Bela is still applying a previous arrangement · wait and retry', unknown:'Bela dropped the transfer (timeout, reconnect or another session) · send again',
      disconnected:'Session lost · reconnect and send again'})[r.state] || 'Bela refused the transfer' + (r.detail ? ' · ' + r.detail : '');
  }

  // Upload one payload. Resolves with the transfer ID once Bela holds every chunk.
  async upload(payload, progress) {
    const limits = this.state?.arrangement_limits;
    if (this.state?.arrangement_capability !== 1 || !limits) throw Error('This Bela build cannot receive Studio arrangements.');
    if (this.job || this.intent) throw Error('Bela is busy · wait for the current command.');
    if (!/^[\x20-\x7e]+$/.test(payload)) throw Error('Arrangement text must be printable ASCII.');
    const size = limits.chunk_chars, chunks = Math.ceil(payload.length / size);
    if (payload.length > limits.max_bytes || chunks > limits.max_chunks)
      throw Error(`Arrangement is ${payload.length} bytes; Bela accepts ${limits.max_bytes}. Nothing was sent.`);
    const transfer = 1 + Math.floor(Math.random() * 0x7ffffffe), job = this.job = {transfer, cancelled:false};
    try {
      let r = await this.exchange({command:'arrangement-begin', transfer, bytes:payload.length, chunks, crc:crc32(payload)}, 'pulsync-arrangement');
      if (r.state !== 'receiving') throw Error(LiveBela.transferText(r));
      for (let i = 0; i < chunks; i++) {
        if (job.cancelled) {
          await this.exchange({command:'arrangement-cancel', transfer}, 'pulsync-arrangement');
          throw Error('Transfer cancelled · Bela kept its current arrangement.');
        }
        r = await this.exchange({command:'arrangement-chunk', transfer, index:i, data:payload.slice(i * size, (i + 1) * size)}, 'pulsync-arrangement');
        if (r.state !== (i + 1 === chunks ? 'complete' : 'receiving') || r.next !== i + 1) throw Error(LiveBela.transferText(r));
        progress?.(i + 1, chunks);
      }
      return transfer;
    } finally {
      if (this.job === job) this.job = null;
    }
  }

  cancelTransfer() { if (this.job) this.job.cancelled = true; }

  // Read back the arrangement Bela is playing. Resolves null when none is active.
  async readback(progress) {
    if (this.state?.arrangement_capability !== 1) throw Error('This Bela build has no Studio arrangement support.');
    if (this.job || this.intent) throw Error('Bela is busy · wait for the current command.');
    const job = this.job = {cancelled:false};
    let text = '', first = null;
    try {
      for (let n = 0; n <= 64; n++) {
        if (job.cancelled) throw Error('Retrieval cancelled.');
        const r = await this.exchange({command:'arrangement-read', offset:text.length}, 'pulsync-arrangement-data');
        if (r.state === 'empty') return null;
        if (r.state !== 'data') throw Error(r.state === 'unavailable' ? 'Bela is playing an arrangement this session cannot read back.' : 'Bela refused the read request.');
        if (!first) first = r;
        else if (r.bytes !== first.bytes || r.crc !== first.crc || r.revision !== first.revision)
          throw Error('The arrangement on Bela changed during retrieval · try again.');
        if (r.offset !== text.length || typeof r.data !== 'string' || !r.data) throw Error('Incomplete arrangement data · try again.');
        text += r.data;
        progress?.(text.length, r.bytes);
        if (text.length >= r.bytes) break;
      }
      if (!first || text.length !== first.bytes || crc32(text) !== first.crc) throw Error('Retrieved arrangement failed its checksum · try again.');
      return {text, id:first.id, revision:first.revision};
    } finally {
      if (this.job === job) this.job = null;
    }
  }
}
