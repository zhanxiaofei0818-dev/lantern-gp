// HUD and panels: race instruments (lap, position, speed, nitro, minimap,
// standings), title / circuit select / upgrade shop screens, and the finish
// diagnosis with lap bars, slowest-corner callout and the replay timeline.
import { CAR, LAPS, UPGRADES, VIEW } from './config.js';
import { formatTime } from './random.js';
import { CIRCUITS } from './tracks.js';
import { nextPrice, totalStars, upgradeLevel } from './campaign.js';

const FONT = 'system-ui, sans-serif';

export function panel(ctx, x, y, w, h, alpha = 0.88) {
  ctx.fillStyle = `rgba(10,14,28,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function button(ctx, buttons, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  ctx.fillStyle = !enabled ? '#2a3042' : opts.primary ? '#ffd23e' : '#232b42';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = opts.primary ? '#fff3c4' : 'rgba(255,210,62,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = !enabled ? '#7d8699' : opts.primary ? '#231a05' : '#ffe9a8';
  ctx.font = `bold ${opts.size || 17}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
  if (enabled) buttons.push({ id, x, y, w, h });
}

export function hitButton(buttons, click) {
  if (!click) return null;
  for (const b of buttons) {
    if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) return b.id;
  }
  return null;
}

function starsText(n) {
  return '★'.repeat(n) + '☆'.repeat(3 - n);
}

