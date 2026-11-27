// Aurora Night Rescue — the HUD: a bright glass-style DOM overlay that stays
// legible against the night sky, plus the cockpit instrument panel, six glowing
// dials drawn on a canvas and used as a texture on the panel in cockpit view.
import { KT, FT, formatTime, headingDegrees } from './config.js';

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/** Build the DOM HUD inside #hud and return update functions. */
export function buildHud() {
  const root = document.getElementById('hud');
  root.innerHTML = `
    <div class="panel tl">
      <div class="big"><span class="label">ALT</span><span id="hud-alt">0</span><span class="unit">ft</span></div>
      <div class="big"><span class="label">SPD</span><span id="hud-spd">0</span><span class="unit">kt</span></div>
      <div class="big"><span class="label">HDG</span><span id="hud-hdg">090&deg;</span></div>
      <div class="sub" id="hud-vs">VS +0 fpm</div>
    </div>
    <div class="panel tr">
      <div class="row"><span class="label">FUEL</span><div class="bar"><div id="hud-fuel" class="fill fuel"></div></div><span id="hud-fuel-n">100</span></div>
      <div class="row"><span class="label">THR</span><div class="bar"><div id="hud-thr" class="fill thr"></div></div><span id="hud-thr-n">0%</span></div>
      <div class="row"><span class="label">TIME</span><span id="hud-time" class="val">00:00</span></div>
      <div class="row"><span class="label">SCORE</span><span id="hud-score" class="val">0</span></div>
      <div class="row"><span class="label">WIND</span><span id="hud-wind" class="val">--</span></div>
    </div>
    <div class="panel tc">
      <div id="hud-mission" class="mission">AURORA RESCUE</div>
      <div id="hud-objective" class="objective">Drop supplies to 3 camps</div>
      <div id="hud-progress" class="progress">CAMPS 0 / 3</div>
    </div>
    <div id="hud-compass" class="compass"></div>
    <div id="hud-toast" class="toast"></div>
    <div class="panel bl">
      <span class="keys">W/S throttle &middot; &uarr;/&darr; pitch &middot; &larr;/&rarr; bank &middot; A/D rudder &middot; SPACE brake &middot; V view &middot; L searchlight &middot; P pause &middot; M mute &middot; R restart</span>
    </div>
    <div id="hud-stall" class="stall">STALL &mdash; NOSE DOWN, ADD POWER</div>
    <div id="hud-overlay" class="overlay"></div>`;

  const el = (id) => document.getElementById(id);
  let toastTimer = 0;

  function showToast(text, ms = 2600) {
    const t = el('hud-toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  function setOverlay(html) {
    el('hud-overlay').innerHTML = html;
    el('hud-overlay').style.display = html ? 'flex' : 'none';
  }

  function update(state, mission, progress, score, time, wind, stalled) {
    el('hud-alt').textContent = Math.round(state.y * FT);
    el('hud-spd').textContent = Math.round(state.speed * KT);
    el('hud-hdg').textContent = String(headingDegrees(state.heading)).padStart(3, '0') + '°';
    const vs = Math.round(state.verticalSpeed * FT * 60);
    el('hud-vs').textContent = `VS ${vs >= 0 ? '+' : ''}${vs} fpm${state.onGround ? ' · ON GROUND' : ''}`;
    el('hud-fuel').style.width = `${state.fuel}%`;
    el('hud-fuel-n').textContent = Math.round(state.fuel);
    el('hud-thr').style.width = `${state.throttle * 100}%`;
    el('hud-thr-n').textContent = `${Math.round(state.throttle * 100)}%`;
    el('hud-time').textContent = formatTime(time);
    el('hud-score').textContent = score;
    el('hud-wind').textContent = `${Math.round(Math.hypot(wind.x, wind.z) * KT)} kt ${wind.x > 0 ? 'W→E' : 'E→W'}`;
    el('hud-mission').textContent = mission.name.toUpperCase();
    el('hud-objective').textContent = mission.brief;
    el('hud-progress').textContent = progress;
    el('hud-stall').style.display = stalled ? 'block' : 'none';
    // Compass strip: show the 90-degree arc around the current heading.
    const hdg = headingDegrees(state.heading);
    let strip = '';
    for (let d = -45; d <= 45; d += 15) {
      const deg = (hdg + d + 360) % 360;
      const label = deg % 90 === 0 ? COMPASS_POINTS[Math.round(deg / 45) % 8] : String(deg).padStart(3, '0');
      strip += `<span class="${d === 0 ? 'now' : ''}">${label}</span>`;
    }
    el('hud-compass').innerHTML = strip;
  }

  return { update, showToast, setOverlay };
}

// --- Cockpit instrument panel: six glowing dials on one canvas texture. ---

export function createDialCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  return canvas;
}

