// Minimal MRAID bridge with safe fallbacks

const mraidObj = typeof window !== 'undefined' ? window.mraid : undefined;

function isMraidReady() {
  try {
    if (!mraidObj) return false;
    const state = mraidObj.getState && mraidObj.getState();
    return state === 'default' || state === 'expanded' || state === 'resized';
  } catch (_) {
    return false;
  }
}

export function whenReady(callback) {
  if (typeof callback !== 'function') return;
  if (mraidObj) {
    if (isMraidReady()) {
      callback();
    } else if (mraidObj.addEventListener) {
      const handler = () => {
        try { mraidObj.removeEventListener('ready', handler); } catch (_) {}
        callback();
      };
      mraidObj.addEventListener('ready', handler);
    } else {
      // As a last resort, try shortly later
      setTimeout(callback, 0);
    }
  } else {
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      setTimeout(callback, 0);
    } else {
      window.addEventListener('DOMContentLoaded', () => callback(), { once: true });
    }
  }
}

export function onViewableChange(listener) {
  if (typeof listener !== 'function') return () => {};
  // Initial fire with current state
  const initialVisible = (() => {
    if (mraidObj && mraidObj.isViewable) {
      try { return !!mraidObj.isViewable(); } catch (_) { return !document.hidden; }
    }
    return !document.hidden;
  })();
  try { listener(initialVisible); } catch (_) {}

  const disposers = [];

  // MRAID viewability
  if (mraidObj && mraidObj.addEventListener) {
    const mraidHandler = (isViewable) => {
      try { listener(!!isViewable); } catch (_) {}
    };
    try { mraidObj.addEventListener('viewableChange', mraidHandler); disposers.push(() => mraidObj.removeEventListener('viewableChange', mraidHandler)); } catch (_) {}
  }

  // Page visibility as fallback
  const visHandler = () => {
    try { listener(!document.hidden); } catch (_) {}
  };
  document.addEventListener('visibilitychange', visHandler);
  disposers.push(() => document.removeEventListener('visibilitychange', visHandler));

  return () => {
    for (const dispose of disposers) {
      try { dispose(); } catch (_) {}
    }
  };
}

export function open(url) {
  const safeUrl = typeof url === 'string' ? url : 'https://example.com';
  try {
    if (mraidObj && typeof mraidObj.open === 'function') {
      mraidObj.open(safeUrl);
      return;
    }
  } catch (_) { /* fall through */ }
  window.open(safeUrl, '_blank');
}

export function getPlacementType() {
  try { return mraidObj && mraidObj.getPlacementType ? mraidObj.getPlacementType() : 'inline'; } catch (_) { return 'inline'; }
}

export function getOrientation() {
  const { innerWidth: w, innerHeight: h } = window;
  return w > h ? 'landscape' : 'portrait';
}