export function drawRaceHud(ctx, renderer, state, save, toast) {
  const player = state.player;
  const speedKmh = Math.round(Math.hypot(player.vx, player.vy) * CAR.kmh);
  const lap = Math.min(player.lap, LAPS);
  // Top-left: lap + times.
  panel(ctx, 14, 12, 252, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`LAP ${lap}/${LAPS}`, 28, 50);
  ctx.fillStyle = '#e8ecf5';
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(`TIME ${formatTime(state.time)}`, 28, 78);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#aeb9d4';
  const last = player.lapTimes.length ? player.lapTimes[player.lapTimes.length - 1] : null;
  ctx.fillText(`LAST ${formatTime(last)}   BEST ${formatTime(player.bestLap)}`, 28, 100);
  // Top-centre: position + standings.
  panel(ctx, 490, 12, 300, 150);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(`P${player.position}/6`, 640, 52);
  const ranked = [...state.cars].sort((a, b) => a.position - b.position);
  ctx.font = `bold 14px ${FONT}`;
  ranked.forEach((car, i) => {
    const y = 76 + i * 15;
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.arc(540, y - 4, 5, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = car.isPlayer ? '#ffd23e' : '#dfe6f5';
    const gap = car.isPlayer ? '' : `  ${((car.progress - player.progress) * 0.9).toFixed(0)}m`;
    ctx.fillText(`P${car.position} ${car.name}${gap}`, 552, y);
  });
  ctx.textAlign = 'center';
  // Top-right: circuit + campaign.
  panel(ctx, 1014, 12, 252, 104);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(state.circuit.def.name.toUpperCase(), 1140, 40);
  ctx.fillStyle = '#e8ecf5';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(`STARS ${totalStars(save)}/36`, 1140, 66);
  ctx.fillText(`WALLET ${save.wallet} COINS`, 1140, 90);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = '#aeb9d4';
  ctx.fillText(`CIRCUIT ${state.circuit.index + 1}/12`, 1140, 108);
  // Bottom-left minimap.
  renderer.drawMinimap(state, 14, VIEW.height - 196, 252, 182);
  // Bottom-right: speed + nitro.
  panel(ctx, 984, VIEW.height - 196, 282, 182);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText(`${speedKmh}`, 1188, VIEW.height - 112);
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('km/h', 1252, VIEW.height - 112);
  ctx.textAlign = 'left';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = '#aeb9d4';
  ctx.fillText(player.nitroOn ? 'NITRO!' : player.drifting ? 'DRIFTING +NITRO' : 'NITRO — SPACE', 1000, VIEW.height - 84);
  const cap = state.stats.nitroCap;
  ctx.fillStyle = '#232b42';
  ctx.beginPath(); ctx.roundRect(1000, VIEW.height - 76, 250, 18, 6); ctx.fill();
  const grad = ctx.createLinearGradient(1000, 0, 1250, 0);
  grad.addColorStop(0, '#37b6ff');
  grad.addColorStop(1, '#ffd23e');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(1000, VIEW.height - 76, 250 * Math.min(1, player.nitro / cap), 18, 6); ctx.fill();
  ctx.fillStyle = '#aeb9d4';
  ctx.font = `13px ${FONT}`;
  ctx.fillText(`TOP ${Math.round(player.topSpeed * CAR.kmh)} km/h · DRIFT ${player.driftSeconds.toFixed(1)}s`, 1000, VIEW.height - 38);
  ctx.fillText(player.offTrack ? 'OFF TRACK — SLOW!' : 'WASD drive · SHIFT drift · P pause', 1000, VIEW.height - 20);
  // Centre toast / banners.
  if (state.phase === 'countdown') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,14,28,0.55)';
    ctx.fillRect(0, 300, VIEW.width, 150);
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 92px ${FONT}`;
    ctx.fillText(state.countdown > 0.4 ? `${Math.ceil(state.countdown)}` : 'GO!', 640, 405);
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.fillText(`${state.circuit.def.name} — ${LAPS} laps vs 5 rivals`, 640, 440);
  } else if (lap === LAPS && state.time > 2 && !player.finished) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('FINAL LAP', 640, 196);
  }
  if (toast && toast.until > performance.now()) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,14,28,0.85)';
    ctx.beginPath(); ctx.roundRect(440, 210, 400, 40, 10); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(toast.text, 640, 237);
  }
}

export function drawTitle(ctx, buttons, save, showHelp) {
  panel(ctx, 70, 90, 560, 560, 0.9);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText('LANTERN GP', 100, 160);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('12 CIRCUITS · 5 RIVALS · 5 UPGRADES · 3 LAPS', 100, 196);
  ctx.fillStyle = '#c9d4ee';
  ctx.font = `17px ${FONT}`;
  const lines = [
    'Night lantern-festival racing. Drift the corners',
    'to charge nitro, draft rivals with your wingman,',
    'and light up all 12 festival circuits.',
    '',
    `Stars ${totalStars(save)}/36 · Wallet ${save.wallet} coins · Wins ${save.wins}`,
    `Circuits unlocked ${save.unlocked}/12${save.champion ? ' · CHAMPION' : ''}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, 100, 236 + i * 24));
  if (showHelp) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `bold 16px ${FONT}`;
    const help = [
      'WASD / arrows — drive      SPACE — nitro',
      'SHIFT + steer — handbrake drift (charges nitro)',
      'P — pause · R — retry · M — mute',
      'Stars: podium · fastest lap · clean race (no contact)',
    ];
    help.forEach((line, i) => ctx.fillText(line, 100, 398 + i * 24));
  }
  const next = Math.min(save.unlocked - 1, 11);
  button(ctx, buttons, 'race', 100, 500, 240, 52, `RACE — ${CIRCUITS[next].name.split(' ')[0].toUpperCase()}`, { primary: true });
  button(ctx, buttons, 'circuits', 356, 500, 200, 52, 'CIRCUITS');
  button(ctx, buttons, 'shop', 100, 566, 240, 52, 'UPGRADE SHOP');
  button(ctx, buttons, 'help', 356, 566, 200, 52, showHelp ? 'HIDE HELP' : 'HOW TO PLAY');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa3c8';
  ctx.font = `13px ${FONT}`;
  ctx.fillText('Live demo race behind this panel — press RACE to take the wheel.', 100, 640);
}

