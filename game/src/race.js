// Race simulation: arcade car physics with drift-charged nitro, five AI rivals
// following the centreline with curvature braking and mild rubber-banding, lap and
// sector timing, collision and off-track accounting, an event timeline and 4 Hz
// snapshots that power the finish diagnosis and replay.
import { CAR, CARS, LAPS, RIVAL_COLORS, RIVAL_NAMES, SAMPLES, SECTORS, TRACK_HALF } from './config.js';
import { angleDiff, clamp } from './random.js';
import { nearestSample, pointAt, sectorOf } from './tracks.js';

const wrapDelta = (d) => {
  const n = SAMPLES;
  let v = ((d % n) + n) % n;
  if (v > n / 2) v -= n;
  return v;
};

function makeCar(circuit, slot, isPlayer, skill, name, color) {
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const s = SAMPLES - 16 - row * 15;
  const lat = col === 0 ? -24 : 24;
  const p = pointAt(circuit, s);
  return {
    isPlayer, name, color, skill,
    x: p.x + p.nx * lat, y: p.y + p.ny * lat,
    vx: 0, vy: 0, angle: p.angle,
    s, progress: s - SAMPLES, hint: Math.floor(s),
    lap: 1, lapStart: 0, lapTimes: [], bestLap: null,
    sector: sectorOf(s), sectorStart: 0, sectorSpeedSum: new Array(SECTORS).fill(0), sectorSamples: new Array(SECTORS).fill(0),
    finished: false, finishTime: null, position: slot + 1,
    nitro: 40, nitroOn: false, drifting: false, slip: 0,
    latTarget: lat, latTimer: 0, bumpCooldown: 0,
    collisions: 0, offTrack: false, offTrackTime: 0, driftSeconds: 0, nitroUses: 0, topSpeed: 0,
    wheelSpin: 0,
  };
}

export function createRace(circuit, stats, rng, options = {}) {
  const skills = [1.0, 0.986, 0.972, 0.958, 0.944];
  for (let i = skills.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [skills[i], skills[j]] = [skills[j], skills[i]];
  }
  const cars = [];
  const playerSlot = 3;
  let rivalIdx = 0;
  for (let slot = 0; slot < CARS; slot++) {
    if (slot === playerSlot) {
      cars.push(makeCar(circuit, slot, true, 1.0, 'YOU', '#ffd23e'));
    } else {
      cars.push(makeCar(circuit, slot, false, skills[rivalIdx] * circuit.def.pace, RIVAL_NAMES[rivalIdx], RIVAL_COLORS[rivalIdx]));
      rivalIdx++;
    }
  }
  const player = cars[playerSlot];
  player.nitro = stats.nitroCap * 0.4;
  return {
    circuit, stats, rng, cars, player,
    phase: 'countdown', countdown: 3.4, beepStage: 4,
    time: 0, demo: !!options.demo,
    events: [], snapshots: [], snapTimer: 0,
    skids: [], particles: [],
    lastPosition: player.position,
    result: null, flags: {},
  };
}

function addEvent(state, type, text) {
  state.events.push({ t: state.time, type, text });
  if (state.events.length > 80) state.events.shift();
}

function targetSpeedFor(car, circuit) {
  let maxCurve = 0;
  for (let k = 6; k <= 34; k += 4) {
    const p = circuit.points[(((car.hint + k) % SAMPLES) + SAMPLES) % SAMPLES];
    if (p.curve > maxCurve) maxCurve = p.curve;
  }
  const cornerFactor = clamp(1.12 - maxCurve * 1.55, 0.34, 1);
  return CAR.topSpeed * car.skill * cornerFactor;
}

