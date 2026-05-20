/* ============================================================
   VIAJES DE LIMA — Scroll-driven FRAME sequences
   ────────────────────────────────────────────────────────────
   Primary:  JPEG frames from assets/frames/{act}/manifest.json
   Fallback: video scrubbing (currentTime) if manifest missing
   Hooks:    STORY_ENGINE_CONFIG, progressToFrameIndex(),
             StoryFrameDriver.preloadedImages, data-story-canvas
   ============================================================ */

'use strict';

/* ── CONFIG ─────────────────────────────────────────────────── */
var STORY_ENGINE_CONFIG = {
  actCount: 3,
  viewportUnits: 5,
  mediaPreference: 'frames',
  preloadAhead: 3,
  acts: [
    {
      slug: 'act-1',
      label: 'Llegada al crucero',
      videoSrc: 'assets/video/act-1.mp4',
      framesManifest: 'assets/frames/act-1/manifest.json',
      copyReveal: { eyebrow: 0.06, title: 0.14, subline: 0.28, cta: 0.52, coords: 0.58 }
    },
    {
      slug: 'act-2',
      label: 'Vida a bordo',
      videoSrc: 'assets/video/act-2.mp4',
      framesManifest: 'assets/frames/act-2/manifest.json',
      copyReveal: { eyebrow: 0.06, title: 0.14, subline: 0.28, list: 0.38 }
    },
    {
      slug: 'act-3',
      label: 'Destino',
      videoSrc: 'assets/video/act-3.mp4',
      framesManifest: 'assets/frames/act-3/manifest.json',
      copyReveal: { eyebrow: 0.06, title: 0.14, subline: 0.28, list: 0.38, cta: 0.48 }
    }
  ]
};


/** progress 0–1 → índice de frame (0 … frameCount-1) */
function progressToFrameIndex(progress, frameCount) {
  if (!frameCount || frameCount < 1) return 0;
  var p = Math.max(0, Math.min(1, progress));
  return Math.min(frameCount - 1, Math.round(p * (frameCount - 1)));
}


/**
 * FRAME DRIVER — secuencia JPEG precargada, dibujada en canvas/img.
 */
function StoryFrameDriver(mediaWrap, config) {
  this.mediaWrap = mediaWrap;
  this.config = config;
  this.mode = 'frames';
  this.frameUrls = [];
  this.images = [];
  this.ready = false;
  this._lastIndex = -1;
  this.canvas = mediaWrap.querySelector('[data-story-canvas]');
  this.frameImg = mediaWrap.querySelector('[data-story-frame]');
  this.videoEl = mediaWrap.querySelector('[data-story-video]');
  this.ctx = this.canvas ? this.canvas.getContext('2d', { alpha: false }) : null;
}

StoryFrameDriver.prototype.init = function() {
  var self = this;
  if (!this.config.framesManifest) return Promise.resolve(false);

  return fetch(this.config.framesManifest)
    .then(function(res) {
      if (!res.ok) throw new Error('manifest not found');
      return res.json();
    })
    .then(function(manifest) {
      self.frameUrls = manifest.frames || [];
      if (!self.frameUrls.length) throw new Error('empty frames');
      return self._preloadAll();
    })
    .then(function(ok) {
      self.ready = ok;
      if (ok) self._activateFrameMode();
      return ok;
    })
    .catch(function() {
      self.ready = false;
      return false;
    });
};

StoryFrameDriver.prototype._activateFrameMode = function() {
  if (this.videoEl) {
    this.videoEl.pause();
    this.videoEl.removeAttribute('src');
    this.videoEl.load();
    this.videoEl.hidden = true;
    this.videoEl.setAttribute('aria-hidden', 'true');
  }
  if (this.canvas) {
    this.canvas.hidden = false;
    this.canvas.removeAttribute('aria-hidden');
  }
  if (this.frameImg) {
    this.frameImg.hidden = true;
  }
  this.mediaWrap.classList.add('act-media--frames');
  this.mediaWrap.classList.remove('act-media--video');
  this.mediaWrap.setAttribute('data-media-mode', 'frames');
  this._drawFrame(0);
};

StoryFrameDriver.prototype._preloadAll = function() {
  var self = this;
  var urls = this.frameUrls;

  return new Promise(function(resolve) {
    var loaded = 0;
    var failed = 0;
    var total = urls.length;

    if (!total) {
      resolve(false);
      return;
    }

    urls.forEach(function(url, i) {
      var img = new Image();
      img.decoding = 'async';
      img.onload = function() {
        self.images[i] = img;
        loaded++;
        if (loaded + failed >= total) resolve(loaded > 0);
      };
      img.onerror = function() {
        failed++;
        if (loaded + failed >= total) resolve(loaded > 0);
      };
      img.src = url;
    });
  });
};

