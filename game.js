// Canvas game engine for Balloon Pop

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function rand(min, max) { return Math.random() * (max - min) + min; }
function lerp(a, b, t) { return a + (b - a) * t; }

export function createBalloonGame(canvas, callbacks) {
  const ctx = canvas.getContext('2d');
  const options = {
    durationSec: 20,
    targetScore: 10,
    maxBalloons: 18,
  };
  const onScore = typeof callbacks?.onScore === 'function' ? callbacks.onScore : () => {};
  const onTime = typeof callbacks?.onTime === 'function' ? callbacks.onTime : () => {};
  const onComplete = typeof callbacks?.onComplete === 'function' ? callbacks.onComplete : () => {};

  let rafId = 0;
  let running = false;
  let started = false;
  let score = 0;
  let elapsed = 0; // seconds
  let lastTs = 0;
  let dpr = 1;

  const balloons = [];
  const particles = [];
  let spawnAccumulator = 0;

  function resize() {
    dpr = clamp(window.devicePixelRatio || 1, 1, 3);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  }

  function addBalloon() {
    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const radius = rand(18, 34);
    const x = rand(radius, width - radius);
    const y = height + radius + rand(0, 60);
    const vy = -rand(45, 80); // px/s
    const vx = rand(-10, 10);
    const hue = Math.floor(rand(0, 360));
    const saturation = Math.floor(rand(60, 85));
    const lightness = Math.floor(rand(52, 66));

    balloons.push({ x, y, vx, vy, radius, hue, saturation, lightness, wobble: rand(0, Math.PI * 2), wobbleSpeed: rand(0.8, 1.6) });
  }

  function addPopParticles(x, y, hue) {
    const n = 18;
    for (let i = 0; i < n; i++) {
      const angle = (i / n) * Math.PI * 2 + rand(-0.2, 0.2);
      const speed = rand(60, 160);
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      particles.push({ x, y, vx, vy, life: 0.0, maxLife: rand(0.6, 1.1), hue, size: rand(2, 4) });
    }
  }

  function update(dt) {
    if (!running) return;

    elapsed += dt;
    const remaining = clamp(options.durationSec - elapsed, 0, options.durationSec);
    onTime(Math.ceil(remaining));

    // Spawn balloons based on time; slightly faster over time
    spawnAccumulator += dt;
    const spawnInterval = lerp(0.7, 0.35, clamp(elapsed / options.durationSec, 0, 1));
    if (spawnAccumulator > spawnInterval && balloons.length < options.maxBalloons) {
      addBalloon();
      spawnAccumulator = 0;
    }

    // Update balloons
    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    for (let i = balloons.length - 1; i >= 0; i--) {
      const b = balloons[i];
      b.wobble += b.wobbleSpeed * dt;
      b.x += (b.vx + Math.cos(b.wobble) * 15) * dt;
      b.y += b.vy * dt;
      // Keep on screen horizontally
      if (b.x < b.radius) { b.x = b.radius; b.vx *= -0.7; }
      if (b.x > width - b.radius) { b.x = width - b.radius; b.vx *= -0.7; }
      if (b.y < -b.radius - 10) {
        balloons.splice(i, 1);
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      p.vy += 200 * dt; // gravity
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.maxLife) particles.splice(i, 1);
    }

    if (remaining <= 0) {
      end(false);
    }
  }

  function draw() {
    const rect = canvas.getBoundingClientRect();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Ambient glows
    const grd = ctx.createRadialGradient(rect.width * 0.7, rect.height * 0.1, 10, rect.width * 0.7, rect.height * 0.1, Math.max(rect.width, rect.height) * 0.6);
    grd.addColorStop(0, 'rgba(255,255,255,0.05)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Balloons
    for (const b of balloons) {
      const gradient = ctx.createLinearGradient(b.x, b.y - b.radius, b.x, b.y + b.radius);
      gradient.addColorStop(0, `hsl(${b.hue} ${b.saturation}% ${clamp(b.lightness + 8, 0, 100)}%)`);
      gradient.addColorStop(1, `hsl(${b.hue} ${b.saturation}% ${clamp(b.lightness - 8, 0, 100)}%)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.radius * 0.9, b.radius * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shine
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(b.x - b.radius * 0.3, b.y - b.radius * 0.4, b.radius * 0.25, b.radius * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();
      // String
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + b.radius * 1.05);
      ctx.quadraticCurveTo(b.x + 6, b.y + b.radius * 1.5, b.x - 2, b.y + b.radius * 2.2);
      ctx.stroke();
    }

    // Particles
    for (const p of particles) {
      const alpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = `hsla(${p.hue} 90% 60% / ${alpha.toFixed(3)})`;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
  }

  function frame(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    const dt = clamp((ts - lastTs) / 1000, 0, 0.05);
    lastTs = ts;

    update(dt);
    draw();

    rafId = requestAnimationFrame(frame);
  }

  function hitTest(x, y) {
    for (let i = balloons.length - 1; i >= 0; i--) {
      const b = balloons[i];
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= (b.radius * 0.95) * (b.radius * 0.95)) {
        balloons.splice(i, 1);
        addPopParticles(b.x, b.y, b.hue);
        score += 1;
        onScore(score);
        if (score >= options.targetScore) {
          end(true);
        }
        return true;
      }
    }
    return false;
  }

  function pointerPos(evt) {
    const rect = canvas.getBoundingClientRect();
    if (evt.touches && evt.touches[0]) {
      const t = evt.touches[0];
      return { x: clamp(t.clientX - rect.left, 0, rect.width), y: clamp(t.clientY - rect.top, 0, rect.height) };
    }
    return { x: clamp(evt.clientX - rect.left, 0, rect.width), y: clamp(evt.clientY - rect.top, 0, rect.height) };
  }

  function onPointerDown(evt) {
    evt.preventDefault();
    const { x, y } = pointerPos(evt);
    hitTest(x, y);
  }

  function attachEvents() {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('touchstart', onPointerDown, { passive: false });
    window.addEventListener('resize', handleResize);
  }
  function detachEvents() {
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('touchstart', onPointerDown);
    window.removeEventListener('resize', handleResize);
  }

  function handleResize() {
    resize();
  }

  function start() {
    if (running) return;
    if (!started) {
      reset();
      started = true;
    }
    running = true;
    lastTs = 0;
    attachEvents();
    resize();
    rafId = requestAnimationFrame(frame);
  }

  function pause() {
    if (!running) return;
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    detachEvents();
  }

  function resume() {
    if (running) return;
    running = true;
    attachEvents();
    resize();
    lastTs = 0;
    rafId = requestAnimationFrame(frame);
  }

  function end(won) {
    pause();
    onComplete({ won, score });
  }

  function reset() {
    pause();
    score = 0;
    elapsed = 0;
    balloons.length = 0;
    particles.length = 0;
    spawnAccumulator = 0;
    onScore(0);
    onTime(options.durationSec);
  }

  // Public API
  return {
    start,
    pause,
    resume,
    reset,
    isRunning: () => running,
    getScore: () => score,
  };
}