// AI (and autopilot) controller: aim at a lookahead point on the racing line.
export function aiInput(state, car) {
  const circuit = state.circuit;
  const speed = Math.hypot(car.vx, car.vy);
  const lookahead = 14 + speed * 0.055;
  car.latTimer -= 1 / 60;
  if (car.latTimer <= 0) {
    car.latTimer = state.rng.range(2.5, 5);
    car.latTarget = state.rng.range(-30, 30);
  }
  // Avoid a car directly ahead by shifting the line.
  for (const other of state.cars) {
    if (other === car) continue;
    const dp = other.progress - car.progress;
    if (dp > 0 && dp < 9) {
      const oLat = nearestSample(circuit, other.x, other.y, other.hint).lateral;
      const myLat = nearestSample(circuit, car.x, car.y, car.hint).lateral;
      if (Math.abs(oLat - myLat) < 26) car.latTarget = clamp(myLat + (myLat >= oLat ? 30 : -30), -38, 38);
    }
  }
  const target = pointAt(circuit, car.s + lookahead);
  const tx = target.x + target.nx * car.latTarget;
  const ty = target.y + target.ny * car.latTarget;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(car.angle, desired);
  let want = targetSpeedFor(car, circuit);
  // Mild rubber-banding around the player keeps the pack honest but close.
  if (!car.isPlayer) {
    const gap = state.player.progress - car.progress;
    want *= clamp(1 + gap * 0.00012, 0.96, 1.045);
  }
  const straight = Math.abs(diff) < 0.14;
  // Drift the tight corners: handbrake + full lock when a hairpin is close ahead.
  let maxCurve = 0;
  for (let k = 4; k <= 22; k += 3) {
    const p = circuit.points[(((car.hint + k) % SAMPLES) + SAMPLES) % SAMPLES];
    if (p.curve > maxCurve) maxCurve = p.curve;
  }
  const drifting = (want < CAR.topSpeed * 0.66 && speed > want * 1.12 && speed > 128) || (maxCurve > 0.3 && speed > 165) || (Math.abs(diff) > 0.45 && speed > 175);
  return {
    throttle: speed < want ? 1 : 0,
    brake: speed > want + 26 ? 1 : 0,
    steer: drifting ? Math.sign(diff || 1) : clamp(diff * 2.6, -1, 1),
    nitro: straight && speed > 140 && car.nitro > 30 && want > CAR.topSpeed * 0.72,
    handbrake: drifting,
  };
}

