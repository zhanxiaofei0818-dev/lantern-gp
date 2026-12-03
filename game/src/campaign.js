// Campaign save: wallet, per-circuit stars and best laps, five upgrades, unlocks.
// Stored in localStorage; a fresh save starts with circuit 1 open and 30 coins.
import { SAVE_KEY, UPGRADES, PAYOUT } from './config.js';
import { CIRCUITS } from './tracks.js';

export function freshSave() {
  return {
    wallet: 30,
    stars: CIRCUITS.map(() => 0),
    bestLap: CIRCUITS.map(() => null),
    unlocked: 1,
    upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])),
    races: 0,
    wins: 0,
    champion: false,
  };
}

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw);
    const save = { ...freshSave(), ...parsed };
    save.upgrades = { ...freshSave().upgrades, ...(parsed.upgrades || {}) };
    return save;
  } catch {
    return freshSave();
  }
}

export function storeSave(save) {
  try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private window */ }
}

export function totalStars(save) {
  return save.stars.reduce((a, b) => a + b, 0);
}

export function upgradeLevel(save, id) {
  return save.upgrades[id] || 0;
}

export function nextPrice(save, id) {
  const def = UPGRADES.find((u) => u.id === id);
  const level = upgradeLevel(save, id);
  return level >= def.prices.length ? null : def.prices[level];
}

export function buyUpgrade(save, id) {
  const price = nextPrice(save, id);
  if (price == null || save.wallet < price) return false;
  save.wallet -= price;
  save.upgrades[id] = upgradeLevel(save, id) + 1;
  storeSave(save);
  return true;
}

// Stat multipliers the race sim reads from the save.
export function playerStats(save) {
  const tires = upgradeLevel(save, 'tires');
  const turbo = upgradeLevel(save, 'turbo');
  const nitro = upgradeLevel(save, 'nitro');
  const body = upgradeLevel(save, 'body');
  const wing = upgradeLevel(save, 'wing');
  return {
    gripMul: 1 + [0, 0.12, 0.24, 0.38][tires],
    topMul: 1 + [0, 0.08, 0.16, 0.25][turbo],
    accelMul: 1 + [0, 0.06, 0.12, 0.18][turbo],
    nitroCap: 100 * (1 + [0, 0.3, 0.6, 1.0][nitro]),
    nitroChargeMul: 1 + [0, 0.25, 0.5, 0.8][nitro],
    turnMul: 1 + [0, 0.1, 0.2, 0.3][body],
    bumpMul: [1, 0.8, 0.65, 0.5][body],
    wingLevel: wing,
    draftMul: [0, 0.10, 0.16, 0.22][wing],
    draftNitro: [0, 4, 7, 11][wing],
  };
}

// Settle a finished race: stars (podium / fastest lap / clean race), coins, unlock.
export function settleRace(save, circuitIndex, result) {
  const stars = (result.position <= 3 ? 1 : 0) + (result.fastestLap ? 1 : 0) + (result.collisions === 0 ? 1 : 0);
  const coins = PAYOUT[result.position - 1] + stars * 10 + Math.min(15, Math.floor(result.driftSeconds));
  const isNewBest = result.bestLap != null && (save.bestLap[circuitIndex] == null || result.bestLap < save.bestLap[circuitIndex]);
  if (isNewBest) save.bestLap[circuitIndex] = result.bestLap;
  save.stars[circuitIndex] = Math.max(save.stars[circuitIndex], stars);
  save.wallet += coins;
  save.races += 1;
  if (result.position === 1) save.wins += 1;
  const unlockedNext = circuitIndex + 1 < CIRCUITS.length && save.unlocked < circuitIndex + 2;
  if (unlockedNext) save.unlocked = circuitIndex + 2;
  if (circuitIndex === CIRCUITS.length - 1 && result.position <= 3) save.champion = true;
  storeSave(save);
  return { stars, coins, isNewBest, unlockedNext };
}
