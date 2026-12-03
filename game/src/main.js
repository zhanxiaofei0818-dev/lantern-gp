// Boot and screen flow: title (live demo race), circuit select, upgrade shop,
// race with countdown/pause, and the finish diagnosis + replay. Fixed 1/60 s
// simulation steps; ?shot= stages a frozen scene for screenshots.
import { CAR, LAPS, SAMPLES, STEP, VIEW } from './config.js';
import { createRandom, formatTime } from './random.js';
import { buildCircuit, CIRCUITS } from './tracks.js';
import { buyUpgrade, loadSave, playerStats, settleRace, storeSave, totalStars } from './campaign.js';
import { createRace, stepRace } from './race.js';
import { createRenderer } from './render.js';
import { drawFinish, drawPaused, drawRaceHud, drawSelect, drawShop, drawTitle, hitButton } from './hud.js';
import { ACTION_BACK, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RETRY, createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const rng = createRandom(seed);
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const ctx = renderer.ctx;
const audio = createAudio();

let save = loadSave();
let screen = 'title';
let showHelp = false;
let circuitIndex = Math.min(save.unlocked - 1, 11);
let race = null;
let settlement = null;
let replay = { playing: false, t: 0, fraction: 0, snapshot: null };
let toast = null;
let buttons = [];
let simTime = 0;

function announce(msg) { status.textContent = msg; }
function showToast(text) { toast = { text, until: performance.now() + 2200 }; }

function startDemo() {
  const circuit = buildCircuit(circuitIndex);
  race = createRace(circuit, playerStats(save), rng, { demo: true });
  race.phase = 'racing';
  race.countdown = 0;
  // Jump the demo into mid-race so the title backdrop is a live battle.
  for (let i = 0; i < 60 * 14; i++) stepRace(race, null, STEP);
}

function startRace(index) {
  circuitIndex = index;
  const circuit = buildCircuit(index);
  race = createRace(circuit, playerStats(save), rng, { demo: false });
  settlement = null;
  screen = 'race';
  announce(`${circuit.def.name}. ${LAPS} laps against 5 rivals.`);
}

function finishNow() {
  settlement = settleRace(save, circuitIndex, race.result);
  screen = 'finish';
  replay = { playing: true, t: 0, fraction: 0, snapshot: race.snapshots[0] || null };
  audio.fanfare();
  announce(`Finished P${race.result.position}. Earned ${settlement.coins} coins.`);
}

function snapshotAt(t) {
  const snaps = race.snapshots;
  if (!snaps.length) return null;
  let lo = 0;
  let hi = snaps.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (snaps[mid].t <= t) lo = mid; else hi = mid - 1;
  }
  return snaps[lo];
}

function handleButton(id, click) {
  audio.unlock();
  audio.click();
  if (id === 'race') startRace(Math.min(save.unlocked - 1, 11));
  else if (id === 'circuits') screen = 'select';
  else if (id === 'shop') screen = 'shop';
  else if (id === 'help') showHelp = !showHelp;
  else if (id === 'back') screen = 'title';
  else if (id === 'title') { screen = 'title'; startDemo(); }
  else if (id === 'nextrace') startRace(circuitIndex);
  else if (id === 'retry') startRace(circuitIndex);
  else if (id === 'resume') screen = 'race';
  else if (id === 'nextcircuit') {
    if (circuitIndex < 11 && circuitIndex + 1 < save.unlocked) startRace(circuitIndex + 1);
    else { screen = 'title'; startDemo(); }
  } else if (id && id.startsWith('circuit:')) {
    startRace(Number.parseInt(id.slice(8), 10));
  } else if (id && id.startsWith('buy:')) {
    if (buyUpgrade(save, id.slice(4))) { audio.coin(); showToast('Upgrade installed'); }
  } else if (id === 'replaytoggle') {
    replay.playing = !replay.playing;
    if (replay.playing && replay.fraction >= 0.999) replay.t = 0;
  } else if (id === 'scrub' && click) {
    const bar = buttons.find((b) => b.id === 'scrub');
    const frac = Math.min(1, Math.max(0, (click.x - bar.x) / bar.w));
    replay.t = frac * (race.result ? race.result.totalTime : 0);
    replay.fraction = frac;
    replay.snapshot = snapshotAt(replay.t);
  }
}