export function drawSelect(ctx, buttons, save) {
  panel(ctx, 40, 30, 1200, 740, 0.92);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText('SELECT CIRCUIT — 12 FESTIVAL ROUNDS', 70, 82);
  ctx.fillStyle = '#c9d4ee';
  ctx.font = `16px ${FONT}`;
  ctx.fillText(`Stars ${totalStars(save)}/36 · Wallet ${save.wallet} coins · finish a circuit to unlock the next`, 70, 110);
  CIRCUITS.forEach((def, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 70 + col * 292;
    const y = 130 + row * 176;
    const locked = i >= save.unlocked;
    ctx.fillStyle = locked ? '#1a2033' : '#232b42';
    ctx.beginPath(); ctx.roundRect(x, y, 272, 158, 10); ctx.fill();
    ctx.strokeStyle = def.lantern[0];
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(`${i + 1}. ${def.name}`, x + 14, y + 32);
    ctx.fillStyle = '#aeb9d4';
    ctx.font = `14px ${FONT}`;
    ctx.fillText(def.place, x + 14, y + 56);
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(starsText(save.stars[i]), x + 14, y + 88);
    ctx.fillStyle = '#c9d4ee';
    ctx.font = `14px ${FONT}`;
    ctx.fillText(save.bestLap[i] ? `Best lap ${formatTime(save.bestLap[i])}` : 'No lap set yet', x + 14, y + 114);
    def.lantern.forEach((colr, k) => {
      ctx.fillStyle = colr;
      ctx.beginPath(); ctx.arc(x + 20 + k * 18, y + 136, 6, 0, Math.PI * 2); ctx.fill();
    });
    if (locked) {
      ctx.fillStyle = 'rgba(8,10,20,0.72)';
      ctx.beginPath(); ctx.roundRect(x, y, 272, 158, 10); ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = `bold 18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('LOCKED', x + 136, y + 84);
      ctx.textAlign = 'left';
    } else {
      buttons.push({ id: `circuit:${i}`, x, y, w: 272, h: 158 });
    }
  });
  button(ctx, buttons, 'back', 70, 690, 200, 48, 'BACK');
  button(ctx, buttons, 'shop', 290, 690, 240, 48, 'UPGRADE SHOP');
}

export function drawShop(ctx, buttons, save, circuitIndex) {
  panel(ctx, 40, 30, 1200, 740, 0.93);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText('UPGRADE SHOP — 5 UPGRADES', 70, 82);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(`WALLET ${save.wallet} COINS`, 880, 82);
  ctx.fillStyle = '#c9d4ee';
  ctx.font = `16px ${FONT}`;
  ctx.fillText(`Next race: ${CIRCUITS[circuitIndex].name} · Stars ${totalStars(save)}/36 · podium pays up to 70 coins + 10 per star`, 70, 112);
  UPGRADES.forEach((up, i) => {
    ctx.textAlign = 'left';
    const x = 70 + (i % 3) * 392;
    const y = 136 + Math.floor(i / 3) * 232;
    const level = upgradeLevel(save, up.id);
    const price = nextPrice(save, up.id);
    ctx.fillStyle = '#232b42';
    ctx.beginPath(); ctx.roundRect(x, y, 372, 212, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,62,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`${up.icon} ${up.name}`, x + 16, y + 40);
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.fillText(`LV ${level}/3`, x + 290, y + 40);
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < level ? '#ffd23e' : '#3a435e';
      ctx.beginPath(); ctx.roundRect(x + 16 + p * 34, y + 54, 28, 10, 4); ctx.fill();
    }
    ctx.fillStyle = '#c9d4ee';
    ctx.font = `15px ${FONT}`;
    ctx.fillText(level > 0 ? `Now: ${up.blurb[level - 1]}` : 'Not installed yet', x + 16, y + 96);
    ctx.fillText(price != null ? `Next: ${up.blurb[level]}` : 'Fully upgraded', x + 16, y + 122);
    if (price != null) {
      button(ctx, buttons, `buy:${up.id}`, x + 16, y + 142, 210, 48, `BUY — ${price} COINS`, { primary: save.wallet >= price, enabled: save.wallet >= price });
      if (save.wallet < price) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ff9aa8';
        ctx.font = `bold 14px ${FONT}`;
        ctx.fillText(`Need ${price - save.wallet} more`, x + 238, y + 170);
      }
    } else {
      ctx.fillStyle = '#7dff8a';
      ctx.font = `bold 17px ${FONT}`;
      ctx.fillText('MAX LEVEL INSTALLED', x + 16, y + 172);
    }
  });
  // Star progress strip.
  const y = 612;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText('CAMPAIGN STARS', 70, y);
  CIRCUITS.forEach((def, i) => {
    const x = 70 + i * 92;
    ctx.fillStyle = i < save.unlocked ? '#232b42' : '#171c2c';
    ctx.beginPath(); ctx.roundRect(x, y + 10, 84, 44, 8); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${i + 1} ${starsText(save.stars[i])}`, x + 42, y + 38);
    ctx.textAlign = 'left';
  });
  button(ctx, buttons, 'nextrace', 70, 690, 280, 52, 'NEXT RACE', { primary: true });
  button(ctx, buttons, 'back', 370, 690, 200, 52, 'BACK');
}

