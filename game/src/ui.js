// ui.js — HUD, journal, pack, map, codex, dialogue. Ink and brass only.
import { State, TOD, Weather, bus, clamp, rep, SURFACE, CITY, WORLD, regionAt, REGION_NAME, groundHeight, AudioHooks } from './core.js';
import { landmarks, anchors } from './world.js';
import { QUESTS } from './quests.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor() {
    this.el = {
      hud: $('hud'), health: $('bar-health'), stam: $('bar-stam'), wounds: $('wounds'),
      objTitle: $('obj-title'), objText: $('obj-text'), prompt: $('prompt'), promptText: $('prompt-text'),
      toasts: $('toasts'), skillpop: $('skillpop'), time: $('st-time'), weather: $('st-weather'),
      region: $('st-region'), mount: $('st-mount'), attn: $('attn'), attnArc: $('attn-arc'),
      attnText: $('attn-text'), compassStrip: $('compass-strip'),
      dialogue: $('dialogue'), dlgSpeaker: $('dlg-speaker'), dlgText: $('dlg-text'), dlgOptions: $('dlg-options'),
      journal: $('panel-journal'), journalQuests: $('journal-quests'), journalRep: $('journal-rep'),
      inv: $('panel-inv'), invList: $('inv-list'), invWeight: $('inv-weight'), invEquipped: $('inv-equipped'),
      invSkills: $('inv-skills'), map: $('panel-map'), mapCanvas: $('map-canvas'),
      codex: $('panel-codex'), codexList: $('codex-list'), start: $('start'), loading: $('loading'),
      dlgOpen: false, panel: null,
    };
    this.buildCompass();
    this.wireEvents();
    this.toastQueue = [];
    this.renderWounds();
  }

  buildCompass() {
    const marks = [];
    for (let d = 0; d < 360; d += 15) {
      const label = d === 0 ? 'N' : d === 90 ? 'E' : d === 180 ? 'S' : d === 270 ? 'W' : '·';
      marks.push(`<span style="display:inline-block;width:56px;text-align:center">${label}</span>`);
    }
    this.el.compassStrip.innerHTML = marks.join('') + marks.join('');
  }

  wireEvents() {
    bus.on('toast', ({ text, kind }) => this.toast(text, kind));
    bus.on('skillup', ({ skill, level }) => {
      const d = document.createElement('div');
      d.textContent = `${skill.charAt(0).toUpperCase() + skill.slice(1)} — ${level}`;
      this.el.skillpop.appendChild(d);
      setTimeout(() => d.remove(), 4000);
    });
    bus.on('quest', () => this.refreshObjective());
    bus.on('codex', ({ title }) => this.toast(`Recorded in the commonplace book: ${title}`, 'good'));
    bus.on('rep', ({ axis, delta, reason, locality }) => {
      if (Math.abs(delta) < 2) return;
      this.toast(`${delta > 0 ? '+' : ''}${delta} ${axis}${locality ? ' · ' + locality : ''} — ${reason}`, delta > 0 ? 'good' : 'bad');
    });
    bus.on('death', () => this.showDeath());
    bus.on('npc-bark', ({ npc }) => {
      if (npc.dialogue?.greeting && Math.random() < 0.6) this.toast(`“${npc.dialogue.greeting}”`, '');
    });
  }

  toast(text, kind = '') {
    const d = document.createElement('div');
    d.className = 'toast ' + kind;
    d.textContent = text;
    this.el.toasts.appendChild(d);
    setTimeout(() => d.style.transition = 'opacity .5s', 2600);
    setTimeout(() => { d.style.opacity = '0'; setTimeout(() => d.remove(), 500); }, 3100);
    while (this.el.toasts.children.length > 5) this.el.toasts.firstChild.remove();
  }

  showDeath() {
    this.toast('You are down. The city does not stop for you.', 'bad');
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;background:rgba(10,8,7,.82);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:18px;z-index:35;color:#e8dcc3;font-family:inherit';
    d.innerHTML = `<div style="font-size:26px;letter-spacing:.2em">THE CITY DOES NOT STOP</div>
      <div style="font-size:13px;color:#a89b82;max-width:420px;text-align:center;line-height:1.6">
        Karim is alive. Someone carried him to the clinic, which is where he will wake.</div>
      <button id="revive" style="font-family:inherit;font-size:12px;letter-spacing:.24em;padding:12px 30px;background:transparent;color:#f2e6c9;border:1px solid rgba(201,162,94,.6);cursor:pointer">WAKE AT THE CLINIC</button>`;
    document.body.appendChild(d);
    d.querySelector('#revive').onclick = () => {
      d.remove();
      bus.emit('revive');
    };
  }

  refreshObjective() {
    // most recent active quest step wins
    const active = Object.values(State.quests).filter((q) => q.state === 'active');
    if (!active.length) { this.el.objTitle.textContent = ''; this.el.objText.textContent = 'Explore. Speak to people. The day is yours.'; return; }
    const q = active[active.length - 1];
    const def = QUESTS[q.id];
    if (!def) return;
    this.el.objTitle.textContent = def.title;
    this.el.objText.textContent = def.steps[q.step]?.text || '';
  }

  setPrompt(text) {
    if (text) { this.el.prompt.classList.remove('hidden'); this.el.promptText.textContent = text; }
    else this.el.prompt.classList.add('hidden');
  }

  update(dt, player, npcs) {
    const P = State.player;
    this.el.health.style.width = clamp(P.health, 0, 100) + '%';
    this.el.stam.style.width = clamp(player.stamina, 0, 100) + '%';
    this.el.time.textContent = TOD.hhmm;
    this.el.weather.textContent = Weather.target ? Weather.target.label : (Weather.PRESETS[Weather.preset]?.label || Weather.preset);
    const reg = regionAt(player.pos.x, player.pos.z);
    this.el.region.textContent = player.inCity ? 'Jerusalem' : REGION_NAME[reg];
    this.el.mount.classList.toggle('hidden', !player.horse?.mounted);

    // compass strip scroll
    const yaw = player.camYaw;
    const deg = ((yaw * 180 / Math.PI) % 360 + 360) % 360;
    const offset = -(deg / 360) * 64 * 56;
    this.el.compassStrip.style.transform = `translateX(calc(-50% + ${offset + 210}px))`;

    // stealth attention: nearest hostile-with-line-of-sight
    let near = null, nd = 1e9;
    for (const n of npcs) {
      if (n.dead || !n.hostile && n.kind !== 'guard') continue;
      const d = Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z);
      if (d < nd) { nd = d; near = n; }
    }
    if (near && nd < 30) {
      this.el.attn.classList.add('on');
      const a = clamp(near.alert || 0, 0, 1);
      this.el.attnArc.innerHTML = `<i style="width:${a * 100}%"></i>`;
      const labels = ['unaware', 'suspicious', 'searching', 'alarmed', 'combat'];
      this.el.attnText.textContent = (near.alertState || 'unaware').toUpperCase();
    } else this.el.attn.classList.remove('on');

    // footstep dust + noise
    if (player.speed > 1.2 && player.grounded) {
      this._dustT = (this._dustT || 0) + dt;
      if (this._dustT > 0.28) {
        this._dustT = 0;
        const surf = player.surface || 'dirt';
        if (SURFACE[surf]) bus.emit('footstep', { x: player.pos.x, z: player.pos.z, y: player.pos.y, surface: surf, mode: player.mode });
      }
    }
  }

  renderWounds() {
    const w = State.player.wounds;
    this.el.wounds.innerHTML = ['HEAD', 'TORSO', 'LIMB'].map((l, i) => `<span class="${w[i] ? 'on' : ''}">${l}</span>`).join('');
  }

  // ---------------------------------------------------------- dialogue
  onDialogueClosed(fn) { bus.on('dialogue-closed', fn); }

  openDialogue(node, speaker) {
    this.el.dlgOpen = true;
    this.el.dialogue.classList.remove('hidden');
    this.el.dlgSpeaker.textContent = speaker;
    this.el.dlgText.textContent = node.text;
    this.el.dlgOptions.innerHTML = '';
    node.options.forEach((o, i) => {
      const b = document.createElement('button');
      b.className = 'dlg-opt';
      b.innerHTML = `<b>${o.label}</b>${o.hint ? ` <span style="color:#8f836c;font-size:11px;letter-spacing:.1em"> — ${o.hint}</span>` : ''}`;
      b.onclick = () => {
        AudioHooks.fire('UI', 'dialogue_select');
        o.run?.();                        // the consequence lands regardless of what follows
        this.closeDialogue();
        bus.emit('dialogue-closed');
      };
      this.el.dlgOptions.appendChild(b);
    });
  }

  closeDialogue() { this.el.dlgOpen = false; this.el.dialogue.classList.add('hidden'); }

  // ---------------------------------------------------------- panels
  togglePanel(name) {
    const map = { journal: this.el.journal, inv: this.el.inv, map: this.el.map, codex: this.el.codex };
    if (this.el.panel === name) { map[name].classList.add('hidden'); this.el.panel = null; return false; }
    for (const k in map) map[k].classList.add('hidden');
    map[name].classList.remove('hidden');
    this.el.panel = name;
    if (name === 'journal') this.renderJournal();
    if (name === 'inv') this.renderInv();
    if (name === 'map') this.renderMap();
    if (name === 'codex') this.renderCodex();
    return true;
  }

  renderJournal() {
    const qs = Object.values(State.quests);
    this.el.journalQuests.innerHTML = qs.length ? qs.map((q) => {
      const def = QUESTS[q.id];
      const step = def?.steps?.[Math.min(q.step, def.steps.length - 1)];
      return `<div class="entry ${q.state === 'done' ? 'done' : ''}">
        <b>${def?.title || q.id}</b>
        <div>${step?.text || ''}</div>
        <div class="meta">${q.state === 'done' ? 'closed' : 'open'} · step ${q.step + 1}</div></div>`;
    }).join('') : '<div class="entry">Nothing yet. Speak to people.</div>';

    const R = State.reputation;
    const axes = [['Reliability', R.reliability], ['Standing', R.standing], ['Trust', R.trust], ['Credit', R.credit]];
    const regard = Object.entries(R.regard);
    this.el.journalRep.innerHTML =
      axes.map(([k, v]) => `<div class="reason"><span class="delta">${v > 0 ? '+' : ''}${v}</span>${k} — ${this.word(v)}</div>`).join('') +
      (regard.length ? regard.map(([k, v]) => `<div class="reason"><span class="delta">${v > 0 ? '+' : ''}${v}</span>Regard among the ${k} — ${this.word(v)}</div>`).join('') : '') +
      `<div style="margin-top:14px;font-size:10px;letter-spacing:.2em;color:#8c6a3f">WHY</div>` +
      State.repReasons.map((r) => `<div class="reason"><span class="delta">${r.delta > 0 ? '+' : ''}${r.delta}</span>${r.reason}</div>`).join('');
  }

  word(v) { return v > 60 ? 'allied' : v > 25 ? 'warm' : v > -25 ? 'neutral' : v > -60 ? 'cold' : 'hostile'; }

  renderInv() {
    const P = State.player;
    const items = [
      ['Sayf (short sword)', '1.1 kg · condition 84'],
      ['Cloth thawb', '0.8 kg · worn'],
      ['Padded coat', '1.4 kg · condition 71'],
      ['Water skin (full)', '1.2 kg'],
      ['Bandages ×4', '0.2 kg'],
      ['Poppy tincture ×2', '0.1 kg'],
      ['Lantern + oil', '0.9 kg'],
      ['Dates', '0.4 kg'],
      ['Ledger (sealed)', '0.3 kg · quest'],
    ];
    this.el.invList.innerHTML = items.map(([n, m]) =>
      `<div class="item"><span>${n}</span><small>${m}</small></div>`).join('');
    const total = 6.4;
    this.el.invWeight.textContent = `— ${total.toFixed(1)} / 18 kg`;
    this.el.invEquipped.innerHTML = `
      <div class="item"><span>Main hand</span><small>Sayf</small></div>
      <div class="item"><span>Body</span><small>Padded coat, cloth thawb</small></div>
      <div class="item"><span>Head</span><small>Cloth wrap</small></div>
      <div class="item"><span>Purse</span><small>${P.dirham} dirham · ${P.dinars} dīnār</small></div>`;
    this.el.invSkills.innerHTML = Object.entries(P.skills).map(([k, v]) => {
      const ev = P.skillEvidence[k]?.[0] || '—';
      return `<div class="sk"><span>${k.charAt(0).toUpperCase() + k.slice(1)}</span><b>${v.toFixed(1)}</b></div>
        <div style="font-size:11px;color:#8f836c;margin:-2px 0 6px">${ev}</div>`;
    }).join('');
  }

  renderCodex() {
    this.el.codexList.innerHTML = State.codex.length ? State.codex.map((c) => `
      <div class="entry"><b>${c.title}</b>
      <div>${c.text}</div>
      <div class="meta">${c.kind}</div></div>`).join('')
      : '<div class="entry">Nothing recorded. Read documents, find places, and it fills.</div>';
  }

  // ---------------------------------------------------------- the vellum map
  renderMap() {
    const c = this.el.mapCanvas, g = c.getContext('2d');
    const W = c.width, H = c.height;
    g.fillStyle = '#d9c9a6'; g.fillRect(0, 0, W, H);
    // paper grain
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(120,95,60,${Math.random() * 0.05})`;
      g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    const toPx = (x, z) => [W / 2 + (x / WORLD.half) * (W / 2 - 30), H / 2 - (z / WORLD.half) * (H / 2 - 30)];

    // region washes
    const regions = [
      { name: 'the desert ✦', x: 470, z: 0, r: 200, col: 'rgba(200,170,110,.28)' },
      { name: 'the mountain frontier ✦', x: 380, z: 470, r: 210, col: 'rgba(150,140,115,.30)' },
      { name: 'the coastal road ✦', x: -520, z: 0, r: 190, col: 'rgba(140,165,130,.26)' },
    ];
    for (const r of regions) {
      const [px, py] = toPx(r.x, r.z);
      const rad = (r.r / WORLD.half) * (W / 2);
      const grd = g.createRadialGradient(px, py, 0, px, py, rad);
      grd.addColorStop(0, r.col); grd.addColorStop(1, 'rgba(217,201,166,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(px, py, rad, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(70,55,35,.5)'; g.font = 'italic 11px Georgia';
      g.fillText(r.name, px - 40, py);
    }

    // roads
    g.strokeStyle = 'rgba(90,70,45,.55)'; g.lineWidth = 1.6; g.setLineDash([6, 5]);
    const roads = [
      [[0, 172], [0, 300], [210, 210]],
      [[0, 172], [300, 60], [470, 470]],
      [[-40, 0], [-300, 40], [-520, 0]],
      [[210, 210], [430, 140], [520, -430]],
    ];
    for (const r of roads) {
      g.beginPath();
      r.forEach(([x, z], i) => { const [px, py] = toPx(x, z); i ? g.lineTo(px, py) : g.moveTo(px, py); });
      g.stroke();
    }
    g.setLineDash([]);

    // city walls
    const [x0, y0] = toPx(CITY.x0, CITY.z1), [x1, y1] = toPx(CITY.x1, CITY.z0);
    g.strokeStyle = 'rgba(60,45,30,.85)'; g.lineWidth = 2.4;
    g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = 'rgba(60,45,30,.9)'; g.font = 'bold 13px Georgia';
    g.fillText('JERUSALEM', x0 + 6, y0 - 8);
    g.font = 'italic 10px Georgia'; g.fillStyle = 'rgba(70,55,35,.7)';
    g.fillText('the gates are where history put them; the alleys are ours', x0 + 4, y1 + 14);

    // landmarks
    for (const l of landmarks) {
      const [px, py] = toPx(l.x, l.z);
      const known = State.discovered.has(l.id) || true;      // gates/landmarks are on any proper map
      g.beginPath(); g.arc(px, py, 2.6, 0, Math.PI * 2);
      g.fillStyle = l.fiction ? 'rgba(46,58,87,.8)' : 'rgba(60,45,30,.9)';
      g.fill();
      if (Math.hypot(l.x - 0, l.z - 0) < 400) {
        g.font = '9px Georgia'; g.fillStyle = 'rgba(55,42,28,.8)';
        g.fillText(l.id.replace(' ✦', l.fiction ? ' ✦' : ''), px + 5, py + 3);
      }
    }
    // player
    const [ppx, ppy] = toPx(this.playerX ?? 0, this.playerZ ?? 0);
    g.beginPath(); g.moveTo(ppx, ppy - 7); g.lineTo(ppx - 5, ppy + 4); g.lineTo(ppx + 5, ppy + 4); g.closePath();
    g.fillStyle = '#6b2a22'; g.fill();
    g.strokeStyle = 'rgba(30,20,15,.6)'; g.stroke();
  }
}