StoryFrameDriver.prototype._drawFrame = function(index) {
  var img = this.images[index];
  if (!img || !img.complete) return;

  if (this.ctx && this.canvas) {
    if (this.canvas.width !== img.naturalWidth) {
      this.canvas.width = img.naturalWidth;
      this.canvas.height = img.naturalHeight;
    }
    this.ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
  } else if (this.frameImg) {
    this.frameImg.hidden = false;
    if (this.frameImg.src !== img.src) {
      this.frameImg.src = img.src;
    }
  }

  this.mediaWrap.setAttribute('data-frame-index', String(index));
  this.mediaWrap.setAttribute('data-frame-progress',
    String((index / Math.max(1, this.frameUrls.length - 1)).toFixed(3)));
};

StoryFrameDriver.prototype.scrubToProgress = function(progress) {
  if (!this.ready || !this.frameUrls.length) return;

  var index = progressToFrameIndex(progress, this.frameUrls.length);
  if (index === this._lastIndex) return;

  this._lastIndex = index;
  this._drawFrame(index);

  var ahead = STORY_ENGINE_CONFIG.preloadAhead || 2;
  for (var i = 1; i <= ahead; i++) {
    var next = index + i;
    if (next < this.images.length && this.images[next] && !this.images[next].complete) {
      var pre = new Image();
      pre.src = this.frameUrls[next];
    }
  }
};

StoryFrameDriver.prototype.getFrameCount = function() {
  return this.frameUrls.length;
};


/**
 * VIDEO DRIVER — fallback scrub (mismo API que frames).
 */
function StoryVideoDriver(videoEl, config) {
  this.video = videoEl;
  this.config = config;
  this.mode = 'video';
  this.duration = 0;
  this.ready = false;
  this._lastTarget = -1;
}

StoryVideoDriver.prototype.init = function() {
  var self = this;
  var video = this.video;
  if (!video) return Promise.resolve(false);

  video.muted = true;
  video.playsInline = true;
  video.loop = false;
  video.autoplay = false;
  video.pause();

  if (!video.getAttribute('src') && video.querySelector('source')) {
    video.src = video.querySelector('source').getAttribute('src');
  }

  return new Promise(function(resolve) {
    function onMeta() {
      self.duration = video.duration && isFinite(video.duration) ? video.duration : 0;
      self.ready = self.duration > 0;
      video.removeEventListener('loadedmetadata', onMeta);
      resolve(self.ready);
    }
    if (video.readyState >= 1) onMeta();
    else {
      video.addEventListener('loadedmetadata', onMeta);
      video.load();
    }
  });
};

StoryVideoDriver.prototype.scrubToProgress = function(progress) {
  if (!this.ready || !this.video) return;
  var p = Math.max(0, Math.min(1, progress));
  var target = p * Math.max(0, this.duration - 0.04);
  if (Math.abs(this._lastTarget - target) < 0.035) return;
  this._lastTarget = target;
  this.video.pause();
  if (this.video.readyState >= 2) {
    this.video.currentTime = target;
  }
};


/**
 * STORY ACT — panel + driver (frames | video)
 */
function StoryAct(panel, config, index) {
  this.panel = panel;
  this.config = config;
  this.index = index;
  this.mediaWrap = panel.querySelector('[data-story-media]');
  this.videoEl = panel.querySelector('[data-story-video]');
  this.frameDriver = new StoryFrameDriver(this.mediaWrap || panel, config);
  this.videoDriver = new StoryVideoDriver(this.videoEl, config);
  this.driver = null;
  this.driverMode = null;
  this.copyEls = panel.querySelectorAll('[data-copy-reveal]');
}

StoryAct.prototype.init = function() {
  var self = this;
  var preferFrames = STORY_ENGINE_CONFIG.mediaPreference !== 'video';

  if (preferFrames) {
    return this.frameDriver.init().then(function(framesOk) {
      if (framesOk) {
        self.driver = self.frameDriver;
        self.driverMode = 'frames';
        return true;
      }
      return self._initVideoFallback();
    });
  }
  return self._initVideoFallback();
};