function runShot(name) {
  const staged = stageShot(name, rng);
  save = staged.save;
  race = staged.race;
  circuitIndex = staged.circuitIndex;
  screen = staged.screen;
  settlement = staged.settlement || null;
  if (staged.replay) replay = staged.replay;
  let painted = 0;
  function paint() {
    draw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function draw() {
  buttons = [];
  const wingman = (save.upgrades.wing || 0) > 0;
  if (screen === 'title') {
    renderer.drawWorld(race, simTime, wingman);
    drawRaceHud(ctx, renderer, race, save, toast);
    drawTitle(ctx, buttons, save, showHelp);
  } else if (screen === 'select') {
    renderer.drawWorld(race, simTime, wingman);
    drawSelect(ctx, buttons, save);
  } else if (screen === 'shop') {
    renderer.drawWorld(race, simTime, wingman);
    drawShop(ctx, buttons, save, circuitIndex);
  } else if (screen === 'race' || screen === 'paused') {
    renderer.drawWorld(race, simTime, wingman);
    drawRaceHud(ctx, renderer, race, save, toast);
    if (screen === 'paused') drawPaused(ctx, buttons);
  } else if (screen === 'finish') {
    renderer.drawWorld(race, simTime, wingman);
    drawFinish(ctx, buttons, renderer, race, save, settlement, replay);
  }
}

function runGame() {
  const input = createInput(canvas, VIEW);
  startDemo();
  announce('LANTERN GP. Press RACE to start.');
  let accumulator = 0;
  let last = performance.now();

  function step() {
    simTime += STEP;
    if (screen === 'title' || screen === 'select' || screen === 'shop') {
      stepRace(race, null, STEP);
      if (race.phase === 'finished' || race.time > 200) startDemo();
      return;
    }
    if (screen === 'race') {
      const flags = stepRace(race, input.drive(), STEP);
      if (flags.beep !== undefined) audio.beep(flags.beep);
      if (flags.nitroStart) audio.nitro();
      if (flags.bump) { audio.bump(); showToast('CONTACT!'); }
      if (flags.lapDone) {
        audio.lap();
        const t = race.player.lapTimes[race.player.lapTimes.length - 1];
        showToast(flags.lapDone === LAPS ? `FINAL LAP — last ${formatTime(t)}` : `LAP ${flags.lapDone} — ${formatTime(t)}`);
      }
      if (race.phase === 'finished' && race.result) finishNow();
      audio.engine(Math.hypot(race.player.vx, race.player.vy) / CAR.nitroTop, race.player.nitroOn, true);
      return;
    }
    if (screen === 'finish') {
      if (replay.playing && race.result) {
        replay.t += STEP;
        if (replay.t >= race.result.totalTime) { replay.t = race.result.totalTime; replay.playing = false; }
        replay.fraction = race.result.totalTime > 0 ? replay.t / race.result.totalTime : 0;
        replay.snapshot = snapshotAt(replay.t);
      }
      audio.engine(0, false, false);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) { audio.toggleMute(); showToast(audio.muted ? 'Muted' : 'Sound on'); }
    if (actions & ACTION_PAUSE) {
      if (screen === 'race') screen = 'paused';
      else if (screen === 'paused') screen = 'race';
      else if (screen === 'select' || screen === 'shop') screen = 'title';
    }
    if (actions & ACTION_RETRY && (screen === 'race' || screen === 'paused' || screen === 'finish')) startRace(circuitIndex);
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === 'title') startRace(Math.min(save.unlocked - 1, 11));
      else if (screen === 'finish') handleButton('nextcircuit', null);
      else if (screen === 'paused') screen = 'race';
    }
    if (actions & ACTION_BACK && (screen === 'select' || screen === 'shop')) screen = 'title';
    const click = input.takeClick();
    if (click) {
      const id = hitButton(buttons, click);
      if (id) handleButton(id, click);
    }
    if (screen !== 'paused') {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen === 'paused') break;
      }
    } else {
      accumulator = 0;
    }
    draw();
  }
  requestAnimationFrame(frame);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'race') screen = 'paused';
  });
}

// Test hooks: real state reads plus the same actions the UI offers.
window.__game = {
  state() {
    const p = race ? race.player : null;
    return {
      screen,
      circuit: circuitIndex,
      circuitName: race ? race.circuit.def.name : null,
      phase: race ? race.phase : null,
      lap: p ? Math.min(p.lap, LAPS) : null,
      position: p ? p.position : null,
      speedKmh: p ? Math.round(Math.hypot(p.vx, p.vy) * CAR.kmh) : 0,
      nitro: p ? p.nitro : 0,
      nitroOn: p ? p.nitroOn : false,
      drifting: p ? p.drifting : false,
      x: p ? p.x : 0,
      y: p ? p.y : 0,
      progress: p ? p.progress : 0,
      collisions: p ? p.collisions : 0,
      wallet: save.wallet,
      stars: totalStars(save),
      upgrades: { ...save.upgrades },
      unlocked: save.unlocked,
      result: race && race.result ? { position: race.result.position, collisions: race.result.collisions, lapTimes: race.result.lapTimes } : null,
      settlement: settlement ? { stars: settlement.stars, coins: settlement.coins } : null,
      replay: { playing: replay.playing, fraction: replay.fraction },
      buttons: buttons.map((b) => b.id),
    };
  },
  click(id) {
    const b = buttons.find((bb) => bb.id === id);
    if (!b) return false;
    handleButton(id, { x: b.x + b.w / 2, y: b.y + b.h / 2 });
    return true;
  },
  startRace(i) { startRace(i); },
  openShop() { screen = 'shop'; },
  openSelect() { screen = 'select'; },
  buy(id) { return buyUpgrade(save, id); },
  giveCoins(n) { save.wallet += n; storeSave(save); },
  setNitro(v) { if (race) race.player.nitro = v; },
  // Drive the player to the finish line through the real finish path.
  completeRace() {
    if (!race || screen !== 'race') return false;
    const p = race.player;
    p.lapTimes = [42.1, 41.3];
    p.bestLap = 41.3;
    p.lap = LAPS;
    p.lapStart = Math.max(0, race.time - 40.8);
    p.progress = LAPS * SAMPLES + 1;
    p.finished = true;
    p.finishTime = Math.max(race.time, 124.2);
    stepRace(race, { throttle: 0, brake: 0, steer: 0, nitro: false, handbrake: false }, STEP);
    if (race.phase === 'finished' && race.result) finishNow();
    return screen === 'finish';
  },
  scrubReplay(frac) {
    replay.t = frac * (race.result ? race.result.totalTime : 0);
    replay.fraction = frac;
    replay.snapshot = snapshotAt(replay.t);
    replay.playing = false;
  },
  playReplay() { replay.playing = true; },
  resetSave() {
    try { window.localStorage.removeItem('lantern-gp-save-v1'); } catch { /* ignore */ }
    save = loadSave();
    circuitIndex = 0;
    screen = 'title';
    startDemo();
  },
  get race() { return race; },
  get save() { return save; },
};

if (shot) runShot(shot);
else runGame();
