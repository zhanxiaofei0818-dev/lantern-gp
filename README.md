# lantern-gp

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/zhanxiaofei0818-dev/lantern-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/zhanxiaofei0818-dev/lantern-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**LANTERN GP — 12 Circuits** is a complete night lantern-festival racing game in plain JavaScript and Canvas — no libraries, no network, all art drawn procedurally in code. You race 3 laps against 5 named rivals on 12 festival circuits (Night Market Loop, Dam Crest Run, Terrace Switchbacks, Harbor Lights GP and eight more), each a hand-laid closed spline with red-white kerbs, glowing lantern posts and a checkered finish line under a lantern gantry. Drifting through corners charges your nitro tank, Space fires it, and the Lantern Wingman upgrade lets you draft rivals for speed and nitro. The HUD always shows your lap counter, position with live standings and gaps, a big km/h speed readout, the nitro bar and a minimap with every car on it. Each race settles up to 3 stars (podium, fastest lap, clean race with no contact) and coins for a wallet that buys 5 upgrades with 3 levels each (Grip Tires, Turbo, Nitro Tank, Light Body, Lantern Wingman — every effect real), circuits unlock in order, and progress saves in localStorage. The finish screen shows your position and standings plus a "Where you lost time" diagnosis: per-lap time bars, your slowest corner by name with sector-speed bars, contact and off-track accounting, one concrete tip, and a scrubbable replay of the whole race on the minimap with its key-moments timeline.

Controls: WASD or arrow keys drive, Space fires nitro, Shift plus steering handbrake-drifts to charge nitro, P pauses, R retries instantly, M mutes. Mouse clicks every button.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

To hand the entry in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=8rphe70g&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
