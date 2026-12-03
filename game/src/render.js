// World rendering: night ground with festival dressing, the road ribbon with
// red-white kerbs and a checkered finish line under a lantern gantry, glowing
// lantern posts, skid marks, particles, headlight cones and the six cars.
import { CAR, SAMPLES, TRACK_HALF, VIEW } from './config.js';
import { clamp } from './random.js';
import { pointAt } from './tracks.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  let groundCache = null;
  let groundKey = -1;

  function buildGround(circuit) {
    const b = circuit.bounds;
    const pad = 500;
    const w = Math.ceil(b.maxX - b.minX + pad * 2);
    const h = Math.ceil(b.maxY - b.minY + pad * 2);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = circuit.def.ground;
    g.fillRect(0, 0, w, h);
    // Speckled ground texture (deterministic per circuit).
    let seed = circuit.index * 7919 + 13;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, 2 + rnd() * 7, 0, Math.PI * 2);
      g.fill();
    }
    // Festival stalls / tents scattered off-road.
    for (let i = 0; i < 46; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const wx = x + b.minX - pad;
      const wy = y + b.minY - pad;
      let near = false;
      for (let k = 0; k < SAMPLES; k += 12) {
        const p = circuit.points[k];
        if ((p.x - wx) ** 2 + (p.y - wy) ** 2 < 170 ** 2) { near = true; break; }
      }
      if (near) continue;
      const col = circuit.def.lantern[i % circuit.def.lantern.length];
      g.fillStyle = 'rgba(20,16,28,0.9)';
      g.fillRect(x - 16, y - 10, 32, 20);
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x - 20, y - 10); g.lineTo(x, y - 24); g.lineTo(x + 20, y - 10); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,230,160,0.85)';
      g.fillRect(x - 3, y - 4, 6, 8);
    }
    return { canvas: c, ox: b.minX - pad, oy: b.minY - pad };
  }

  function drawRoad(state, cam) {
    const circuit = state.circuit;
    const pts = circuit.points;
    const path = (offset, width, style, dash) => {
      ctx.beginPath();
      for (let i = 0; i <= SAMPLES; i++) {
        const p = pts[i % SAMPLES];
        const x = p.x + p.nx * offset - cam.x;
        const y = p.y + p.ny * offset - cam.y;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.setLineDash(dash || []);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    path(0, TRACK_HALF * 2 + 26, '#0c0e16');            // dark shoulder
    path(TRACK_HALF + 5, 10, '#e8e4da');                // kerb base
    path(-TRACK_HALF - 5, 10, '#e8e4da');
    path(TRACK_HALF + 5, 10, '#d23b4e', [26, 26]);      // kerb red blocks
    path(-TRACK_HALF - 5, 10, '#d23b4e', [26, 26]);
    path(0, TRACK_HALF * 2, '#2b3040');                 // asphalt
    path(0, TRACK_HALF * 2 - 14, '#323848');
    path(0, 4, 'rgba(255,240,200,0.55)', [30, 34]);     // centre dashes
    // Start grid slots.
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let slot = 0; slot < 6; slot++) {
      const s = SAMPLES - 16 - Math.floor(slot / 2) * 15;
      const p = pointAt(circuit, s);
      const lat = slot % 2 === 0 ? -24 : 24;
      ctx.save();
      ctx.translate(p.x + p.nx * lat - cam.x, p.y + p.ny * lat - cam.y);
      ctx.rotate(p.angle);
      ctx.fillRect(-16, -13, 32, 3);
      ctx.fillRect(-16, 10, 32, 3);
      ctx.restore();
    }
    drawFinishLine(state, cam);
  }

  function drawFinishLine(state, cam) {
    const circuit = state.circuit;
    const p = pointAt(circuit, 0);
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.angle);
    // Checkered band across the road.
    const rows = 3;
    const cols = 12;
    const cw = (TRACK_HALF * 2) / cols;
    const ch = 13;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f2e8' : '#14161f';
        ctx.fillRect(-ch + r * ch, -TRACK_HALF + c * cw, ch, cw);
      }
    }
    // Lantern gantry over the line.
    ctx.fillStyle = '#241a30';
    ctx.fillRect(-6, -TRACK_HALF - 34, 12, 34);
    ctx.fillRect(-6, TRACK_HALF, 12, 34);
    ctx.fillRect(-8, -TRACK_HALF - 38, 16, TRACK_HALF * 2 + 76);
    const cols2 = circuit.def.lantern;
    for (let i = 0; i < 9; i++) {
      const ly = -TRACK_HALF - 20 + i * ((TRACK_HALF * 2 + 40) / 8);
      const col = cols2[i % cols2.length];
      const grad = ctx.createRadialGradient(0, ly, 1, 0, ly, 20);
      grad.addColorStop(0, col);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, ly, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(0, ly, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // FINISH label stays upright above the gantry whatever the road angle.
    ctx.fillStyle = 'rgba(10,14,28,0.85)';
    ctx.beginPath(); ctx.roundRect(x - 44, y - TRACK_HALF - 78, 88, 26, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINISH', x, y - TRACK_HALF - 60);
  }

  function drawLanterns(state, cam, time) {
    for (const l of state.circuit.lanterns) {
      const x = l.x - cam.x;
      const y = l.y - cam.y;
      if (x < -60 || y < -60 || x > VIEW.width + 60 || y > VIEW.height + 60) continue;
      const flicker = 0.82 + 0.18 * Math.sin(time * 3 + l.phase);
      const grad = ctx.createRadialGradient(x, y, 1, x, y, 42 * flicker);
      grad.addColorStop(0, l.color);
      grad.addColorStop(0.35, l.color + '55');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, 42 * flicker, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a1f33';
      ctx.fillRect(x - 1.5, y + 5, 3, 12);
      ctx.fillStyle = l.color;
      ctx.beginPath(); ctx.ellipse(x, y, 6.5, 8.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.ellipse(x, y, 2.4, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawCar(car, cam, time, isWingman) {
    const x = car.x - cam.x;
    const y = car.y - cam.y;
    if (x < -80 || y < -80 || x > VIEW.width + 80 || y > VIEW.height + 80) return;
    // Headlight cone.
    const hx = Math.cos(car.angle);
    const hy = Math.sin(car.angle);
    const grad = ctx.createRadialGradient(x + hx * 20, y + hy * 20, 4, x + hx * 90, y + hy * 90, 95);
    grad.addColorStop(0, 'rgba(255,240,190,0.20)');
    grad.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x + hx * 16, y + hy * 16);
    ctx.arc(x + hx * 16, y + hy * 16, 95, car.angle - 0.42, car.angle + 0.42);
    ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(car.angle);
    // Shadow + body.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(2, 4, 19, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#15161d';
    for (const [wx, wy] of [[11, -11], [11, 11], [-11, -11], [-11, 11]]) ctx.fillRect(wx - 4, wy - 3, 8, 6);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-18, -10, 36, 20, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(-18, -3, 36, 6);
    ctx.fillStyle = '#1b2130';
    ctx.beginPath(); ctx.roundRect(-6, -7, 13, 14, 4); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(16, -8, 3, 4);
    ctx.fillRect(16, 4, 3, 4);
    ctx.fillStyle = '#ff5d5d';
    ctx.fillRect(-19, -8, 2.5, 4);
    ctx.fillRect(-19, 4, 2.5, 4);
    // Rear wing.
    ctx.fillStyle = '#22263a';
    ctx.fillRect(-20, -12, 5, 24);
    ctx.restore();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, 26 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', x, y - 32);
      if (isWingman) {
        const wx = x - hx * 34 + Math.sin(time * 4) * 4;
        const wy = y - hy * 34 + Math.cos(time * 5) * 3;
        const wg = ctx.createRadialGradient(wx, wy, 1, wx, wy, 26);
        wg.addColorStop(0, '#ffe9a8');
        wg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = wg;
        ctx.beginPath(); ctx.arc(wx, wy, 26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath(); ctx.ellipse(wx, wy, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(car.name, x, y - 24);
    }
    if (car.drafting) {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DRAFT!', x, y - 44);
    }
  }

  function drawParticles(state, cam) {
    for (const p of state.particles) {
      const x = p.x - cam.x;
      const y = p.y - cam.y;
      const a = clamp(p.life / p.maxLife, 0, 1);
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(210,215,230,${0.30 * a})`;
        ctx.beginPath(); ctx.arc(x, y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'flame') {
        ctx.fillStyle = `rgba(90,200,255,${0.75 * a})`;
        ctx.beginPath(); ctx.arc(x, y, p.size * a, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255,170,60,${0.6 * a})`;
        ctx.beginPath(); ctx.arc(x, y, p.size * a * 0.55, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255,220,120,${a})`;
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
    }
  }

  return {
    ctx,
    drawWorld(state, time, wingman) {
      const circuit = state.circuit;
      const player = state.player;
      const speed = Math.hypot(player.vx, player.vy);
      const lookX = player.x + player.vx * 0.32;
      const lookY = player.y + player.vy * 0.32;
      const cam = {
        x: clamp(lookX, circuit.bounds.minX - 200, circuit.bounds.maxX + 200) - VIEW.width / 2,
        y: clamp(lookY, circuit.bounds.minY - 200, circuit.bounds.maxY + 200) - VIEW.height / 2,
      };
      cam.x = lookX - VIEW.width / 2;
      cam.y = lookY - VIEW.height / 2;
      ctx.fillStyle = circuit.def.sky;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      if (groundKey !== circuit.index) { groundCache = buildGround(circuit); groundKey = circuit.index; }
      ctx.drawImage(groundCache.canvas, groundCache.ox - cam.x, groundCache.oy - cam.y);
      // Skid marks under the cars.
      ctx.strokeStyle = 'rgba(10,10,14,0.55)';
      ctx.lineWidth = 5;
      for (const s of state.skids) {
        ctx.save();
        ctx.translate(s.x - cam.x, s.y - cam.y);
        ctx.rotate(s.angle);
        ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(6, -8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(6, 8); ctx.stroke();
        ctx.restore();
      }
      drawRoad(state, cam);
      drawLanterns(state, cam, time);
      drawParticles(state, cam);
      const sorted = [...state.cars].sort((a, b) => a.y - b.y);
      for (const car of sorted) drawCar(car, cam, time, wingman);
      // Vignette.
      const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.45, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.34)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      return cam;
    },
    drawMinimap(state, x, y, w, h, replaySnap) {
      const circuit = state.circuit;
      const b = circuit.bounds;
      const scale = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) * 0.92;
      const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
      const oy = y + h / 2 - ((b.minY + b.maxY) / 2) * scale;
      ctx.fillStyle = 'rgba(10,14,26,0.82)';
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(255,210,62,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i <= SAMPLES; i += 6) {
        const p = circuit.points[i % SAMPLES];
        const px = p.x * scale + ox;
        const py = p.y * scale + oy;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#8fa3c8';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = '#e8ecf5';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Finish tick.
      const f = circuit.points[0];
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(f.x * scale + ox - 5, f.y * scale + oy - 2, 10, 4);
      const cars = replaySnap
        ? replaySnap.cars.map((c, i) => ({ x: c.x, y: c.y, color: state.cars[i].color, isPlayer: state.cars[i].isPlayer }))
        : state.cars;
      for (const car of cars) {
        ctx.fillStyle = car.color;
        ctx.beginPath(); ctx.arc(car.x * scale + ox, car.y * scale + oy, car.isPlayer ? 5 : 4, 0, Math.PI * 2); ctx.fill();
        if (car.isPlayer) {
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(circuit.def.place.toUpperCase(), x + 8, y + 15);
    },
  };
}