StoryAct.prototype._initVideoFallback = function() {
  var self = this;
  return this.videoDriver.init().then(function(videoOk) {
    if (videoOk) {
      self.driver = self.videoDriver;
      self.driverMode = 'video';
      if (self.mediaWrap) {
        self.mediaWrap.classList.add('act-media--video');
        self.mediaWrap.setAttribute('data-media-mode', 'video');
      }
      if (self.frameDriver.canvas) self.frameDriver.canvas.hidden = true;
    }
    return videoOk;
  });
};

StoryAct.prototype.applyProgress = function(frameProgress, panelOpacity) {
  this.panel.style.setProperty('--act-progress', String(frameProgress));
  this.panel.style.opacity = String(panelOpacity);
  this.panel.style.visibility = panelOpacity > 0.02 ? 'visible' : 'hidden';
  this.panel.style.pointerEvents = panelOpacity > 0.4 ? 'auto' : 'none';
  this.panel.classList.toggle('is-active', panelOpacity > 0.5);
  this.panel.setAttribute('aria-hidden', panelOpacity > 0.5 ? 'false' : 'true');

  if (panelOpacity > 0.02 && this.driver) {
    this.driver.scrubToProgress(frameProgress);
  }

  this._updateCopyReveal(frameProgress);
};

StoryAct.prototype._updateCopyReveal = function(progress) {
  var keys = this.config.copyReveal || {};
  this.copyEls.forEach(function(el) {
    var key = el.getAttribute('data-copy-reveal');
    var threshold = keys[key];
    if (threshold === undefined) threshold = parseFloat(el.getAttribute('data-reveal-at')) || 0;
    var t = Math.max(0, Math.min(1, (progress - threshold) / 0.14));
    el.style.opacity = String(t);
    el.style.transform = 'translateY(' + ((1 - t) * 18) + 'px)';
  });
};


/**
 * SCROLL CONTROLLER — pinned + actFloat → frame index per act
 */
function StoryScrollController(sequence, acts, dots, progressBar) {
  this.sequence = sequence;
  this.acts = acts;
  this.dots = dots;
  this.progressBar = progressBar;
  this.actCount = acts.length;
  this.ticking = false;
}

StoryScrollController.prototype.scrollRange = function() {
  return Math.max(1, this.sequence.offsetHeight - window.innerHeight);
};

StoryScrollController.prototype.getScrollMetrics = function() {
  var rect = this.sequence.getBoundingClientRect();
  var scrolled = -rect.top;
  var range = this.scrollRange();
  var progress = Math.max(0, Math.min(1, scrolled / range));
  var actFloat = progress * this.actCount;
  return {
    progress: progress,
    actFloat: actFloat,
    inStory: progress < 0.998 && rect.bottom > 0
  };
};

StoryScrollController.prototype.tick = function() {
  var metrics = this.getScrollMetrics();
  var actFloat = metrics.actFloat;
  var actIndex = Math.min(this.actCount - 1, Math.max(0, Math.floor(actFloat)));
  var localProgress = actFloat - actIndex;

  document.body.classList.toggle('is-story-active', metrics.inStory);
  this.sequence.classList.toggle('is-pinned-active', metrics.inStory);
  this.sequence.setAttribute('data-story-progress', metrics.progress.toFixed(4));
  this.sequence.setAttribute('data-story-act-float', actFloat.toFixed(4));

  if (this.progressBar) {
    this.progressBar.style.width = (metrics.progress * 100) + '%';
  }

  this.dots.forEach(function(dot, i) {
    var on = i === actIndex && metrics.inStory;
    dot.classList.toggle('is-active', on);
    dot.setAttribute('aria-current', on ? 'true' : 'false');
  });

  var self = this;
  this.acts.forEach(function(act, i) {
    if (!metrics.inStory) {
      act.applyProgress(0, 0);
      return;
    }

    var panelOpacity = 0;
    var frameProgress = 0;

    if (i === actIndex) {
      panelOpacity = 1;
      frameProgress = localProgress;
      if (actIndex < self.actCount - 1 && localProgress > 0.92) {
        panelOpacity = (1 - localProgress) / 0.08;
      }
    } else if (i === actIndex + 1 && localProgress > 0.92) {
      panelOpacity = (localProgress - 0.92) / 0.08;
      frameProgress = Math.max(0, Math.min(1, actFloat - i));
    } else if (i === actIndex - 1 && localProgress < 0.08) {
      panelOpacity = (0.08 - localProgress) / 0.08;
      frameProgress = 1;
    }

    act.applyProgress(
      Math.max(0, Math.min(1, frameProgress)),
      Math.max(0, Math.min(1, panelOpacity))
    );
  });
};