export function drawFinish(ctx, buttons, renderer, state, save, settlement, replay) {
  const r = state.result;
  panel(ctx, 30, 24, 1220, 752, 0.94);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`FINISH — P${r.position}/6`, 60, 76);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(`${state.circuit.def.name} · Total ${formatTime(r.totalTime)} · Best lap ${formatTime(r.bestLap)}`, 60, 106);
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(starsText(settlement.stars), 60, 144);
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillStyle = '#c9d4ee';
  ctx.fillText(`+${settlement.coins} coins${settlement.isNewBest ? ' · NEW BEST LAP!' : ''}`, 190, 142);
  if (settlement.unlockedNext) {
    ctx.fillStyle = '#7dff8a';
    ctx.fillText('NEXT CIRCUIT UNLOCKED!', 60, 170);
  }
  // Standings.
  ctx.font = `bold 16px ${FONT}`;
  r.standings.forEach((s, i) => {
    const y = 198 + i * 24;
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(70, y - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = s.isPlayer ? '#ffd23e' : '#e8ecf5';
    ctx.fillText(`P${i + 1} ${s.name}${s.bestLap ? ` — best ${formatTime(s.bestLap)}` : ''}`, 86, y);
  });
  // Diagnosis (right column).
  const dx = 560;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('WHERE YOU LOST TIME', dx, 76);
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = '#c9d4ee';
  ctx.fillText('LAP TIMES', dx, 104);
  const maxLap = Math.max(...r.lapTimes, 1);
  r.lapTimes.forEach((t, i) => {
    const y = 116 + i * 26;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#aeb9d4';
    ctx.fillText(`L${i + 1}`, dx, y + 14);
    ctx.fillStyle = t === Math.min(...r.lapTimes) ? '#7dff8a' : '#ffd23e';
    ctx.beginPath(); ctx.roundRect(dx + 34, y, 330 * (t / maxLap), 16, 5); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(formatTime(t), dx + 374, y + 14);
  });
  const slowName = state.circuit.def.corners[r.slowestSector];
  ctx.fillStyle = '#ff9aa8';
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(`Slowest corner: ${slowName} — avg ${r.sectorAvgKmh[r.slowestSector]} km/h`, dx, 212);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = '#aeb9d4';
  ctx.fillText('SECTOR SPEED (km/h)', dx, 238);
  const maxSec = Math.max(...r.sectorAvgKmh, 1);
  r.sectorAvgKmh.forEach((v, i) => {
    const x = dx + i * 56;
    const h = 64 * (v / maxSec);
    ctx.fillStyle = i === r.slowestSector ? '#ff5d73' : '#4dd2ff';
    ctx.fillRect(x, 310 - h, 40, h);
    ctx.fillStyle = '#fff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${v}`, x + 20, 326);
    ctx.textAlign = 'left';
  });
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = '#e8ecf5';
  const stats = [
    `Contact bumps: ${r.collisions}${r.collisions === 0 ? ' — clean race star!' : ''}`,
    `Off-track time: ${r.offTrackTime.toFixed(1)}s`,
    `Drift time: ${r.driftSeconds.toFixed(1)}s · Nitro fired: ${r.nitroUses}x`,
    `Top speed: ${r.topSpeedKmh} km/h · Fastest lap: ${r.fastestLap ? 'YES — star!' : 'no'}`,
  ];
  stats.forEach((line, i) => ctx.fillText(line, dx, 356 + i * 23));
  const tip = r.collisions >= 3
    ? `Tip: brake earlier into ${slowName} — contact cost you the clean-race star.`
    : r.offTrackTime > 4
      ? `Tip: stay off the grass at ${slowName}; the kerb is faster than the shortcut.`
      : r.nitroUses < 3
        ? 'Tip: drift longer through corners — a full nitro bar is worth ~2s a lap.'
        : `Tip: carry more speed through ${slowName} and fire nitro on the exit.`;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(tip, dx, 458);
  // Replay panel (bottom-left).
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('RACE REPLAY', 60, 368);
  const snap = replay.snapshot;
  renderer.drawMinimap(state, 60, 380, 300, 210, snap);
  ctx.fillStyle = '#c9d4ee';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(snap ? `t=${snap.t.toFixed(1)}s · LAP ${snap.lap}/3 · P${snap.pos}/6 · ${Math.round(snap.speed)} km/h` : 'No replay data', 60, 612);
  // Scrub bar.
  const barX = 60;
  const barY = 624;
  const barW = 300;
  ctx.fillStyle = '#232b42';
  ctx.beginPath(); ctx.roundRect(barX, barY, barW, 14, 6); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.roundRect(barX, barY, barW * replay.fraction, 14, 6); ctx.fill();
  buttons.push({ id: 'scrub', x: barX, y: barY - 6, w: barW, h: 26 });
  for (const ev of state.events) {
    const fx = barX + barW * (r.totalTime > 0 ? ev.t / r.totalTime : 0);
    ctx.fillStyle = ev.type === 'bump' ? '#ff5d73' : ev.type === 'nitro' ? '#37b6ff' : ev.type === 'overtake' ? '#7dff8a' : '#ffe9a8';
    ctx.fillRect(fx - 1.5, barY - 4, 3, 22);
  }
  button(ctx, buttons, 'replaytoggle', 60, 652, 150, 42, replay.playing ? 'PAUSE' : 'PLAY');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#aeb9d4';
  ctx.font = `13px ${FONT}`;
  ctx.fillText('Click the bar to scrub · dots = bumps/nitro/passes', 224, 678);
  // Event timeline (bottom-right of replay).
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('KEY MOMENTS', dx, 500);
  ctx.font = `13.5px ${FONT}`;
  ctx.textAlign = 'left';
  const shown = state.events.filter((e) => e.type !== 'nitro').slice(-7);
  shown.forEach((ev, i) => {
    ctx.fillStyle = snap && Math.abs(ev.t - snap.t) < 2 ? '#ffd23e' : '#c9d4ee';
    ctx.fillText(`${formatTime(ev.t)}  ${ev.text}`, dx, 524 + i * 19);
  });
  // Actions.
  const nextIdx = Math.min(state.circuit.index + 1, 11);
  button(ctx, buttons, 'retry', 60, 712, 190, 48, 'RETRY (R)');
  if (state.circuit.index < 11) button(ctx, buttons, 'nextcircuit', 266, 712, 270, 48, `NEXT — ${CIRCUITS[nextIdx].name.split(' ')[0].toUpperCase()}`, { primary: true });
  else button(ctx, buttons, 'nextcircuit', 266, 712, 270, 48, 'CHAMPION — TITLE', { primary: true });
  button(ctx, buttons, 'shop', 552, 712, 220, 48, 'UPGRADE SHOP');
  button(ctx, buttons, 'title', 788, 712, 190, 48, 'TITLE');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa3c8';
  ctx.font = `13px ${FONT}`;
  ctx.fillText(`Wallet ${save.wallet} coins · Stars ${totalStars(save)}/36`, 1000, 742);
}

export function drawPaused(ctx, buttons) {
  ctx.fillStyle = 'rgba(6,8,16,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 440, 250, 400, 280);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 36px ${FONT}`;
  ctx.fillText('PAUSED', 640, 320);
  button(ctx, buttons, 'resume', 520, 350, 240, 48, 'RESUME (P)', { primary: true });
  button(ctx, buttons, 'retry', 520, 410, 240, 48, 'RETRY (R)');
  button(ctx, buttons, 'title', 520, 470, 240, 48, 'QUIT TO TITLE');
}
