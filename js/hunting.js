// Hunting mini-game: tap/click to shoot. Works with mouse and touch.
// Calls onDone({ meat, bulletsUsed }) when time runs out or player leaves.

import { ANIMALS, HUNT_CARRY_LIMIT, HUNT_DURATION_MS } from './data.js';

export function startHunt({ canvas, zone, bullets, onUpdate, onDone }) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const animals = [];
  const shots = [];        // muzzle flashes / hit markers
  let meat = 0;
  let bulletsLeft = bullets;
  let bulletsUsed = 0;
  let over = false;
  const endTime = performance.now() + HUNT_DURATION_MS;

  const eligible = ANIMALS.filter((a) => !a.zones || a.zones.includes(zone));

  function spawn() {
    if (over || animals.length >= 4) return;
    // Small animals are common, big ones rare.
    const weights = eligible.map((a) => 400 / a.meat + 1);
    const total = weights.reduce((s, w) => s + w, 0);
    let roll = Math.random() * total;
    let a = eligible[0];
    for (let i = 0; i < eligible.length; i++) { roll -= weights[i]; if (roll <= 0) { a = eligible[i]; break; } }
    const fromLeft = Math.random() < 0.5;
    animals.push({
      ...a,
      x: fromLeft ? -a.size : W + a.size,
      y: H * 0.45 + Math.random() * H * 0.45,
      vx: (fromLeft ? 1 : -1) * (a.speed * (0.7 + Math.random() * 0.6)) / 60,
      dead: false, deadAt: 0,
    });
  }

  function shoot(x, y) {
    if (over || bulletsLeft <= 0) return;
    bulletsLeft -= 1;
    bulletsUsed += 1;
    shots.push({ x, y, at: performance.now() });
    for (const a of animals) {
      if (a.dead) continue;
      const r = a.size * 1.1 + 8; // generous hitbox for touch
      if ((x - a.x) ** 2 + (y - a.y) ** 2 <= r * r) {
        a.dead = true;
        a.deadAt = performance.now();
        meat += a.meat;
        break;
      }
    }
  }

  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    const px = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const py = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    return { x: px * (W / rect.width), y: py * (H / rect.height) };
  }
  function onPointer(e) {
    e.preventDefault();
    const { x, y } = pointerPos(e);
    shoot(x, y);
  }
  canvas.addEventListener('mousedown', onPointer);
  canvas.addEventListener('touchstart', onPointer, { passive: false });

  const spawnTimer = setInterval(spawn, 900);
  spawn();

  function draw(now) {
    // VGA field: sky, distant treeline, grass.
    ctx.fillStyle = '#55aaff'; ctx.fillRect(0, 0, W, H * 0.3);
    ctx.fillStyle = '#005500'; ctx.fillRect(0, H * 0.3, W, H * 0.08);
    ctx.fillStyle = '#00aa00'; ctx.fillRect(0, H * 0.38, W, H);
    ctx.fillStyle = '#55ff55';
    for (let i = 0; i < 14; i++) {
      const gx = (i * 97) % W, gy = H * 0.45 + ((i * 53) % (H * 0.5));
      ctx.fillRect(gx, gy, 3, 6);
    }

    for (const a of animals) {
      if (a.dead && now - a.deadAt > 600) continue;
      drawAnimal(ctx, a);
    }
    // Shot markers fade fast.
    for (const s of shots) {
      const age = now - s.at;
      if (age > 250) continue;
      ctx.strokeStyle = '#ffff55';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x - 7, s.y); ctx.lineTo(s.x + 7, s.y);
      ctx.moveTo(s.x, s.y - 7); ctx.lineTo(s.x, s.y + 7);
      ctx.stroke();
    }
  }

  function drawAnimal(ctx, a) {
    const s = a.size;
    ctx.fillStyle = a.dead ? '#803030' : a.color;
    // Simple pixel-blob quadruped: body, head, legs.
    ctx.fillRect(a.x - s, a.y - s * 0.5, s * 2, s * 0.9);              // body
    const facing = a.vx >= 0 ? 1 : -1;
    ctx.fillRect(a.x + facing * s * 0.8, a.y - s * 0.9, s * 0.6, s * 0.6); // head
    ctx.fillRect(a.x - s * 0.8, a.y + s * 0.4, s * 0.25, s * 0.5);     // legs
    ctx.fillRect(a.x + s * 0.55, a.y + s * 0.4, s * 0.25, s * 0.5);
    if (a.id === 'buffalo' && !a.dead) {                                // hump
      ctx.fillRect(a.x - s * 0.4, a.y - s * 0.85, s * 0.9, s * 0.4);
    }
  }

  let raf;
  function loop(now) {
    if (over) return;
    for (const a of animals) if (!a.dead) a.x += a.vx * 16;
    for (let i = animals.length - 1; i >= 0; i--) {
      const a = animals[i];
      if ((a.dead && now - a.deadAt > 600) || a.x < -60 || a.x > W + 60) animals.splice(i, 1);
    }
    draw(now);
    const msLeft = Math.max(0, endTime - now);
    onUpdate({ meat, bulletsLeft, secondsLeft: Math.ceil(msLeft / 1000) });
    if (msLeft <= 0 || (bulletsLeft <= 0 && animals.every((a) => a.dead || true) && now - lastShotGrace() > 1200)) {
      return finish();
    }
    raf = requestAnimationFrame(loop);
  }
  function lastShotGrace() {
    return shots.length ? shots[shots.length - 1].at : 0;
  }

  function finish() {
    if (over) return;
    over = true;
    clearInterval(spawnTimer);
    cancelAnimationFrame(raf);
    canvas.removeEventListener('mousedown', onPointer);
    canvas.removeEventListener('touchstart', onPointer);
    onDone({ meat: Math.min(meat, HUNT_CARRY_LIMIT), meatShot: meat, bulletsUsed });
  }

  raf = requestAnimationFrame(loop);
  return { finish };
}