function drawDial(ctx, cx, cy, r, label, value, min, max, unit, color, ticks) {
  ctx.save();
  ctx.translate(cx, cy);
  // Face.
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0a0f14';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#3a4a5a';
  ctx.stroke();
  // Ticks and numbers.
  ctx.fillStyle = '#cfe8ff';
  ctx.strokeStyle = '#cfe8ff';
  ctx.font = `bold ${Math.round(r * 0.24)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= ticks; i += 1) {
    const a = -Math.PI * 0.75 + (i / ticks) * Math.PI * 1.5;
    const x1 = Math.cos(a) * r * 0.82;
    const y1 = Math.sin(a) * r * 0.82;
    const x2 = Math.cos(a) * r * 0.95;
    const y2 = Math.sin(a) * r * 0.95;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Needle.
  const frac = Math.min(1, Math.max(0, (value - min) / (max - min)));
  const na = -Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(na) * r * 0.8, Math.sin(na) * r * 0.8);
  ctx.lineWidth = 6;
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  // Label and digital readout.
  ctx.fillStyle = '#ffb340';
  ctx.font = `bold ${Math.round(r * 0.26)}px monospace`;
  ctx.fillText(label, 0, r * 0.45);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(r * 0.34)}px monospace`;
  ctx.fillText(unit, 0, r * 0.72);
  ctx.restore();
}

/** Redraw all six dials from live flight state. */
export function drawDials(canvas, state, time, fuel) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // Panel background: dark metal with a warm glow strip.
  ctx.fillStyle = '#10161d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const grad = ctx.createLinearGradient(0, 0, 0, 40);
  grad.addColorStop(0, 'rgba(255,179,64,0.35)');
  grad.addColorStop(1, 'rgba(255,179,64,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, 40);
  const r = 62;
  const y = 150;
  const xs = [95, 260, 425, 590, 755, 920];
  drawDial(ctx, xs[0], y, r, 'AIRSPEED', state.speed * KT, 0, 160, `${Math.round(state.speed * KT)} kt`, '#2aff9e', 8);
  drawDial(ctx, xs[1], y, r, 'ALTITUDE', state.y * FT, 0, 3000, `${Math.round(state.y * FT)} ft`, '#ffb340', 6);
  drawDial(ctx, xs[2], y, r, 'HEADING', headingDegrees(state.heading), 0, 360, `${String(headingDegrees(state.heading)).padStart(3, '0')}°`, '#5ac8ff', 12);
  drawDial(ctx, xs[3], y, r, 'VERT SPEED', state.verticalSpeed * FT * 60, -2000, 2000, `${Math.round(state.verticalSpeed * FT * 60)}`, '#ff7a5a', 8);
  drawDial(ctx, xs[4], y, r, 'FUEL', fuel, 0, 100, `${Math.round(fuel)}%`, fuel < 25 ? '#ff3a3a' : '#2aff9e', 5);
  drawDial(ctx, xs[5], y, r, 'THROTTLE', state.throttle * 100, 0, 100, `${Math.round(state.throttle * 100)}%`, '#ffb340', 5);
  // Title strip.
  ctx.fillStyle = '#ffb340';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('AURORA NIGHT RESCUE  ·  STOL BUSH PLANE', canvas.width / 2, 292);
}