StoryScrollController.prototype.onScroll = function() {
  var self = this;
  if (!this.ticking) {
    requestAnimationFrame(function() {
      self.tick();
      self.ticking = false;
    });
    this.ticking = true;
  }
};

StoryScrollController.prototype.jumpToAct = function(index) {
  var top = this.sequence.getBoundingClientRect().top + window.scrollY;
  var range = this.scrollRange();
  var segment = range / this.actCount;
  window.scrollTo({ top: top + index * segment + 2, behavior: 'smooth' });
};


/** Móvil: scroll dentro de cada acto → frames locales */
function initStoryMobileFrames(acts, dots) {
  var currentAct = 0;
  var ticking = false;

  function panelScrollProgress(panel) {
    var rect = panel.getBoundingClientRect();
    var h = rect.height || window.innerHeight;
    var center = rect.top + h * 0.5;
    var vh = window.innerHeight;
    var raw = 1 - (center - vh * 0.5) / (vh * 0.5 + h * 0.5);
    return Math.max(0, Math.min(1, raw));
  }

  function tick() {
    acts.forEach(function(act, i) {
      var rect = act.panel.getBoundingClientRect();
      var visible = rect.top < window.innerHeight * 0.85 && rect.bottom > window.innerHeight * 0.15;
      if (!visible) return;

      var progress = panelScrollProgress(act.panel);
      act.applyProgress(progress, 1);
      act.panel.classList.add('is-active');
      act.panel.setAttribute('aria-hidden', 'false');

      if (i !== currentAct) {
        currentAct = i;
        dots.forEach(function(dot, di) {
          dot.classList.toggle('is-active', di === i);
          dot.setAttribute('aria-current', di === i ? 'true' : 'false');
        });
      }
    });
    ticking = false;
  }

  acts[0].applyProgress(0, 1);
  window.addEventListener('scroll', function() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(tick);
    }
  }, { passive: true });
  tick();

  return function() {};
}


function initStoryScrollytelling() {
  var sequence = document.querySelector('.storytelling-sequence');
  var panels = document.querySelectorAll('.storytelling-sequence .act-panel');
  var dots = document.querySelectorAll('.story-progress__dot');
  var progressFill = document.querySelector('.story-scrub-progress__fill');

  if (!sequence || !panels.length) return;

  var mqMobile = window.matchMedia('(max-width: 768px)');
  var mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var acts = [];
  var controller = null;
  var mobileCleanup = null;
  var scrollHandler = null;

  panels.forEach(function(panel, i) {
    acts.push(new StoryAct(panel, STORY_ENGINE_CONFIG.acts[i], i));
  });

  Promise.all(acts.map(function(a) { return a.init(); })).then(function(results) {
    var anyReady = results.some(Boolean);
    if (!anyReady) return;

    sequence.classList.add('story-engine-ready');
    acts.forEach(function(act) {
      if (act.driverMode === 'frames') {
        sequence.classList.add('story-engine--frames');
      }
    });

    function teardown() {
      if (scrollHandler) {
        window.removeEventListener('scroll', scrollHandler);
        window.removeEventListener('resize', scrollHandler);
        scrollHandler = null;
      }
      if (mobileCleanup) mobileCleanup();
    }

    function setupDesktop() {
      teardown();
      controller = new StoryScrollController(sequence, acts, dots, progressFill);
      scrollHandler = function() { controller.onScroll(); };
      controller.tick();
      window.addEventListener('scroll', scrollHandler, { passive: true });
      window.addEventListener('resize', scrollHandler, { passive: true });
    }

    function setupMobile() {
      teardown();
      mobileCleanup = initStoryMobileFrames(acts, dots);
    }

    function setupReduced() {
      teardown();
      acts[0].applyProgress(0, 1);
      for (var i = 1; i < acts.length; i++) acts[i].applyProgress(0, 0);
    }

    function applyMode() {
      if (mqReduced.matches) setupReduced();
      else if (mqMobile.matches) setupMobile();
      else setupDesktop();
    }

    applyMode();
    mqMobile.addEventListener('change', applyMode);
    mqReduced.addEventListener('change', applyMode);

    dots.forEach(function(dot) {
      dot.addEventListener('click', function() {
        var idx = parseInt(dot.getAttribute('data-target-act'), 10);
        if (mqMobile.matches) {
          var t = panels[idx];
          if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (controller) {
          controller.jumpToAct(idx);
        }
      });
    });
  });
}

window.initStoryScrollytelling = initStoryScrollytelling;
window.STORY_ENGINE_CONFIG = STORY_ENGINE_CONFIG;
window.progressToFrameIndex = progressToFrameIndex;
