// Playable Ad bootstrap - Balloon Pop
import { whenReady, onViewableChange, open as mraidOpen, getOrientation } from './mraid-bridge.js';
import { createBalloonGame } from './game.js';

const elements = {
  root: document.getElementById('ad-root'),
  canvas: document.getElementById('game-canvas'),
  hud: document.getElementById('hud'),
  score: document.getElementById('score'),
  timer: document.getElementById('timer'),
  preloader: document.getElementById('preloader'),
  progressBar: document.getElementById('progress-bar'),
  startScreen: document.getElementById('start-screen'),
  btnStart: document.getElementById('btn-start'),
  endCard: document.getElementById('end-card'),
  endMessage: document.getElementById('end-message'),
  finalScore: document.getElementById('final-score'),
  ctaInstall: document.getElementById('cta-install'),
  btnReplay: document.getElementById('btn-replay'),
  rotate: document.getElementById('rotate'),
};

const config = Object.assign({
  storeUrl: 'https://example.com',
  durationSec: 20,
  targetScore: 10,
}, window.PLAYABLE_CONFIG || {});

function show(el) { el?.removeAttribute('aria-hidden'); }
function hide(el) { el?.setAttribute('aria-hidden', 'true'); }

function updateOrientationOverlay() {
  const isPortrait = getOrientation() === 'portrait';
  if (!isPortrait) {
    show(elements.rotate);
  } else {
    hide(elements.rotate);
  }
  return isPortrait;
}

function runPreloader() {
  return new Promise((resolve) => {
    const bar = elements.progressBar;
    const start = performance.now();
    const DURATION_MS = 650;
    function step(now) {
      const t = Math.min(1, (now - start) / DURATION_MS);
      const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; // easeInOut
      bar.style.width = `${Math.round(eased * 100)}%`;
      if (t < 1) requestAnimationFrame(step); else resolve();
    }
    requestAnimationFrame(step);
  });
}

let game = null;
let disposeViewability = null;

function wireCta() {
  elements.ctaInstall?.addEventListener('click', () => {
    mraidOpen(config.storeUrl);
  });
}

function startGame() {
  hide(elements.startScreen);
  show(elements.hud);

  if (!game) {
    game = createBalloonGame(elements.canvas, {
      onScore: (value) => { elements.score.textContent = String(value); },
      onTime: (seconds) => { elements.timer.textContent = String(seconds).padStart(2, '0'); },
      onComplete: ({ won, score }) => {
        elements.finalScore.textContent = String(score);
        elements.endMessage.textContent = won ? 'You did it! 🎉' : 'Time\'s up!';
        show(elements.endCard);
        hide(elements.hud);
      },
    });
  } else {
    game.reset();
  }
  game.start();
}

function pauseResumeByViewability(isVisible) {
  const portrait = updateOrientationOverlay();
  const canRun = !!isVisible && portrait && !document.hidden;
  if (!game) return;
  if (canRun && !game.isRunning()) {
    game.resume();
  } else if (!canRun && game.isRunning()) {
    game.pause();
  }
}

whenReady(async () => {
  show(elements.preloader);
  hide(elements.startScreen);
  hide(elements.endCard);
  hide(elements.hud);
  updateOrientationOverlay();

  await runPreloader();
  hide(elements.preloader);
  show(elements.startScreen);

  elements.btnStart?.addEventListener('click', () => {
    if (!updateOrientationOverlay()) return;
    startGame();
  });
  elements.btnReplay?.addEventListener('click', () => {
    hide(elements.endCard);
    show(elements.startScreen);
  });
  wireCta();

  disposeViewability = onViewableChange(pauseResumeByViewability);
  window.addEventListener('resize', () => pauseResumeByViewability(!document.hidden));
});

// Cleanup on unload
window.addEventListener('unload', () => { try { disposeViewability?.(); } catch (_) {} });