function stepCar(state, car, input, dt) {
  const circuit = state.circuit;
  const stats = car.isPlayer ? state.stats : null;
  const gripMul = stats ? stats.gripMul : 1;
  const topMul = stats ? stats.topMul : 1;
  const accelMul = stats ? stats.accelMul : 1;
  const turnMul = stats ? stats.turnMul : 1;
  const speed = Math.hypot(car.vx, car.vy);
  const velAngle = speed > 1 ? Math.atan2(car.vy, car.vx) : car.angle;
  car.slip = angleDiff(car.angle, velAngle);

  // Steering: less lock at very low speed, full lock once rolling.
  const lock = clamp(speed / 60, 0, 1) * (input.handbrake ? 1.35 : 1);
  car.angle += input.steer * CAR.turnRate * turnMul * lock * dt * (speed > 4 || input.throttle ? 1 : 0);

  // Nitro. Rivals slowly refill their own tanks so they can fire on straights.
  const nitroCap = stats ? stats.nitroCap : 100;
  if (!car.isPlayer && !car.nitroOn) car.nitro = Math.min(nitroCap, car.nitro + 7 * dt);
  const wasNitro = car.nitroOn;
  car.nitroOn = !!input.nitro && car.nitro > 0.5 && speed > 20;
  if (car.nitroOn) {
    car.nitro = Math.max(0, car.nitro - 34 * dt);
    if (!wasNitro) {
      car.nitroUses += 1;
      if (car.isPlayer) { addEvent(state, 'nitro', 'Nitro fired'); state.flags.nitroStart = true; }
    }
    spawnFlame(state, car);
  }

  // Longitudinal forces along heading.
  const hx = Math.cos(car.angle);
  const hy = Math.sin(car.angle);
  const fwd = car.vx * hx + car.vy * hy;
  const top = (car.nitroOn ? CAR.nitroTop : CAR.topSpeed) * topMul * (car.isPlayer ? 1 : car.skill);
  let accel = 0;
  if (input.throttle && fwd < top) accel += CAR.accel * accelMul * (car.nitroOn ? 1.55 : 1);
  if (car.nitroOn && fwd < top) accel += CAR.nitroAccel * 0.55;
  if (input.brake) accel -= fwd > 12 ? CAR.brake : CAR.reverse;
  // Lantern Wingman draft: tucked behind a rival, the wingman pulls you along.
  if (car.isPlayer && stats && stats.wingLevel > 0) {
    for (const other of state.cars) {
      if (other === car) continue;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const ahead = dx * hx + dy * hy;
      const side = Math.abs(-dx * hy + dy * hx);
      if (ahead > 18 && ahead < 85 && side < 30) {
        accel += CAR.topSpeed * stats.draftMul;
        car.nitro = Math.min(nitroCap, car.nitro + stats.draftNitro * dt);
        car.drafting = true;
        break;
      }
    }
  }
  car.vx += hx * accel * dt;
  car.vy += hy * accel * dt;

  // Grip: bleed lateral velocity; drifting keeps the slide and charges nitro.
  car.drifting = speed > 125 && (Math.abs(car.slip) > 0.30 || (input.handbrake && Math.abs(input.steer) > 0.4));
  const grip = (car.drifting || input.handbrake ? CAR.driftGrip : CAR.grip * gripMul);
  const latX = car.vx - hx * fwd;
  const latY = car.vy - hy * fwd;
  const bleed = Math.min(1, grip * dt);
  car.vx -= latX * bleed;
  car.vy -= latY * bleed;
  if (car.drifting) {
    const charge = 30 * (stats ? stats.nitroChargeMul : 1);
    car.nitro = Math.min(nitroCap, car.nitro + charge * dt);
    if (car.isPlayer) {
      car.driftSeconds += dt;
      state.flags.drifting = true;
    }
    spawnSmoke(state, car);
    addSkid(state, car);
  }
  if (input.handbrake && speed > 60) {
    car.vx -= car.vx * 0.9 * dt;
    car.vy -= car.vy * 0.9 * dt;
  }

  // Drag and off-track slowdown.
  const near = nearestSample(circuit, car.x, car.y, car.hint);
  car.hint = near.index;
  car.offTrack = near.dist > TRACK_HALF;
  const dragK = CAR.drag * (car.offTrack ? CAR.offTrackDrag : 1) * (car.nitroOn ? 0.55 : 1);
  const sp2 = Math.hypot(car.vx, car.vy);
  if (sp2 > 0) {
    const decel = Math.min(sp2, dragK * sp2 * dt * 0.28 + (car.offTrack ? 60 * dt : 0));
    car.vx -= (car.vx / sp2) * decel;
    car.vy -= (car.vy / sp2) * decel;
  }
  if (car.isPlayer && car.offTrack && state.phase === 'racing') car.offTrackTime += dt;
  // Soft barrier well outside the kerbs pushes cars back toward the road.
  if (near.dist > TRACK_HALF + 78) {
    const p = circuit.points[near.index];
    const dx = p.x - car.x;
    const dy = p.y - car.y;
    const m = Math.hypot(dx, dy) || 1;
    car.vx += (dx / m) * 260 * dt;
    car.vy += (dy / m) * 260 * dt;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.wheelSpin += sp2 * dt * 0.09;
  car.topSpeed = Math.max(car.topSpeed, sp2);

  // Progress, laps, sectors.
  const after = nearestSample(circuit, car.x, car.y, car.hint);
  car.hint = after.index;
  const delta = wrapDelta(after.s - car.s);
  car.s = after.s;
  car.progress += delta;
  const newLap = clamp(Math.floor(car.progress / SAMPLES) + 1, 1, LAPS + 1);
  if (state.phase === 'racing' && newLap > car.lap && car.progress > 0) {
    const lapTime = state.time - car.lapStart;
    car.lapTimes.push(lapTime);
    if (car.bestLap == null || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lapStart = state.time;
    if (car.isPlayer && newLap <= LAPS) {
      addEvent(state, 'lap', `Lap ${newLap} — ${lapTime.toFixed(1)}s`);
      state.flags.lapDone = newLap;
    }
  }
  car.lap = newLap;
  const sector = sectorOf(car.s);
  if (sector !== car.sector) car.sector = sector;
  // Skip the standing start so sector averages describe cornering, not the grid.
  if (state.time > 5) {
    car.sectorSpeedSum[sector] += sp2;
    car.sectorSamples[sector] += 1;
  }
  if (!car.finished && car.progress >= LAPS * SAMPLES) {
    car.finished = true;
    car.finishTime = state.time;
    if (!car.isPlayer) addEvent(state, 'finish', `${car.name} finished`);
  }
}

function spawnSmoke(state, car) {
  if (state.particles.length > 260) return;
  const back = 14;
  state.particles.push({
    x: car.x - Math.cos(car.angle) * back + state.rng.range(-5, 5),
    y: car.y - Math.sin(car.angle) * back + state.rng.range(-5, 5),
    vx: -car.vx * 0.12, vy: -car.vy * 0.12, life: 0.7, maxLife: 0.7, size: state.rng.range(5, 10), kind: 'smoke',
  });
}
function spawnFlame(state, car) {
  if (state.particles.length > 260) return;
  state.particles.push({
    x: car.x - Math.cos(car.angle) * 17, y: car.y - Math.sin(car.angle) * 17,
    vx: -Math.cos(car.angle) * 120, vy: -Math.sin(car.angle) * 120,
    life: 0.22, maxLife: 0.22, size: state.rng.range(6, 11), kind: 'flame',
  });
}
export function spawnSparks(state, x, y) {
  for (let i = 0; i < 10 && state.particles.length < 300; i++) {
    const a = state.rng.range(0, Math.PI * 2);
    const v = state.rng.range(60, 220);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35, maxLife: 0.35, size: 2.5, kind: 'spark' });
  }
}
function addSkid(state, car) {
  state.skids.push({ x: car.x, y: car.y, angle: car.angle, life: 6 });
  if (state.skids.length > 900) state.skids.splice(0, state.skids.length - 900);
}

