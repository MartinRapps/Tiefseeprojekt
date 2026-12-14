/**
 * Expedition Tiefsee – Save the Oceans Quest (20.01.2027)
 * ScrollTrigger Motion-Graphics, 3D-Bathymetrie-Engine, Tabs, Nav & Lightbox
 */

document.addEventListener("DOMContentLoaded", () => {
  initHeroIntro();
  initMobileNav();
  initProgramTabs();
  initLightbox();
  initExpeditionScrolly();
});

/* =========================================================
   0. HERO INTRO VIDEO (EINMALIG + SANFTE VERLANGSAMUNG)
   ========================================================= */
function initHeroIntro() {
  const hero = document.getElementById("willkommen");
  const video = document.getElementById("hero-intro-video");
  const skipBtn = document.getElementById("hero-skip");
  if (!hero || !video) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let textRevealed = false;
  let videoSettled = false;
  let rafId = null;

  const revealText = () => {
    if (textRevealed) return;
    textRevealed = true;
    hero.classList.remove("is-intro-playing");
  };

  const settleToFinalFrame = () => {
    if (videoSettled) return;
    videoSettled = true;
    revealText();
    video.classList.add("is-finished");
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    window.setTimeout(() => {
      try {
        video.pause();
      } catch (_) {}
    }, 1200);
  };

  if (reducedMotion) {
    settleToFinalFrame();
    try {
      video.pause();
    } catch (_) {}
    return;
  }

  video.muted = true;
  video.loop = false;

  // Sanftes Abbremsen (playbackRate Ease-Out) ab t = 5.55s nach dem Durchbruch zur Polarstern
  const SLOWDOWN_START = 5.55;
  const TEXT_REVEAL_TIME = 5.85;
  const MIN_PLAYBACK_RATE = 0.26;
  const FADE_BEFORE_END = 0.50;

  const tick = () => {
    if (videoSettled) return;
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 8.04;
    const t = video.currentTime;

    if (t >= TEXT_REVEAL_TIME) {
      revealText();
    }

    if (t >= SLOWDOWN_START) {
      const span = Math.max(0.5, duration - SLOWDOWN_START);
      const progress = Math.min(1, Math.max(0, (t - SLOWDOWN_START) / span));
      // Smooth cubic ease-out: 1.0 -> 0.26 für natürliches Ausgleiten der Wellen
      const eased = 1 - Math.pow(1 - progress, 2.2);
      const targetRate = 1.0 - (1.0 - MIN_PLAYBACK_RATE) * eased;
      if (Math.abs(video.playbackRate - targetRate) > 0.015) {
        try {
          video.playbackRate = targetRate;
        } catch (_) {}
      }
    }

    if (duration - t <= FADE_BEFORE_END || video.ended) {
      settleToFinalFrame();
      return;
    }

    rafId = requestAnimationFrame(tick);
  };

  video.addEventListener("playing", () => {
    if (!rafId && !videoSettled) {
      rafId = requestAnimationFrame(tick);
    }
  });

  video.addEventListener("ended", settleToFinalFrame);
  video.addEventListener("error", settleToFinalFrame);

  if (skipBtn) {
    skipBtn.addEventListener("click", settleToFinalFrame);
  }

  // Wenn Nutzer frühzeitig scrollt, sofort alles einblenden
  const onEarlyScroll = () => {
    if (window.scrollY > 110) {
      settleToFinalFrame();
      window.removeEventListener("scroll", onEarlyScroll);
    }
  };
  window.addEventListener("scroll", onEarlyScroll, { passive: true });

  // Sicherheits-Fallback, falls langsames Netz oder Autoplay-Sperre greift
  const startTimeout = window.setTimeout(() => {
    if (video.paused || video.currentTime < 0.05) {
      settleToFinalFrame();
    }
  }, 2800);

  const playPromise = video.play();
  if (playPromise && typeof playPromise.then === "function") {
    playPromise
      .then(() => {
        window.clearTimeout(startTimeout);
      })
      .catch(() => {
        window.clearTimeout(startTimeout);
        settleToFinalFrame();
      });
  }
}

/* =========================================================
   1. MOBILE NAVIGATION DRAWER
   ========================================================= */
function initMobileNav() {
  const toggleBtn = document.querySelector(".menu-toggle");
  const drawer = document.getElementById("mobile-menu");
  if (!toggleBtn || !drawer) return;

  const setOpen = (isOpen) => {
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
    drawer.hidden = !isOpen;
  };

  toggleBtn.addEventListener("click", () => {
    const currentlyOpen = toggleBtn.getAttribute("aria-expanded") === "true";
    setOpen(!currentlyOpen);
  });

  drawer.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
}

/* =========================================================
   2. PROGRAMM-TABS (GÄSTE-SLOTS VS. VORMITTAG)
   ========================================================= */
function initProgramTabs() {
  const tabs = Array.from(document.querySelectorAll(".tab-btn"));
  const panels = Array.from(document.querySelectorAll(".tab-panel"));
  if (!tabs.length || !panels.length) return;

  const activateTab = (targetTab) => {
    const targetPanelId = targetTab.getAttribute("aria-controls");
    tabs.forEach((tab) => {
      const selected = tab === targetTab;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-selected", String(selected));
    });
    panels.forEach((panel) => {
      const show = panel.id === targetPanelId;
      panel.classList.toggle("is-active", show);
      panel.hidden = !show;
    });
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateTab(tab));
    tab.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        const nextIndex = (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        tabs[nextIndex].focus();
        activateTab(tabs[nextIndex]);
      }
    });
  });
}

/* =========================================================
   3. GALERIE-LIGHTBOX
   ========================================================= */
function initLightbox() {
  const lightbox = document.getElementById("lightbox");
  const img = document.getElementById("lightbox-img");
  const caption = document.getElementById("lightbox-caption");
  const closeBtn = document.querySelector(".lightbox-close");
  const triggers = document.querySelectorAll(".gallery-thumb");
  if (!lightbox || !img || !caption || !closeBtn || !triggers.length) return;

  let lastTrigger = null;

  const openModal = (trigger) => {
    lastTrigger = trigger;
    const thumb = trigger.querySelector("img");
    img.src = trigger.getAttribute("data-full") || "";
    img.alt = thumb ? thumb.alt : "";
    caption.textContent = trigger.getAttribute("data-caption") || "";
    lightbox.hidden = false;
    closeBtn.focus();
  };

  const closeModal = () => {
    lightbox.hidden = true;
    img.src = "";
    if (lastTrigger) lastTrigger.focus();
  };

  triggers.forEach((trigger) => {
    trigger.addEventListener("click", () => openModal(trigger));
  });

  closeBtn.addEventListener("click", closeModal);
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !lightbox.hidden) closeModal();
  });
}

