// LANTERN GP tuning: field size, race format, car physics and the five upgrades.
export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;
export const LAPS = 3;
export const RIVALS = 5;
export const CARS = RIVALS + 1;
export const SAVE_KEY = 'lantern-gp-save-v1';
export const TRACK_HALF = 62;          // half the road width in world units
export const SAMPLES = 720;            // centreline samples per circuit
export const SECTORS = 8;              // timing sectors per lap (diagnosis corners)

export const CAR = {
  accel: 210,          // units/s^2 at full throttle
  brake: 300,
  reverse: 90,
  topSpeed: 335,       // units/s (~196 km/h on the HUD scale)
  nitroTop: 430,
  nitroAccel: 320,
  turnRate: 2.55,      // rad/s at full lock
  grip: 7.5,           // how fast velocity aligns with heading (1/s)
  driftGrip: 2.1,      // grip while drifting
  drag: 0.55,          // quadratic-ish rolling drag coefficient
  offTrackDrag: 2.4,
  radius: 15,
  kmh: 0.585,          // world units/s -> km/h shown on the HUD
};

export const UPGRADES = [
  { id: 'tires', name: 'Grip Tires', icon: '◎', prices: [40, 90, 160],
    blurb: ['+12% corner grip', '+24% corner grip', '+38% corner grip'] },
  { id: 'turbo', name: 'Turbo', icon: '➤', prices: [50, 110, 190],
    blurb: ['+8% top speed', '+16% top speed', '+25% top speed'] },
  { id: 'nitro', name: 'Nitro Tank', icon: '✦', prices: [45, 100, 170],
    blurb: ['+30% nitro, faster drift charge', '+60% nitro, faster drift charge', '+100% nitro, fastest charge'] },
  { id: 'body', name: 'Light Body', icon: '◇', prices: [40, 95, 165],
    blurb: ['+10% turn rate, softer bumps', '+20% turn rate, softer bumps', '+30% turn rate, softest bumps'] },
  { id: 'wing', name: 'Lantern Wingman', icon: '✿', prices: [60, 130, 220],
    blurb: ['Draft rivals for speed + nitro trickle', 'Stronger draft, faster trickle', 'Strongest draft, fastest trickle'] },
];

// Coin payout by finishing position (P1..P6), plus 10 per star.
export const PAYOUT = [70, 52, 40, 28, 19, 12];

export const RIVAL_NAMES = ['MIO', 'REN', 'SORA', 'KAI', 'YUNA'];
export const RIVAL_COLORS = ['#ff5d73', '#ffb84d', '#4dd2ff', '#b48cff', '#7dff8a'];
export const PLAYER_COLOR = '#ffd23e';