function collide(state, dt) {
  const cars = state.cars;
  for (const car of cars) car.bumpCooldown = Math.max(0, car.bumpCooldown - dt);
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const minD = CAR.radius * 2;
      if (d2 >= minD * minD || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const push = (minD - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const bumpMul = state.stats.bumpMul;
        const imp = -rel * 0.62;
        a.vx -= nx * imp * (a.isPlayer ? bumpMul : 1); a.vy -= ny * imp * (a.isPlayer ? bumpMul : 1);
        b.vx += nx * imp * (b.isPlayer ? bumpMul : 1); b.vy += ny * imp * (b.isPlayer ? bumpMul : 1);
        spawnSparks(state, (a.x + b.x) / 2, (a.y + b.y) / 2);
        const playerInvolved = a.isPlayer || b.isPlayer;
        const other = a.isPlayer ? b : a;
        if (playerInvolved && rel < -34 && state.player.bumpCooldown <= 0 && state.phase === 'racing') {
          state.player.collisions += 1;
          state.player.bumpCooldown = 0.6;
          addEvent(state, 'bump', `Contact with ${other.name}`);
          state.flags.bump = true;
        }
      }
    }
  }
}

function updatePositions(state) {
  const ranked = [...state.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ranked.forEach((car, i) => { car.position = i + 1; });
  const pos = state.player.position;
  if (state.phase === 'racing' && pos !== state.lastPosition) {
    addEvent(state, 'overtake', pos < state.lastPosition ? `Up to P${pos}` : `Down to P${pos}`);
    state.lastPosition = pos;
  }
  return ranked;
}

export function stepRace(state, playerInput, dt) {
  state.flags = {};
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const stage = Math.ceil(state.countdown);
    if (stage < state.beepStage && stage >= 0) {
      state.beepStage = stage;
      state.flags.beep = stage === 0;
    }
    if (state.countdown <= 0) {
      state.phase = 'racing';
      state.time = 0;
      for (const car of state.cars) { car.lapStart = 0; car.sectorStart = 0; }
      addEvent(state, 'start', 'Lights out');
    }
    return state.flags;
  }
  if (state.phase !== 'racing') return state.flags;
  state.time += dt;
  for (const car of state.cars) {
    const input = car.isPlayer && !state.demo ? playerInput : aiInput(state, car);
    stepCar(state, car, input, dt);
  }
  collide(state, dt);
  updatePositions(state);
  // Particles and skids age.
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.skids.length - 1; i >= 0; i--) {
    state.skids[i].life -= dt;
    if (state.skids[i].life <= 0) state.skids.splice(i, 1);
  }
  // Snapshots for the replay (4 Hz).
  state.snapTimer -= dt;
  if (state.snapTimer <= 0) {
    state.snapTimer = 0.25;
    state.snapshots.push({
      t: state.time,
      cars: state.cars.map((c) => ({ s: c.s, prog: c.progress, x: c.x, y: c.y, angle: c.angle })),
      speed: Math.hypot(state.player.vx, state.player.vy) * CAR.kmh,
      pos: state.player.position,
      lap: Math.min(state.player.lap, LAPS),
    });
    if (state.snapshots.length > 1600) state.snapshots.shift();
  }
  if (state.player.finished) finishRace(state);
  if (state.demo && state.time > 240) state.phase = 'finished';
  return state.flags;
}