/* =========================================================
   4. SCROLLTRIGGER MOTION-GRAPHICS & 3D-BATHYMETRIE-ENGINE
   ========================================================= */
function initExpeditionScrolly() {
  const container = document.getElementById("expedition-scrolly");
  const canvas = document.getElementById("expedition-canvas");
  if (!container || !canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const steps = Array.from(container.querySelectorAll(".scrolly-step"));
  const dots = Array.from(document.querySelectorAll(".stage-dot"));
  const depthEl = document.getElementById("hud-depth");
  const phaseEl = document.getElementById("hud-phase");
  const coordsEl = document.getElementById("hud-coords");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isCompactViewport = () => window.innerWidth < 960;

  /* --- Math Helpers --- */
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };

  /* --- Deterministische Tiefsee-Topografie (GOKYO-inspiriert) --- */
  const buildTerrain = (cols, rows) => {
    const heights = new Float32Array((cols + 1) * (rows + 1));
    const idx = (i, j) => j * (cols + 1) + i;

    const evalHeight = (nx, nz) => {
      // Langwellige Rücken & abyssaler Graben
      const ridge1 = 1 - Math.abs(Math.sin(nx * 2.5 + nz * 1.45));
      const ridge2 = 1 - Math.abs(Math.cos(nx * 3.9 - nz * 2.65));
      const detail =
        Math.sin(nx * 8.4 + nz * 5.2) * 0.08 +
        Math.cos(nx * 11.7 - nz * 9.1) * 0.05;

      // Zentrales Canyon-Tal für räumliche Tiefe
      const canyonDist = Math.abs(nx * 0.85 + nz * 0.48);
      const canyon = -0.34 * Math.exp(-(canyonDist * canyonDist) / 0.09);

      // Sanftes Plateau vorne links (AOI 01: Eisfischnester)
      const dx1 = nx + 0.44;
      const dz1 = nz - 0.26;
      const plateau = 0.24 * Math.exp(-(dx1 * dx1 + dz1 * dz1) / 0.14);

      // Markantes Hydrothermal-Massiv hinten rechts (Ziel: Schwarze Raucher)
      const dx2 = nx - 0.28;
      const dz2 = nz + 0.22;
      const massif = 0.56 * Math.exp(-(dx2 * dx2 + dz2 * dz2) / 0.11);

      // Leichte Randabsenkung für schwebendes Kartengefühl
      const edgeFalloff = Math.max(0, 1 - (nx * nx * 0.35 + nz * nz * 0.35));
      const raw = (ridge1 * 0.38 + ridge2 * 0.24 + detail + plateau + massif + canyon) * (0.45 + 0.55 * edgeFalloff);
      return raw;
    };

    for (let j = 0; j <= rows; j += 1) {
      const nz = (j / rows) * 2 - 1;
      for (let i = 0; i <= cols; i += 1) {
        const nx = (i / cols) * 2 - 1;
        heights[idx(i, j)] = evalHeight(nx, nz);
      }
    }

    // Marching-Squares-Konturlinien pro Zelle vorberechnen (für echte Verdeckung im Painter-Pass)
    const levels = [];
    const numLevels = 12;
    for (let k = 0; k < numLevels; k += 1) {
      levels.push(-0.08 + k * 0.082);
    }

    const rowQuads = [];
    const interp = (x1, z1, h1, x2, z2, h2, iso) => {
      const dh = h2 - h1;
      const t = Math.abs(dh) < 1e-6 ? 0.5 : (iso - h1) / dh;
      return [x1 + (x2 - x1) * t, iso, z1 + (z2 - z1) * t];
    };

    for (let j = 0; j < rows; j += 1) {
      const z0 = (j / rows) * 2 - 1;
      const z1 = ((j + 1) / rows) * 2 - 1;
      const cells = [];

      for (let i = 0; i < cols; i += 1) {
        const x0 = (i / cols) * 2 - 1;
        const x1 = ((i + 1) / cols) * 2 - 1;

        const h00 = heights[idx(i, j)];
        const h10 = heights[idx(i + 1, j)];
        const h11 = heights[idx(i + 1, j + 1)];
        const h01 = heights[idx(i, j + 1)];
        const avg = (h00 + h10 + h11 + h01) * 0.25;
        const slopeX = h10 - h00;

        const segments = [];
        for (let l = 0; l < levels.length; l += 1) {
          const iso = levels[l];
          const mask =
            (h00 > iso ? 8 : 0) |
            (h10 > iso ? 4 : 0) |
            (h11 > iso ? 2 : 0) |
            (h01 > iso ? 1 : 0);
          if (mask === 0 || mask === 15) continue;

          // Kanten-Schnittpunkte (top=0, right=1, bottom=2, left=3)
          const pts = {};
          if ((mask & 8) !== (mask & 4) >> 1 << 3) {
            pts[0] = interp(x0, z0, h00, x1, z0, h10, iso);
          }
          if (((mask >> 2) & 1) !== ((mask >> 1) & 1)) {
            pts[1] = interp(x1, z0, h10, x1, z1, h11, iso);
          }
          if (((mask >> 1) & 1) !== (mask & 1)) {
            pts[2] = interp(x1, z1, h11, x0, z1, h01, iso);
          }
          if (((mask >> 3) & 1) !== (mask & 1)) {
            pts[3] = interp(x0, z1, h01, x0, z0, h00, iso);
          }

          const addSeg = (a, b) => {
            if (pts[a] && pts[b]) {
              segments.push({ a: pts[a], b: pts[b], level: l / (levels.length - 1) });
            }
          };

          switch (mask) {
            case 1:
            case 14:
              addSeg(2, 3);
              break;
            case 2:
            case 13:
              addSeg(1, 2);
              break;
            case 3:
            case 12:
              addSeg(1, 3);
              break;
            case 4:
            case 11:
              addSeg(0, 1);
              break;
            case 5:
              addSeg(0, 3);
              addSeg(1, 2);
              break;
            case 6:
            case 9:
              addSeg(0, 2);
              break;
            case 7:
            case 8:
              addSeg(0, 3);
              break;
            case 10:
              addSeg(0, 1);
              addSeg(2, 3);
              break;
            default:
              break;
          }
        }

        cells.push({ x0, x1, z0, z1, h00, h10, h11, h01, avg, slopeX, segments });
      }
      rowQuads.push(cells);
    }

    return {
      cols,
      rows,
      rowQuads,
      sampleY: (nx, nz) => evalHeight(nx, nz),
    };
  };

  let terrain = buildTerrain(isCompactViewport() ? 38 : 54, isCompactViewport() ? 24 : 34);

  /* --- Partikel (Meeresschnee & Thermal-Partikel) --- */
  const particles = Array.from({ length: 65 }, (_, i) => ({
    x: (Math.sin(i * 19.7) * 0.5 + 0.5),
    y: (Math.cos(i * 31.3) * 0.5 + 0.5),
    r: 0.6 + (i % 4) * 0.4,
    speed: 0.15 + (i % 5) * 0.08,
    alpha: 0.12 + (i % 4) * 0.08,
  }));

  /* --- Canvas Größe & Scroll-State --- */
  let viewW = 0;
  let viewH = 0;
  let dpr = 1;
  let targetProgress = 0;
  let progress = 0;
  let mouseX = 0;
  let mouseY = 0;
  let smoothMouseX = 0;
  let smoothMouseY = 0;
  let activeStepIndex = 0;
  let timeSec = 0;
  let lastFrameMs = performance.now();

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.max(240, Math.round(rect.width));
    viewH = Math.max(200, Math.round(rect.height));
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);

    const wantedCols = viewW < 540 ? 36 : 52;
    if (terrain.cols !== wantedCols) {
      terrain = buildTerrain(wantedCols, viewW < 540 ? 22 : 34);
    }
  };

  const computeScrollProgress = () => {
    const rect = container.getBoundingClientRect();
    const totalScrollable = Math.max(1, rect.height - window.innerHeight * 0.72);
    const scrolled = -rect.top + window.innerHeight * 0.18;
    targetProgress = clamp01(scrolled / totalScrollable);
  };

  const syncStepUI = (p) => {
    // 4 Schritte exakt auf Progress-Segmente abbilden
    let nextStep = 0;
    if (p >= 0.78) nextStep = 3;
    else if (p >= 0.54) nextStep = 2;
    else if (p >= 0.24) nextStep = 1;

    if (nextStep !== activeStepIndex) {
      activeStepIndex = nextStep;
      steps.forEach((step, idx) => step.classList.toggle("is-active", idx === activeStepIndex));
      dots.forEach((dot, idx) => {
        const active = idx === activeStepIndex;
        dot.classList.toggle("is-active", active);
        dot.setAttribute("aria-selected", String(active));
      });
    }

    // Telemetrie live aktualisieren
    let meters = 0;
    let phaseLabel = "OBERFLÄCHE · POLARMEER";
    let coordLabel = "70°39' S · 08°15' W";

    if (p < 0.25) {
      meters = 0;
      phaseLabel = "DECK · FS POLARSTERN";
    } else if (p < 0.56) {
      const t = smoothstep(0.25, 0.56, p);
      meters = Math.round(lerp(0, 2600, t));
      phaseLabel = "KRANABSTIEG · WASSERSÄULE";
    } else if (p < 0.80) {
      const t = smoothstep(0.56, 0.80, p);
      meters = Math.round(lerp(2600, 3920, t));
      phaseLabel = "AOI 01 · EISFISCHNESTER";
    } else {
      const t = smoothstep(0.80, 0.96, p);
      meters = Math.round(lerp(3920, 3935, t));
      phaseLabel = "ZIEL · SCHWARZE RAUCHER";
    }

    if (depthEl) depthEl.textContent = `${String(meters).padStart(4, "0")} M`;
    if (phaseEl) phaseEl.textContent = phaseLabel;
    if (coordsEl) coordsEl.textContent = coordLabel;
  };

  /* --- Klickbare Dots springen direkt zum jeweiligen Step --- */
  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const idx = Number(dot.getAttribute("data-jump") || 0);
      const targetEl = steps[idx];
      if (!targetEl) return;
      targetEl.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    });
  });

  /* --- Dezentes Maus-Parallax auf Desktop --- */
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
    mouseY = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
  });
  canvas.addEventListener("pointerleave", () => {
    mouseX = 0;
    mouseY = 0;
  });

  /* --- 3D Projektionsfunktion für Bathymetrie --- */
  const projectPoint = (nx, ny, nz, cam) => {
    // Y-Achsen-Rotation
    const cosY = Math.cos(cam.yaw);
    const sinY = Math.sin(cam.yaw);
    const rx = nx * cosY - nz * sinY;
    const rz0 = nx * sinY + nz * cosY;

    // X-Achsen-Neigung (Pitch)
    const cosX = Math.cos(cam.pitch);
    const sinX = Math.sin(cam.pitch);
    const ry = ny * cosX - rz0 * sinX;
    const rz = ny * sinX + rz0 * cosX + cam.dist;

    const scale = cam.fov / Math.max(0.4, rz);
    return {
      x: viewW * cam.centerX + rx * scale,
      y: viewH * cam.centerY - ry * scale,
      z: rz,
    };
  };

  /* --- Polarstern, Meer & Kran (Hintergrundebene, Obsidian-/Gold-Editorial-Stil) --- */
  const drawSurfaceAndShip = (p, t) => {
    const surfaceFade = 1 - smoothstep(0.32, 0.56, p);
    const waterExitY = smoothstep(0.34, 0.58, p) * viewH * 0.78;
    const surfaceY = viewH * 0.44 - waterExitY;

    // 1. Nächtlicher Polarhimmel, feine Sterne & warmes Zwielicht-Glühen
    if (surfaceFade > 0.01) {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(1, surfaceY + 8));
      skyGrad.addColorStop(0, `rgba(6, 9, 16, ${0.98 * surfaceFade})`);
      skyGrad.addColorStop(0.65, `rgba(11, 18, 30, ${0.92 * surfaceFade})`);
      skyGrad.addColorStop(1, `rgba(22, 32, 48, ${0.84 * surfaceFade})`);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, viewW, Math.max(0, surfaceY + 8));

      // Dezente Polarsterne im oberen Himmel
      for (let s = 0; s < 18; s += 1) {
        const sx = ((Math.sin(s * 73.1) * 0.5 + 0.5) * 0.94 + 0.03) * viewW;
        const sy = (Math.cos(s * 41.7) * 0.5 + 0.5) * Math.max(10, surfaceY * 0.72);
        const tw = 0.2 + 0.22 * Math.sin(t * 0.9 + s * 1.7);
        ctx.fillStyle = `rgba(242, 239, 233, ${tw * surfaceFade})`;
        ctx.fillRect(sx, sy, s % 3 === 0 ? 1.4 : 1, s % 3 === 0 ? 1.4 : 1);
      }

      // Warmes Horizont-Bernsteinglühen hinter der Polarstern
      const horizonGrad = ctx.createRadialGradient(
        viewW * 0.38,
        surfaceY,
        4,
        viewW * 0.38,
        surfaceY,
        viewW * 0.48
      );
      horizonGrad.addColorStop(0, `rgba(229, 169, 107, ${0.18 * surfaceFade})`);
      horizonGrad.addColorStop(0.55, `rgba(125, 211, 252, ${0.06 * surfaceFade})`);
      horizonGrad.addColorStop(1, "rgba(229, 169, 107, 0)");
      ctx.fillStyle = horizonGrad;
      ctx.fillRect(0, 0, viewW, surfaceY + 45);
    }

    // 2. Wassersäule unterhalb der Oberfläche (wird mit Tiefe immer dunkler)
    const deepMix = smoothstep(0.28, 0.65, p);
    const waterTopColor = deepMix > 0.7 ? "rgba(7, 8, 11, 0.96)" : `rgba(8, 25, 42, ${lerp(0.88, 0.95, deepMix)})`;
    const waterGrad = ctx.createLinearGradient(0, Math.max(0, surfaceY), 0, viewH);
    waterGrad.addColorStop(0, waterTopColor);
    waterGrad.addColorStop(1, "#05070b");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, Math.max(0, surfaceY), viewW, viewH - Math.max(0, surfaceY));

    // 3. Animierte Polarmeer-Wellen + FS Polarstern + Heckkran
    const craneExtend = smoothstep(0.10, 0.36, p);
    const lowerRatio = smoothstep(0.14, 0.42, p);

    const shipScale = Math.min(viewW / 720, 1.08);
    const shipX = viewW * 0.38 + smoothMouseX * 8;
    const shipBobY = Math.sin(t * 1.1) * 2.2 * surfaceFade;
    const shipRot = Math.cos(t * 0.9) * 0.011 * surfaceFade;

    const tipX = 96 + craneExtend * 38;
    const tipY = -82 + craneExtend * 14;
    const cosR = Math.cos(shipRot);
    const sinR = Math.sin(shipRot);
    const sternHookWorldX = shipX + (tipX * cosR - tipY * sinR) * shipScale;
    const craneTipY = surfaceY + shipBobY + (tipX * sinR + tipY * cosR) * shipScale;

    if (surfaceFade > 0.01 && surfaceY > -110) {
      ctx.save();
      ctx.globalAlpha = surfaceFade;
      ctx.translate(shipX, surfaceY + shipBobY);
      ctx.rotate(shipRot);
      ctx.scale(shipScale, shipScale);

      // Rumpf FS Polarstern (Eisbrecher-Löffelbug, Arbeitsdeck & Metall-Verlauf)
      const hullGrad = ctx.createLinearGradient(0, -24, 0, 14);
      hullGrad.addColorStop(0, "#232a38");
      hullGrad.addColorStop(0.55, "#141822");
      hullGrad.addColorStop(1, "#0b0e15");

      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = "rgba(229, 169, 107, 0.38)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-152, -23);
      ctx.quadraticCurveTo(-144, -2, -124, 12);
      ctx.lineTo(108, 12);
      ctx.lineTo(116, -11);
      ctx.lineTo(28, -11);
      ctx.lineTo(24, -19);
      ctx.lineTo(-102, -19);
      ctx.lineTo(-152, -23);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gedimmte Polarstern-Wasserlinien-Lasur & Deckskante
      ctx.fillStyle = "rgba(168, 52, 46, 0.58)";
      ctx.beginPath();
      ctx.moveTo(-132, 2);
      ctx.lineTo(-125, 11);
      ctx.lineTo(107, 11);
      ctx.lineTo(110, 2);
      ctx.closePath();
      ctx.fill();

      // Feine goldene Scheuerleiste & Vordeck-Reling
      ctx.strokeStyle = "rgba(229, 169, 107, 0.35)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-146, -15);
      ctx.lineTo(114, -9);
      ctx.stroke();

      ctx.strokeStyle = "rgba(242, 239, 233, 0.24)";
      ctx.beginPath();
      ctx.moveTo(-148, -23);
      ctx.lineTo(-148, -28);
      ctx.lineTo(-96, -24);
      ctx.lineTo(-96, -19);
      ctx.moveTo(-130, -22);
      ctx.lineTo(-130, -27);
      ctx.moveTo(-112, -20);
      ctx.lineTo(-112, -25);
      ctx.stroke();

      // Filigraner Vormast auf der Back
      ctx.strokeStyle = "rgba(242, 239, 233, 0.45)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-116, -21);
      ctx.lineTo(-114, -54);
      ctx.moveTo(-121, -43);
      ctx.lineTo(-107, -43);
      ctx.stroke();
      ctx.fillStyle = "#e5a96b";
      ctx.beginPath();
      ctx.arc(-114, -55, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Mehrstufige Aufbauten (Crew-Deck + Kommandobrücke)
      const superGrad = ctx.createLinearGradient(-92, -55, -92, -18);
      superGrad.addColorStop(0, "#e6e1d8");
      superGrad.addColorStop(1, "#9ea6b4");
      ctx.fillStyle = superGrad;
      ctx.strokeStyle = "rgba(7, 8, 11, 0.45)";
      ctx.lineWidth = 0.8;

      ctx.beginPath();
      ctx.moveTo(-94, -19);
      ctx.lineTo(-89, -43);
      ctx.lineTo(-6, -43);
      ctx.lineTo(8, -27);
      ctx.lineTo(18, -19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Abgeschrägtes Brückenhaus & Nock
      ctx.fillStyle = "#181e2a";
      ctx.beginPath();
      ctx.moveTo(-88, -43);
      ctx.lineTo(-82, -56);
      ctx.lineTo(-26, -56);
      ctx.lineTo(-22, -43);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(229, 169, 107, 0.35)";
      ctx.stroke();

      // Warme leuchtende Brücken- & Kabinenfenster
      ctx.fillStyle = "#f6c788";
      for (let w = 0; w < 4; w += 1) {
        ctx.fillRect(-79 + w * 13, -52, 8, 3.2);
      }
      ctx.fillStyle = "rgba(246, 199, 136, 0.78)";
      for (let w = 0; w < 6; w += 1) {
        ctx.fillRect(-82 + w * 12, -37, 5, 2.6);
        if (w < 5) ctx.fillRect(-82 + w * 12, -29, 5, 2.6);
      }

      // Charakteristischer Polarstern-Schornstein (gedimmtes Rot + schwarze Kappe)
      ctx.fillStyle = "#9c3730";
      ctx.beginPath();
      ctx.moveTo(-42, -56);
      ctx.lineTo(-39, -76);
      ctx.lineTo(-21, -76);
      ctx.lineTo(-18, -56);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#10141d";
      ctx.beginPath();
      ctx.moveTo(-39, -76);
      ctx.lineTo(-38, -83);
      ctx.lineTo(-22, -83);
      ctx.lineTo(-21, -76);
      ctx.closePath();
      ctx.fill();

      // Zwei Satcom-Radome mit Schattierung + Hauptmast mit Topplicht
      const drawRadome = (rx, ry, rr) => {
        const rg = ctx.createRadialGradient(rx - rr * 0.3, ry - rr * 0.3, 1, rx, ry, rr);
        rg.addColorStop(0, "#f2efe9");
        rg.addColorStop(1, "#6b7382");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(rx, ry, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(7, 8, 11, 0.3)";
        ctx.lineWidth = 0.6;
        ctx.stroke();
      };
      drawRadome(-74, -62, 5.2);
      drawRadome(-49, -68, 6.2);

      // Haupt-Gittermast & Radar-Balken
      ctx.strokeStyle = "rgba(242, 239, 233, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-61, -56);
      ctx.lineTo(-57, -96);
      ctx.lineTo(-53, -56);
      ctx.moveTo(-66, -80);
      ctx.lineTo(-48, -80);
      ctx.stroke();

      // Sanft pulsierendes Mast-Topplicht
      const mastGlow = 0.55 + 0.45 * Math.sin(t * 2.4);
      ctx.fillStyle = `rgba(255, 59, 127, ${0.75 * mastGlow})`;
      ctx.beginPath();
      ctx.arc(-57, -97, 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Arbeitsdeck-Container & Beiboot
      ctx.fillStyle = "#263144";
      ctx.fillRect(28, -22, 20, 11);
      ctx.strokeStyle = "rgba(229, 169, 107, 0.35)";
      ctx.strokeRect(28, -22, 20, 11);

      ctx.fillStyle = "#b85d38";
      ctx.beginPath();
      ctx.ellipse(2, -26, 9, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Heck-A-Rahmen (angedeutet am äußersten Heck)
      ctx.strokeStyle = "rgba(242, 239, 233, 0.38)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(100, -11);
      ctx.lineTo(107, -36);
      ctx.lineTo(114, -11);
      ctx.stroke();

      // Mehrgliedriger Heck-Knickarmkran mit Hydraulikzylinder
      ctx.fillStyle = "#1c2230";
      ctx.fillRect(49, -21, 11, 10);
      ctx.strokeStyle = "#e5a96b";
      ctx.lineWidth = 1.1;
      ctx.strokeRect(49, -21, 11, 10);

      const elbowX = 63;
      const elbowY = -70 - craneExtend * 8;

      // Hauptausleger
      ctx.strokeStyle = "#e5a96b";
      ctx.lineWidth = 3.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(54, -20);
      ctx.lineTo(elbowX, elbowY);
      ctx.stroke();

      // Feiner Hydraulikzylinder am Hauptausleger
      ctx.strokeStyle = "rgba(242, 239, 233, 0.65)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(58, -32);
      ctx.lineTo(62, -55 - craneExtend * 4);
      ctx.stroke();

      // Schwenkbarer Knickarm-Ausleger
      ctx.strokeStyle = "#e5a96b";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(elbowX, elbowY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Seilrolle & Gelenke
      ctx.fillStyle = "#f2efe9";
      ctx.beginPath();
      ctx.arc(elbowX, elbowY, 2.3, 0, Math.PI * 2);
      ctx.arc(tipX, tipY, 3, 0, Math.PI * 2);
      ctx.fill();

      // Dezenter Arbeitsscheinwerfer vom Kran Richtung Aussetz-Spot
      const craneLamp = ctx.createLinearGradient(tipX, tipY, tipX - 6, tipY + 66);
      craneLamp.addColorStop(0, "rgba(246, 199, 136, 0.22)");
      craneLamp.addColorStop(1, "rgba(246, 199, 136, 0)");
      ctx.fillStyle = craneLamp;
      ctx.beginPath();
      ctx.moveTo(tipX - 2, tipY + 2);
      ctx.lineTo(tipX - 28, tipY + 72);
      ctx.lineTo(tipX + 24, tipY + 72);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      // Mehrschichtige Polarmeer-Wellen & warme Lichtspiegelung auf dem Wasser
      for (let layer = 0; layer < 3; layer += 1) {
        const amp = layer === 0 ? 4.2 : layer === 1 ? 2.9 : 2.1;
        const freq = layer === 0 ? 0.015 : layer === 1 ? 0.023 : 0.032;
        const speed = layer === 0 ? 1.35 : layer === 1 ? -1.75 : 2.1;
        const yOff = layer * 6;

        ctx.beginPath();
        ctx.moveTo(0, viewH);
        for (let x = 0; x <= viewW; x += 10) {
          const wy = surfaceY + yOff + Math.sin(x * freq + t * speed + layer * 1.3) * amp;
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(viewW, viewH);
        ctx.closePath();
        ctx.fillStyle =
          layer === 0
            ? `rgba(9, 24, 42, ${0.52 * surfaceFade})`
            : layer === 1
              ? `rgba(7, 17, 30, ${0.68 * surfaceFade})`
              : `rgba(5, 10, 18, ${0.82 * surfaceFade})`;
        ctx.fill();

        ctx.beginPath();
        for (let x = 0; x <= viewW; x += 10) {
          const wy = surfaceY + yOff + Math.sin(x * freq + t * speed + layer * 1.3) * amp;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.strokeStyle =
          layer === 0
            ? `rgba(125, 211, 252, ${0.42 * surfaceFade})`
            : layer === 1
              ? `rgba(229, 169, 107, ${0.22 * surfaceFade})`
              : `rgba(125, 211, 252, ${0.14 * surfaceFade})`;
        ctx.lineWidth = layer === 0 ? 1.25 : 0.85;
        ctx.stroke();

        // Subtile animierte Schiffslicht-Spiegelung auf den vorderen Wellen
        if (layer === 1) {
          ctx.save();
          ctx.strokeStyle = `rgba(246, 199, 136, ${0.2 * surfaceFade})`;
          ctx.lineWidth = 1.1;
          for (let r = 0; r < 5; r += 1) {
            const ry = surfaceY + 12 + r * 6;
            const rw = (36 - r * 5) * shipScale;
            const rx = shipX - 38 * shipScale + Math.sin(t * 2.1 + r * 1.4) * 5;
            ctx.beginPath();
            ctx.moveTo(rx - rw * 0.5, ry);
            ctx.lineTo(rx + rw * 0.5, ry);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }

    // Wassereintritts-Ringe beim Absetzen ins Meer
    if (lowerRatio > 0.30 && lowerRatio < 0.78 && surfaceFade > 0.05) {
      const ripple = (lowerRatio - 0.30) / 0.48;
      ctx.beginPath();
      ctx.ellipse(sternHookWorldX, surfaceY + 2, 16 + ripple * 46, 4 + ripple * 7, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(125, 211, 252, ${(1 - ripple) * 0.58 * surfaceFade})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    return { sternHookWorldX, craneTipY, surfaceY, shipScale, surfaceFade, lowerRatio };
  };

  /* --- Forschungstauchboot (immer IM VORDERGRUND vor Wasser & 3D-Relief sichtbar) --- */
  const drawSubmersible = (p, t, surf, bathy) => {
    const subScale = lerp(
      Math.min(0.95, Math.max(0.55, surf.shipScale * 0.92)),
      viewW < 460 ? 0.84 : 1,
      smoothstep(0.34, 0.62, p)
    );

    // 1. Phase Deck -> Wasser (hängt am Kranseil und taucht ab)
    const subLiftStartY = surf.craneTipY + 24 * surf.shipScale;
    const subMidWaterY = lerp(surf.surfaceY + 48, viewH * 0.48, smoothstep(0.28, 0.54, p));
    const waterX = surf.sternHookWorldX;
    const waterY = lerp(subLiftStartY, subMidWaterY, surf.lowerRatio);

    // 2. Phase Tiefsee-Flug vor der 3D-Bathymetrie (AOI 01 -> Ziel Schwarze Raucher)
    let subX = waterX;
    let subY = waterY;
    let tilt = lerp(0.0, 0.13, smoothstep(0.26, 0.56, p));

    if (bathy) {
      const aoiHoverX = bathy.aoiScreen.x - 44;
      const aoiHoverY = bathy.aoiScreen.y - 4;
      const tgtHoverX = bathy.tgtScreen.x - 52;
      const tgtHoverY = bathy.tgtScreen.y + 8;

      const enterTerrain = smoothstep(0.42, 0.70, p);
      const cruiseToTarget = smoothstep(0.70, 0.97, p);

      const terrainX = lerp(aoiHoverX, tgtHoverX, cruiseToTarget);
      const terrainArcLift = Math.sin(cruiseToTarget * Math.PI) * 26;
      const terrainY = lerp(aoiHoverY, tgtHoverY, cruiseToTarget) - terrainArcLift + Math.sin(t * 1.8) * 2.4;

      subX = lerp(waterX, terrainX, enterTerrain);
      subY = lerp(waterY, terrainY, enterTerrain);
      tilt = lerp(tilt, lerp(0.08, -0.10, cruiseToTarget), enterTerrain);
    } else {
      subX += smoothMouseX * 8;
    }

    // Kranseil exakt bis zur Hebeöse auf dem Turm vor dem Abkoppeln
    const cableAlpha = surf.surfaceFade * (1 - smoothstep(0.40, 0.50, p));
    if (cableAlpha > 0.02) {
      ctx.save();
      ctx.strokeStyle = `rgba(242, 239, 233, ${0.62 * cableAlpha})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(surf.sternHookWorldX, surf.craneTipY);
      ctx.lineTo(subX, subY - 12 * subScale);
      ctx.stroke();
      ctx.restore();
    }

    // Detailliertes Forschungstauchboot (Triton/Alvin-inspiriert im Obsidian-/Gold-Stil)
    ctx.save();
    ctx.translate(subX, subY);
    ctx.rotate(tilt);
    ctx.scale(subScale, subScale);

    // Zweischichtiger volumetrischer Scheinwerferkegel (Kernstrahl + Streukegel)
    const beamStrength = smoothstep(0.24, 0.56, p);
    if (beamStrength > 0.02) {
      const outerBeam = ctx.createLinearGradient(15, -6, 155, 42);
      outerBeam.addColorStop(0, `rgba(125, 211, 252, ${0.24 * beamStrength})`);
      outerBeam.addColorStop(0.55, `rgba(125, 211, 252, ${0.09 * beamStrength})`);
      outerBeam.addColorStop(1, "rgba(125, 211, 252, 0)");
      ctx.fillStyle = outerBeam;
      ctx.beginPath();
      ctx.moveTo(15, -7);
      ctx.lineTo(158, 12);
      ctx.lineTo(126, 76);
      ctx.lineTo(14, 4);
      ctx.closePath();
      ctx.fill();

      const coreBeam = ctx.createLinearGradient(15, -5, 118, 28);
      coreBeam.addColorStop(0, `rgba(224, 242, 254, ${0.36 * beamStrength})`);
      coreBeam.addColorStop(1, "rgba(224, 242, 254, 0)");
      ctx.fillStyle = coreBeam;
      ctx.beginPath();
      ctx.moveTo(15, -6);
      ctx.lineTo(118, 20);
      ctx.lineTo(106, 46);
      ctx.lineTo(15, -2);
      ctx.closePath();
      ctx.fill();
    }

    // Dezenter Kontrast-Halo nur über dunklem Wasser/Relief (keine dunkle Aura vor hellem Kranlicht am Deck)
    const haloAlpha = smoothstep(0.38, 0.64, p);
    if (haloAlpha > 0.02) {
      const shadow = ctx.createRadialGradient(0, 0, 8, 0, 0, 38);
      shadow.addColorStop(0, `rgba(5, 7, 11, ${0.88 * haloAlpha})`);
      shadow.addColorStop(1, "rgba(5, 7, 11, 0)");
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mikroblasen-Spur hinter dem Heckpropeller während Tauchfahrt
    const wakeStrength = smoothstep(0.32, 0.55, p);
    if (wakeStrength > 0.05) {
      for (let b = 0; b < 4; b += 1) {
        const phase = (t * 0.9 + b * 0.25) % 1;
        const bx = -28 - phase * 22;
        const by = Math.sin(t * 4 + b * 2.2) * 2.5 - phase * 4;
        ctx.beginPath();
        ctx.arc(bx, by, 0.8 + (1 - phase) * 0.9, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(186, 230, 253, ${(1 - phase) * 0.42 * wakeStrength})`;
        ctx.fill();
      }
    }

    // Landekufen & Diagonalstreben aus Titan
    ctx.strokeStyle = "rgba(229, 169, 107, 0.78)";
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-14, 13.5);
    ctx.lineTo(17, 13.5);
    ctx.lineTo(20, 11.5);
    ctx.moveTo(-10, 7);
    ctx.lineTo(-12, 13.5);
    ctx.moveTo(7, 7);
    ctx.lineTo(9, 13.5);
    ctx.stroke();

    // Kleiner vorderer Mess-/Probenkorb unter der Kuppel
    ctx.strokeStyle = "rgba(242, 239, 233, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(11, 8);
    ctx.lineTo(22, 8);
    ctx.lineTo(20, 12);
    ctx.lineTo(10, 12);
    ctx.stroke();

    // Turm / Einstiegsluk & Sonar-Antenne
    ctx.fillStyle = "#181e2a";
    ctx.strokeStyle = "#e5a96b";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-7, -8);
    ctx.lineTo(-5, -13);
    ctx.lineTo(5, -13);
    ctx.lineTo(8, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "rgba(242, 239, 233, 0.6)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-1, -13);
    ctx.lineTo(-1, -18.5);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 59, 127, ${0.55 + 0.45 * Math.sin(t * 3)})`;
    ctx.beginPath();
    ctx.arc(-1, -19, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Vertikale Heckflosse & ummantelte Kort-Düse
    ctx.fillStyle = "#141923";
    ctx.strokeStyle = "rgba(229, 169, 107, 0.65)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-16, -5);
    ctx.lineTo(-24, -10.5);
    ctx.lineTo(-22, 10);
    ctx.lineTo(-16, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Geformter hydrodynamischer Hauptkörper (Metallic Dark-Slate)
    const subHullGrad = ctx.createLinearGradient(0, -10, 0, 10);
    subHullGrad.addColorStop(0, "#2c3547");
    subHullGrad.addColorStop(0.5, "#171c26");
    subHullGrad.addColorStop(1, "#0b0e16");

    ctx.fillStyle = subHullGrad;
    ctx.strokeStyle = "#e5a96b";
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(13, -8.5);
    ctx.bezierCurveTo(2, -9.5, -12, -8, -22, -3.8);
    ctx.lineTo(-22, 3.8);
    ctx.bezierCurveTo(-12, 8, 2, 9.5, 13, 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Goldene Seitennaht & Technik-Lüftungsschlitze
    ctx.strokeStyle = "rgba(229, 169, 107, 0.55)";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(5, 0);
    ctx.stroke();

    ctx.strokeStyle = "rgba(242, 239, 233, 0.25)";
    for (let v = 0; v < 3; v += 1) {
      ctx.beginPath();
      ctx.moveTo(-12 + v * 3.5, -3.5);
      ctx.lineTo(-12 + v * 3.5, -1.5);
      ctx.stroke();
    }

    // Düsenring / Propeller ganz hinten
    ctx.fillStyle = "#10141c";
    ctx.strokeStyle = "#e5a96b";
    ctx.lineWidth = 1.1;
    ctx.fillRect(-26.5, -5.2, 4.5, 10.4);
    ctx.strokeRect(-26.5, -5.2, 4.5, 10.4);

    // Mehrschichtige Acryl-Beobachtungskuppel vorne
    const domeGrad = ctx.createRadialGradient(11.5, -2, 1, 13, 0, 7.6);
    domeGrad.addColorStop(0, "#e0f2fe");
    domeGrad.addColorStop(0.45, "#7dd3fc");
    domeGrad.addColorStop(1, "#0c4a6e");

    ctx.beginPath();
    ctx.arc(13, 0, 7.2, 0, Math.PI * 2);
    ctx.fillStyle = domeGrad;
    ctx.fill();

    // Dezentes warmes Cockpit-Innenlicht & Glas-Reflexion
    ctx.beginPath();
    ctx.arc(11.5, 1.8, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(246, 199, 136, 0.55)";
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(13, 0, 4.8, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();

    // Titan-Flanschring um die Kuppel + Scheinwerfer-Pod oben
    ctx.strokeStyle = "#e5a96b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(13, 0, 7.3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#f2efe9";
    ctx.fillRect(11, -8.5, 4.5, 2.4);

    ctx.restore();
  };

  /* --- 3D-Bathymetrie mit leuchtenden Höhenlinien & Pinpoints --- */
  const drawBathymetry = (p, t) => {
    const terrainAlpha = smoothstep(0.42, 0.68, p);
    if (terrainAlpha <= 0.01) return null;

    const compact = viewH < 380 || viewW < 460;
    const targetZoom = smoothstep(0.74, 0.98, p);
    const cam = {
      yaw: -0.44 + targetZoom * 0.24 + smoothMouseX * 0.06,
      pitch: lerp(0.78, 0.56, terrainAlpha) - smoothMouseY * 0.04,
      dist: lerp(2.75, compact ? 2.28 : 2.15, targetZoom),
      fov: Math.min(viewW, viewH) * lerp(1.22, compact ? 1.30 : 1.38, targetZoom),
      centerX: lerp(0.50, compact ? 0.48 : 0.45, targetZoom),
      centerY: lerp(1.12, compact ? 0.74 : 0.64, terrainAlpha) - targetZoom * (compact ? 0.01 : 0.03),
    };

    ctx.save();
    ctx.globalAlpha = terrainAlpha;

    // Back-to-Front Painter's Pass über alle Terrain-Reihen
    const yScale = 0.64;
    for (let j = 0; j < terrain.rows; j += 1) {
      const row = terrain.rowQuads[j];
      for (let i = 0; i < row.length; i += 1) {
        const cell = row[i];
        const p00 = projectPoint(cell.x0, cell.h00 * yScale, cell.z0, cam);
        const p10 = projectPoint(cell.x1, cell.h10 * yScale, cell.z0, cam);
        const p11 = projectPoint(cell.x1, cell.h11 * yScale, cell.z1, cam);
        const p01 = projectPoint(cell.x0, cell.h01 * yScale, cell.z1, cam);

        // Schattiertes dunkles Terrain (verdeckt dahinterliegende Höhenlinien sauber)
        const shade = clamp01((cell.avg + 0.15) * 0.95 + cell.slopeX * 1.1);
        const r = Math.round(lerp(8, 34, shade));
        const g = Math.round(lerp(8, 23, shade));
        const b = Math.round(lerp(13, 27, shade));
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.beginPath();
        ctx.moveTo(p00.x, p00.y);
        ctx.lineTo(p10.x, p10.y);
        ctx.lineTo(p11.x, p11.y);
        ctx.lineTo(p01.x, p01.y);
        ctx.closePath();
        ctx.fill();

        // Leuchtende Höhenlinien in Gold/Bernstein (wie im GOKYO-Referenzbild)
        if (cell.segments.length) {
          for (let s = 0; s < cell.segments.length; s += 1) {
            const seg = cell.segments[s];
            const pa = projectPoint(seg.a[0], seg.a[1] * yScale, seg.a[2], cam);
            const pb = projectPoint(seg.b[0], seg.b[1] * yScale, seg.b[2], cam);
            const glow = 0.16 + Math.pow(seg.level, 1.45) * 0.72;
            ctx.strokeStyle =
              seg.level > 0.72
                ? `rgba(255, 212, 152, ${glow})`
                : `rgba(229, 169, 107, ${glow * 0.8})`;
            ctx.lineWidth = seg.level > 0.78 ? 1.35 : 0.85;
            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(pb.x, pb.y);
            ctx.stroke();
          }
        }
      }
    }

    // Bekannte Missions-Wegpunkte auf dem Relief
    const aoiX = -0.44;
    const aoiZ = 0.26;
    const aoiY = terrain.sampleY(aoiX, aoiZ) * yScale;
    const aoiScreen = projectPoint(aoiX, aoiY, aoiZ, cam);

    const midX = -0.08;
    const midZ = 0.04;
    const midY = terrain.sampleY(midX, midZ) * yScale;
    const midScreen = projectPoint(midX, midY, midZ, cam);

    const tgtX = 0.28;
    const tgtZ = -0.22;
    const tgtY = terrain.sampleY(tgtX, tgtZ) * yScale;
    const tgtScreen = projectPoint(tgtX, tgtY, tgtZ, cam);

    // Gestrichelter Navigationspfad über das Relief (ohne Spoiler)
    const pathReveal = smoothstep(0.66, 0.92, p);
    if (pathReveal > 0.02) {
      ctx.save();
      ctx.globalAlpha = terrainAlpha * pathReveal * 0.75;
      ctx.setLineDash([4, 5]);
      ctx.lineDashOffset = -t * 14;
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(aoiScreen.x, aoiScreen.y);
      ctx.quadraticCurveTo(midScreen.x, midScreen.y - 12, tgtScreen.x, tgtScreen.y);
      ctx.stroke();
      ctx.restore();
    }

    // AOI 01: Eisfischnester
    const aoiAlpha = smoothstep(0.58, 0.72, p);
    if (aoiAlpha > 0.02) {
      drawBeacon(aoiScreen.x, aoiScreen.y, {
        alpha: terrainAlpha * aoiAlpha,
        color: "#7dd3fc",
        glow: "rgba(125, 211, 252, 0.35)",
        title: "AOI 01 · EISFISCHNESTER",
        sub: "~3.920 M",
        stem: compact ? 22 : 38,
        t,
        align: compact ? "clamp" : "center",
      });
    }

    // Dezenter unbenannter Fragezeichen-Hinweis im Zwischenbereich (bewusst kein Spoiler!)
    const midAlpha = smoothstep(0.72, 0.88, p);
    if (midAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = terrainAlpha * midAlpha * 0.6;
      ctx.beginPath();
      ctx.arc(midScreen.x, midScreen.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(242, 239, 233, 0.7)";
      ctx.fill();
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = "rgba(242, 239, 233, 0.65)";
      ctx.textAlign = "center";
      ctx.fillText("?", midScreen.x, midScreen.y - 9);
      ctx.restore();
    }

    // Missionsziel: Schwarze Raucher & Messbox (leuchtender Magenta-Beacon wie im GOKYO-Vorbild)
    const tgtAlpha = smoothstep(0.74, 0.90, p);
    if (tgtAlpha > 0.02) {
      // Dezenter Thermalschimmer über dem Kamm
      for (let k = 0; k < 6; k += 1) {
        const phase = ((t * 0.35 + k * 0.17) % 1);
        const px = tgtScreen.x + Math.sin(t * 1.4 + k * 2.1) * 8;
        const py = tgtScreen.y - phase * 65;
        ctx.beginPath();
        ctx.arc(px, py, 1.4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 160, 120, ${(1 - phase) * 0.45 * tgtAlpha})`;
        ctx.fill();
      }

      drawBeacon(tgtScreen.x, tgtScreen.y, {
        alpha: terrainAlpha * tgtAlpha,
        color: "#ff3b7f",
        glow: "rgba(255, 59, 127, 0.52)",
        title: "ZIEL · SCHWARZE RAUCHER",
        sub: "MESSBOX · ~3.935 M",
        stem: compact ? 22 : 48,
        t,
        align: compact ? "clamp" : "center",
      });
    }

    ctx.restore();
    return { aoiScreen, midScreen, tgtScreen, terrainAlpha };
  };

  const drawBeacon = (x, y, cfg) => {
    const pulse = (cfg.t * 0.85) % 1;
    ctx.save();
    ctx.globalAlpha = cfg.alpha;

    // Leuchtender Boden-Halo (wie Pink-Spot im GOKYO-Screenshot)
    const halo = ctx.createRadialGradient(x, y, 2, x, y, 26);
    halo.addColorStop(0, cfg.glow);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();

    // Pulsierender Sonar-Ring
    ctx.beginPath();
    ctx.ellipse(x, y, 6 + pulse * 18, 3 + pulse * 8, 0, 0, Math.PI * 2);
    ctx.strokeStyle = cfg.color;
    ctx.globalAlpha = cfg.alpha * (1 - pulse) * 0.7;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Kernpunkt & vertikale Messlinie
    ctx.globalAlpha = cfg.alpha;
    ctx.beginPath();
    ctx.arc(x, y, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = cfg.color;
    ctx.fill();

    ctx.strokeStyle = "rgba(242, 239, 233, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x, y - cfg.stem);
    ctx.stroke();

    // Minimalistische Typo-Beschriftung
    const tx = cfg.align === "clamp" ? Math.min(viewW - 90, Math.max(88, x)) : x;
    ctx.textAlign = "center";
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = "#f2efe9";
    ctx.fillText(cfg.title, tx, y - cfg.stem - 16);

    ctx.font = '400 10px "JetBrains Mono", monospace';
    ctx.fillStyle = cfg.color;
    ctx.fillText(cfg.sub, tx, y - cfg.stem - 4);

    ctx.restore();
  };

  /* --- Render Loop --- */
  const render = (nowMs) => {
    const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
    lastFrameMs = nowMs;
    timeSec += reducedMotion ? 0 : dt;

    computeScrollProgress();
    if (reducedMotion) {
      progress = targetProgress;
    } else {
      progress += (targetProgress - progress) * 0.09;
      smoothMouseX += (mouseX - smoothMouseX) * 0.08;
      smoothMouseY += (mouseY - smoothMouseY) * 0.08;
    }

    syncStepUI(progress);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewW, viewH);

    // Basishintergrund
    ctx.fillStyle = "#05070b";
    ctx.fillRect(0, 0, viewW, viewH);

    // 1. Oberfläche, FS Polarstern & Kran
    const surf = drawSurfaceAndShip(progress, timeSec);

    // 2. Schwebender Meeresschnee während des Abstiegs
    const snowAlpha = smoothstep(0.24, 0.45, progress) * (1 - smoothstep(0.75, 0.95, progress));
    if (snowAlpha > 0.02) {
      for (let i = 0; i < particles.length; i += 1) {
        const pt = particles[i];
        const py = ((pt.y - timeSec * pt.speed * 0.14 - progress * 0.8) % 1 + 1) % 1;
        ctx.beginPath();
        ctx.arc(pt.x * viewW, py * viewH, pt.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(186, 230, 253, ${pt.alpha * snowAlpha})`;
        ctx.fill();
      }
    }

    // 3. 3D-Bathymetrie mit goldenen Höhenlinien & Pinpoints
    const bathy = drawBathymetry(progress, timeSec);

    // 4. U-Boot zuletzt zeichnen: bleibt jederzeit vollständig VOR dem Relief sichtbar
    drawSubmersible(progress, timeSec, surf, bathy);

    if (!reducedMotion) {
      requestAnimationFrame(render);
    }
  };

  resize();
  window.addEventListener("resize", () => {
    resize();
    if (reducedMotion) render(performance.now());
  });

  if (reducedMotion) {
    window.addEventListener("scroll", () => render(performance.now()), { passive: true });
    render(performance.now());
  } else {
    requestAnimationFrame(render);
  }
}
