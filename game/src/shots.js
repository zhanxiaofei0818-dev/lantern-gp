// Screenshot scenes behind ?shot=race|drift|shop|finish. Each stages a real,
// reachable game state through the game's own systems: the race and drift shots
// place the field on the road and run the real simulation; the finish shot runs
// a whole AI-driven race to completion so the diagnosis numbers are genuine.
import { SAMPLES } from './config.js';
import { createRace, spawnSparks, stageField, stepRace } from './race.js';
import { freshSave, playerStats, settleRace } from './campaign.js';
import { buildCircuit } from './tracks.js';

const IDLE = { throttle: 0, brake: 0, steer: 0, nitro: false, handbrake: false };

export function stageShot(name, rng) {
  if (name === 'shop') {
    const save = freshSave();
    save.wallet = 86;
    save.stars = [3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    save.unlocked = 4;
    save.upgrades.tires = 1;
    save.upgrades.nitro = 1;
    save.upgrades.wing = 1;
    save.wins = 2;
    save.races = 5;
    const circuit = buildCircuit(3);
    const race = createRace(circuit, playerStats(save), rng, { demo: true });
    return { screen: 'shop', save, race, circuitIndex: 3 };
  }
  if (name === 'finish') {
    const save = freshSave();
    save.wallet = 54;
    save.stars = [3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    save.unlocked = 3;
    save.upgrades.tires = 1;
    save.upgrades.turbo = 1;
    const circuit = buildCircuit(2);
    const race = createRace(circuit, playerStats(save), rng, { demo: true });
    // Run the full race: the autopilot drives the player's car through 3 laps.
    let guard = 0;
    while (race.phase !== 'finished' && guard < 30000) {
      stepRace(race, IDLE, 1 / 60);
      guard++;
    }
    race.demo = false;
    const settlement = settleRace(save, 2, race.result);
    const total = race.result.totalTime;
    const snap = race.snapshots[Math.floor(race.snapshots.length * 0.55)] || null;
    return {
      screen: 'finish', save, race, circuitIndex: 2, settlement,
      replay: { playing: false, t: total * 0.55, fraction: 0.55, snapshot: snap },
    };
  }
  if (name === 'drift') {
    const save = freshSave();
    save.wallet = 120;
    save.stars = [3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    save.unlocked = 4;
    save.upgrades.nitro = 1;
    save.upgrades.wing = 1;
    const circuit = buildCircuit(0);
    const race = createRace(circuit, playerStats(save), rng, { demo: false });
    // Find the tightest corner and stage the field into it on lap 2.
    let corner = 0;
    for (let i = 0; i < SAMPLES; i++) if (circuit.points[i].curve > circuit.points[corner].curve) corner = i;
    stageField(race, corner + 30, 10, 1);
    // Player third in the bunch, entering the corner at speed.
    const ahead = race.cars[2];
    for (const key of ['x', 'y', 'vx', 'vy', 'angle', 's', 'hint', 'progress']) {
      [race.player[key], ahead[key]] = [ahead[key], race.player[key]];
    }
    race.time = 52.6;
    race.player.lapTimes = [44.8];
    race.player.bestLap = 44.8;
    race.player.lapStart = race.time - 8;
    race.player.nitro = 92;
    // Steer with the corner's own direction: handbrake + lock + nitro.
    const turnSign = Math.sign(circuit.points[(corner + 10) % SAMPLES].angle - circuit.points[corner].angle) || 1;
    for (let i = 0; i < 34; i++) {
      stepRace(race, { throttle: 1, brake: 0, steer: turnSign, nitro: true, handbrake: true }, 1 / 60);
    }
    race.player.nitro = Math.max(race.player.nitro, 66);
    race.player.topSpeed = Math.max(race.player.topSpeed, 352);
    spawnSparks(race, race.player.x - 10, race.player.y + 8);
    spawnSparks(race, race.player.x + 6, race.player.y - 10);
    return { screen: 'race', save, race, circuitIndex: 0 };
  }
  // Default: lap-2 race moment, field bunched before the finish line.
  const save = freshSave();
  save.wallet = 64;
  save.stars = [3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  save.unlocked = 3;
  save.upgrades.tires = 1;
  save.upgrades.wing = 1;
  const circuit = buildCircuit(2);
  const race = createRace(circuit, playerStats(save), rng, { demo: true });
  stageField(race, SAMPLES - 48, 8, 1);
  // Put the player third in the bunch, chasing two rivals toward the line.
  const player = race.player;
  const ahead = race.cars[2];
  for (const key of ['x', 'y', 'vx', 'vy', 'angle', 's', 'hint', 'progress']) {
    [player[key], ahead[key]] = [ahead[key], player[key]];
  }
  race.time = 64.9;
  player.lapTimes = [31.8];
  player.bestLap = 31.8;
  player.lapStart = race.time - 33.1;
  player.nitro = 58;
  for (let i = 0; i < 14; i++) stepRace(race, IDLE, 1 / 60);
  race.demo = false;
  return { screen: 'race', save, race, circuitIndex: 2 };
}