function finishRace(state) {
  state.phase = 'finished';
  const player = state.player;
  const ranked = updatePositions(state);
  const aiBest = Math.min(...state.cars.filter((c) => !c.isPlayer).map((c) => c.bestLap ?? Infinity));
  const sectorAvg = player.sectorSpeedSum.map((sum, i) => (player.sectorSamples[i] ? sum / player.sectorSamples[i] : 0));
  let slowest = 0;
  for (let i = 1; i < SECTORS; i++) if (sectorAvg[i] < sectorAvg[slowest]) slowest = i;
  addEvent(state, 'finish', `Finished P${player.position}`);
  state.result = {
    position: player.position,
    totalTime: player.finishTime ?? state.time,
    lapTimes: [...player.lapTimes],
    bestLap: player.bestLap,
    fastestLap: player.bestLap != null && player.bestLap <= aiBest,
    collisions: player.collisions,
    offTrackTime: player.offTrackTime,
    driftSeconds: player.driftSeconds,
    nitroUses: player.nitroUses,
    topSpeedKmh: Math.round(player.topSpeed * CAR.kmh),
    sectorAvgKmh: sectorAvg.map((v) => Math.round(v * CAR.kmh)),
    slowestSector: slowest,
    standings: ranked.map((c) => ({ name: c.name, isPlayer: c.isPlayer, color: c.color, bestLap: c.bestLap, finishTime: c.finishTime })),
  };
}

// Test/shot helper: place the whole field at a race moment (real positions on the road).
export function stageField(state, baseS, spread, playerProgressLaps) {
  const circuit = state.circuit;
  state.cars.forEach((car, i) => {
    const s = baseS - i * spread;
    const p = pointAt(circuit, s);
    const lat = i % 2 === 0 ? -20 : 20;
    car.x = p.x + p.nx * lat;
    car.y = p.y + p.ny * lat;
    car.angle = p.angle;
    car.s = ((s % SAMPLES) + SAMPLES) % SAMPLES;
    car.hint = Math.floor(car.s);
    const speed = CAR.topSpeed * (0.86 - i * 0.02);
    car.vx = Math.cos(p.angle) * speed;
    car.vy = Math.sin(p.angle) * speed;
    car.progress = playerProgressLaps * SAMPLES + (baseS - i * spread);
    car.lap = playerProgressLaps + 1;
    car.finished = false;
  });
  state.phase = 'racing';
  updatePositions(state);
}
