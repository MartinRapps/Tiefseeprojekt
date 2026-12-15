// Die Einladung und alle Bedienelemente funktionieren ohne externe Bibliotheken.
const header = document.querySelector(".site-header");
const navigation = [...document.querySelectorAll(".desktop-nav a")];
const sections = navigation.map(link => document.getElementById(link.hash.slice(1)));
function updateHeader() {
  header.classList.toggle("scrolled", window.scrollY > 24);
  const current = sections.findIndex(section => {
    if (!section) return false;
    const rect = section.getBoundingClientRect();
    return rect.top <= innerHeight * .35 && rect.bottom > innerHeight * .35;
  });
  navigation.forEach((link, index) => {
    if (index === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
updateHeader();
window.addEventListener("scroll",updateHeader,{passive:true});
window.addEventListener("resize",updateHeader);
initMobileNav();
initProgramTabs();
initMedia();
initExpeditionScrolly();

function initMedia() {
  const film = document.querySelector("#film");
  if (!film) return;
  const root = document.documentElement;
  const video = film.querySelector("video");
  const sound = film.querySelector(".sound");
  const playback = film.querySelector(".playback");
  const seek = film.querySelector("input");
  const timecode = film.querySelector(".timecode");
  const status = film.querySelector(".video-error");
  const controls = film.querySelector(".film-controls");
  const still = document.querySelector(".hero-still");
  const ambience = film.querySelector(".ambience");
  const context = ambience.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let automatic = false;
  let closing = false;
  let startup;
  let paintFrame;
  let lastPaint = -1;
  let activeAnimations = [];

  // Eine kleine Kopie des aktuellen Bilds füllt die freien Ränder synchron aus.
  // Nur ein Videostream, auch auf einem Smartphone.
  function paint() {
    if (context && video.readyState >= 2 && film.open) {
      context.drawImage(video, 0, 0, ambience.width, ambience.height);
    }
  }
  function followFrame(now) {
    if (!film.open || video.paused || closing) return;
    if (now - lastPaint > 65) {
      paint();
      lastPaint = now;
    }
    paintFrame = requestAnimationFrame(followFrame);
  }

  function refreshSound() {
    const text = video.muted ? "Ton einschalten" : "Ton ausschalten";
    sound.classList.toggle("is-on", !video.muted);
    sound.setAttribute("aria-label", text);
    sound.querySelector("span").textContent = text;
  }
  function refreshPlay() {
    playback.classList.toggle("is-playing", !video.paused);
    playback.setAttribute("aria-label", video.paused ? "Abspielen" : "Pause");
  }
  function refreshTime() {
    if (!Number.isFinite(video.duration) || !video.duration) return;
    const seconds = t => "0:" + String(Math.floor(t)).padStart(2, "0");
    seek.max = video.duration;
    seek.value = video.currentTime;
    seek.style.setProperty("--progress", 100 * video.currentTime / video.duration + "%");
    timecode.textContent = seconds(video.currentTime) + " / " + seconds(video.duration);
    seek.setAttribute("aria-valuetext", timecode.textContent);
  }

  // Am Filmende die Bildfläche an den aktuellen Ausschnitt des Hero-Bildes anpassen.
  function finish(ended = false) {
    if (!film.open || closing) return;
    closing = true;
    clearTimeout(startup);
    video.pause();
    const duration = ended ? 1180 : 320;
    if (reduced.matches || !film.animate) {
      film.close();
      return;
    }
    const ease = "cubic-bezier(.36,0,.2,1)";
    const animate = (element, frames, ms) => {
      const animation = element.animate(frames, {duration: ms, easing: ease, fill:"forwards"});
      activeAnimations.push(animation);
      return animation;
    };
    animate(controls, [{opacity:1},{opacity:0}], Math.min(250,duration));
    const box = still.getBoundingClientRect();
    const filmBox = video.getBoundingClientRect();
    if (ended && filmBox.width && still.naturalWidth && Math.abs(box.top) < 30) {
      const [x,y] = getComputedStyle(still).objectPosition.split(" ").map(p => parseFloat(p)/100);
      // Der Full-HD-Ausschnitt beginnt bei Zeile 162 des auf 1920 × 1440 skalierten Frames.
      const imageRatio = still.naturalHeight / still.naturalWidth;
      const width = Math.max(box.width, box.height / imageRatio);
      const scale = width / filmBox.width;
      const cropTop = (width * filmBox.height / filmBox.width - width * imageRatio) * .45;
      const dx = box.x - filmBox.x + (box.width - width) * x;
      const dy = box.y - filmBox.y + (box.height - width * imageRatio) * y - cropTop;
      const transform = "translate(" + dx + "px," + dy + "px) scale(" + scale + ")";
      animate(video,[{transform:"none",filter:"brightness(1.23)"},{transform,filter:"brightness(1)"}],duration*.62);
    }
    const fade = animate(film, [{opacity:1,offset:ended ? .62 : 0},{opacity:0}], duration);
    fade.effect.updateTiming({easing:"linear"});
    fade.onfinish = () => film.close();
  }
  function onError() {
    clearTimeout(startup);
    if (!film.open || closing) return;
    if (automatic) finish();
    else {
      status.hidden = false;
      playback.disabled = true;
    }
  }
  function playMovie() {
    if (video.error) return onError();
    video.play().catch(reason => {
      if (reason.name === "AbortError") return;
      if (automatic || reason.name === "NotSupportedError") onError();
      else refreshPlay();
    });
  }
  function start(auto) {
    if (film.open || closing) return;
    automatic = auto;
    video.muted = true;
    refreshSound();
    status.hidden = true;
    playback.disabled = false;
    film.showModal();
    film.scrollTop = 0;
    context?.clearRect(0, 0, ambience.width, ambience.height);
    video.currentTime = 0;
    refreshTime();
    if (automatic) startup = setTimeout(() => finish(), 4500);
    playMovie();
  }
  function toggle() {
    if (closing) return;
    clearTimeout(startup);
    if (video.paused) playMovie();
    else video.pause();
  }
  sound.addEventListener("click", () => {
    video.muted = !video.muted;
    refreshSound();
  });
  document.querySelector(".play-intro").addEventListener("click", () => start(false));
  film.querySelector(".skip-film").addEventListener("click", () => finish());
  film.addEventListener("cancel", event => { event.preventDefault(); finish(); });
  film.addEventListener("close", () => {
    clearTimeout(startup);
    cancelAnimationFrame(paintFrame);
    video.pause();
    activeAnimations.forEach(animation => animation.cancel());
    activeAnimations = [];
    closing = false;
  });
  window.addEventListener("pagehide", () => { if (film.open) film.close(); });
  playback.addEventListener("click", toggle);
  video.addEventListener("click", toggle);
  video.addEventListener("play", refreshPlay);
  video.addEventListener("playing", () => {
    clearTimeout(startup);
    cancelAnimationFrame(paintFrame);
    paintFrame = requestAnimationFrame(followFrame);
  });
  video.addEventListener("pause", refreshPlay);
  video.addEventListener("ended", () => finish(true));
  video.addEventListener("loadedmetadata",refreshTime);
  video.addEventListener("timeupdate",refreshTime);
  video.addEventListener("loadeddata",paint);
  video.addEventListener("seeked",paint);
  video.addEventListener("volumechange",refreshSound);
  video.addEventListener("error",onError);
  video.querySelector("source").addEventListener("error",onError);
  seek.addEventListener("input", () => {
    if (!Number.isFinite(video.duration)) return;
    video.pause();
    video.currentTime = Number(seek.value);
    refreshTime();
  });
  if (root.classList.contains("intro-pending") && window.scrollY < 10 && film.showModal) start(true);
  root.classList.remove("intro-pending");

  const gallery = document.getElementById("lightbox");
  gallery.querySelector(".close").addEventListener("click", () => gallery.close());
  gallery.addEventListener("click", event => {
    if (event.target === gallery) gallery.close();
  });
  const photo = gallery.querySelector("img");
  const thumbs = [...document.querySelectorAll(".gallery-thumb")];
  let index = 0;
  function show(next) {
    index = (next + thumbs.length) % thumbs.length;
    const thumb = thumbs[index];
    photo.src = thumb.dataset.full;
    photo.alt = thumb.querySelector("img").alt;
    gallery.querySelector("figcaption").textContent = thumb.dataset.caption;
    gallery.querySelector(".gallery-controls span").textContent = (index+1) + " / " + thumbs.length;
  }
  thumbs.forEach((thumb,i) => thumb.addEventListener("click", () => {
    show(i);
    gallery.showModal();
  }));
  gallery.querySelectorAll("[data-move]").forEach(button => {
    button.addEventListener("click", () => show(index + Number(button.dataset.move)));
  });
  gallery.addEventListener("keydown", event => {
    if (event.key === "ArrowRight") show(index + 1);
    if (event.key === "ArrowLeft") show(index - 1);
  });
}

function initMobileNav() {
  const toggleBtn = document.querySelector(".menu-toggle");
  const drawer = document.getElementById("mobile-menu");
  if (!toggleBtn || !drawer) return;

  const setOpen = (isOpen) => {
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
    drawer.hidden = !isOpen;
    toggleBtn.setAttribute("aria-label", isOpen ? "Menü schließen" : "Menü öffnen");
  };

  toggleBtn.addEventListener("click", () => {
    const currentlyOpen = toggleBtn.getAttribute("aria-expanded") === "true";
    setOpen(!currentlyOpen);
  });

  window.matchMedia("(min-width:941px)").addEventListener("change", () => setOpen(false));
  document.addEventListener("click", event => {
    if (!toggleBtn.contains(event.target) && !drawer.hidden) setOpen(false);
  });
  header.addEventListener("focusout", event => {
    if (event.relatedTarget && !header.contains(event.relatedTarget) && !drawer.hidden) setOpen(false);
  });
  drawer.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !drawer.hidden) {
      setOpen(false);
      toggleBtn.focus();
    }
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
      tab.tabIndex = selected ? 0 : -1;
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

  let terrain;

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
    if (terrain?.cols !== wantedCols) {
      terrain = buildTerrain(wantedCols, viewW < 540 ? 22 : 34);
    }
  };

  // Bild und Text am Mittelpunkt des jeweils sichtbaren Lesebereichs ausrichten.
  const stage = canvas.parentElement.parentElement;
  const readingLine = () => {
    const top = header.offsetHeight + (getComputedStyle(container).display === "flex" && getComputedStyle(stage).position === "sticky" ? stage.offsetHeight : 0);
    return top + (innerHeight - top) / 2;
  };
  const center = step => step.getBoundingClientRect().top + step.offsetHeight / 2;
  const computeScrollProgress = () => {
    const y = readingLine();
    const points = [0.07, .403, .719, 1];
    let i = 0;
    while (i < steps.length - 2 && center(steps[i+1]) < y) i++;
    const start = center(steps[i]);
    targetProgress = lerp(points[i], points[i+1], clamp01((y-start) / (center(steps[i+1])-start)));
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
        dot.setAttribute("aria-pressed", String(active));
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
      const t = smoothstep(0.32, 0.56, p);
      meters = Math.round(lerp(0, 2600, t));
      phaseLabel = "KRANABSTIEG · WASSERSÄULE";
    } else if (p < 0.80) {
      const t = smoothstep(0.56, 0.719, p);
      meters = Math.round(lerp(2600, 3920, t));
      phaseLabel = "AOI 01 · EISFISCHNESTER";
    } else {
      const t = smoothstep(0.80, 0.96, p);
      meters = Math.round(lerp(3920, 3935, t));
      phaseLabel = "ZIEL · SCHWARZE RAUCHER";
    }

    const depth = String(meters).padStart(4, "0") + " M";
    if (depthEl && depthEl.textContent !== depth) depthEl.textContent = depth;
    if (phaseEl && phaseEl.textContent !== phaseLabel) phaseEl.textContent = phaseLabel;
    if (coordsEl && coordsEl.textContent !== coordLabel) coordsEl.textContent = coordLabel;
  };

  /* --- Klickbare Dots springen direkt zum jeweiligen Step --- */
  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const idx = Number(dot.getAttribute("data-jump") || 0);
      const targetEl = steps[idx];
      if (!targetEl) return;
      window.scrollBy({top: center(targetEl) - readingLine(), behavior: reducedMotion ? "auto" : "smooth"});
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

  // Wiederverwendbare Konturen in den lokalen Koordinaten von Schiff und Tauchboot.
  const paths = new Map();
  function shape(d, fill, stroke, width = 1) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    const path = paths.get(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    if (stroke) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke(path);
    }
  }

  function disc(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function metal(top, bottom, colors) {
    const grad = ctx.createLinearGradient(0, top, 0, bottom);
    colors.forEach((color, i) => grad.addColorStop(i / (colors.length - 1), color));
    return grad;
  }

  function deckLight(x, y, size) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, size);
    glow.addColorStop(0, "#ffdaa0dd");
    glow.addColorStop(1, "#ffae4100");
    disc(x, y, size, glow);
    disc(x, y, 1.15, "#fff8d5");
  }

  function drawPolarstern(t, tipX, tipY) {
    ctx.lineJoin = ctx.lineCap = "round";
    const rail = "#adc3d2";
    const navy = "#14263a";
    const white = metal(-63, -16, ["#fff4dd", "#d9dce0", "#8496a8"]);
    // Durchgehendes Schanzkleid mit erhöhtem Vorschiff und flachem Arbeitsdeck.
    shape("M-154 -32 Q-126 -30 -93 -30 L-82 -23 H21 L28 -16 H118 L112 10 H-122 Q-145 0 -154 -32Z",
      metal(-32, 8, ["#34485d", "#142b42", "#081626"]), "#72879b", .85);
    shape("M-138 -2 H115 L112 9 H-123Z", "#a53d34");
    shape("M-153 -31 L-94 -29 L-82 -22 H21 L28 -15 H117", null, "#e0d1b3", 1.3);
    shape("M-149 -32 V-38 L-95 -36 V-30 M-137 -37 V-31 M-122 -37 V-30 M-108 -36 V-30 M-127 -31 L-126 -58 M-132 -49 H-121", null, rail, .8);
    disc(-126,-58,1.2,"#ffcf76");
    disc(-140,-23,2.4,"#081525");
    ctx.font = "bold 7px Arial, sans-serif";
    ctx.fillStyle = "#ece6d2";
    ctx.textAlign = "left";
    ctx.fillText("POLARSTERN", -126, -15);
    for (let x = -67; x < 111; x += 10) disc(x,-10,1.25,navy);

    // Deckshaus, achteres Labor und zurückgesetzter Schornstein.
    shape("M-97 -30 L-93 -55 H-58 V-48 H-16 V-41 H10 V-32 H21 V-23 H-82 L-93 -30Z", white);
    shape("M-39 -48 L-36 -72 H-19 L-16 -41 H-18 V-48Z", "#b74738");
    shape("M-37 -68 L-36 -75 H-19 L-18 -68Z M-34 -75 V-79 H-30 V-75 M-26 -75 V-79 H-22 V-75", navy);
    disc(-28,-58,4.2,"#e7e5d7");
    shape("M-28 -61 V-55 M-31 -58 H-25", null, "#4785a7", 1.5);
    shape("M-92 -55 L-97 -64 H-55 L-52 -55Z", white, rail, .7);
    shape("M-99 -64 H-53 M-95 -54 H-55 M-91 -46 H-17 M-91 -37 H10",null,"#5d7183",1.3);
    for (let i=0; i<7; i++) {
      ctx.fillStyle = i % 3 ? "#734e36" : "#182b40";
      ctx.fillRect(-93 + i*5.7,-62,4.5,5);
      ctx.fillStyle = "#ffda8b";
      ctx.fillRect(-93 + i*5.7,-62,4.5,1.8);
    }
    for (let row=0; row<3; row++) {
      for (let i=0; i<[5,9,12][row]; i++) {
        ctx.fillStyle = (i + row) % 4 === 1 ? "#ffe0a2" : navy;
        ctx.fillRect(-87 + i*8,-52 + row*9,2.8,3.8);
      }
    }
    shape("M-80 -64 L-75 -94 L-70 -64 M-75 -94 V-102 M-85 -84 H-65 M-82 -75 H-67 M-80 -65 L-72 -76 L-77 -84 M-57 -64 V-69 M-91 -64 V-75", null, rail, 1.15);
    shape("M-82 -86 H-68 M-79 -94 H-71", null, "#e5e3d6", 2);
    disc(-57,-73,5,metal(-78,-68,["#ffffff","#879eb4"]));
    disc(-75,-102,1.6,"rgba(255,87,68," + (.7+.3*Math.cos(t*3)) + ")");
    shape("M-10 -27 V-38 H8 V-27",null,navy,1.3);
    shape("M-14 -32 L-8 -36 H4 L11 -32 L7 -28 H-10Z","#f57f39", "#883b23");
    shape("M-8 -33 H5",null,"#ffe4b2",1.8);
    shape("M29 -16 V-29 H50 V-16Z","#435a70",rail,.7);
    shape("M33 -27 V-18 M38 -27 V-18 M43 -27 V-18 M47 -27 V-18",null,navy);
    shape("M72 -16 V-22 H116 V-16 M84 -22 V-16 M96 -22 V-16 M108 -22 V-16",null,rail,.8);
    for (const [x,y] of [[-94,-64],[-60,-64],[-55,-45],[-19,-45],[18,-31],[49,-28]]) deckLight(x,y,10);

    // Teleskoparm mit festem Fuß und verschiebbarer Seilrolle.
    shape("M54 -16 V-27 H72 V-16Z","#80382c", "#e88e65");
    shape("M62 -27 L74 -81 L83 -80 L69 -27Z","#bf4530","#ff946a",1.3);
    shape("M56 -27 L72 -66 M66 -36 L78 -70",null,"#c0cbd0",2.3);
    shape("M75 -84 H103 V-76 H75Z","#ce5036","#ffa16b");
    ctx.fillStyle="#f1af69";
    ctx.fillRect(103,tipY-2.4,tipX-103,4.8);
    for (const [x,y] of [[64,-27],[78,-80],[tipX,tipY]]) {
      disc(x,y,4.1,"#e88559");
      disc(x,y,2.4,navy);
      disc(x,y,.95,rail);
    }
  }

  /* --- Polarstern, Meer & Kran (Hintergrundebene, Obsidian-/Gold-Editorial-Stil) --- */
  const drawSurfaceAndShip = (p, t) => {
    const surfaceFade = 1 - smoothstep(0.32, 0.56, p);
    const waterExitY = smoothstep(0.34, 0.58, p) * viewH * 0.78;
    const surfaceY = viewH * 0.47 - waterExitY;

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
    const waterTopColor = "rgb(8," + Math.round(34 - deepMix * 23) + "," + Math.round(54 - deepMix * 36) + ")";
    const waterGrad = ctx.createLinearGradient(0, Math.max(0, surfaceY), 0, viewH);
    waterGrad.addColorStop(0, waterTopColor);
    waterGrad.addColorStop(1, "#05070b");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, Math.max(0, surfaceY), viewW, viewH - Math.max(0, surfaceY));

    // 3. Animierte Polarmeer-Wellen + FS Polarstern + Heckkran
    const craneExtend = smoothstep(0.08, 0.22, p);
    const lowerRatio = smoothstep(0.22, 0.42, p);

    const shipScale = Math.min(viewW / 395, viewH / 330, 1.85);
    const shipX = viewW * .47 + smoothMouseX * 5;
    const shipBobY = Math.sin(t * 1.1) * 1.6 * shipScale * surfaceFade;
    const shipRot = Math.cos(t * 0.9) * 0.011 * surfaceFade;

    const tipX = 109 + craneExtend * 50;
    const tipY = -80;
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

      drawPolarstern(t, tipX, tipY);
      ctx.restore();

      // Mehrschichtige Polarmeer-Wellen & warme Lichtspiegelung auf dem Wasser
      for (let layer = 0; layer < 3; layer += 1) {
        const amp = (layer === 0 ? 2.1 : 1.6) * shipScale;
        const freq = layer === 0 ? 0.015 : layer === 1 ? 0.023 : 0.032;
        const speed = layer === 0 ? 1.35 : layer === 1 ? -1.75 : 2.1;
        const yOff = layer * 4 * shipScale;

        ctx.beginPath();
        ctx.moveTo(0, viewH);
        for (let x = 0; x <= viewW + 10; x += 10) {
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
        for (let x = 0; x <= viewW + 10; x += 10) {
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
        if (layer === 2) {
          ctx.save();
          ctx.strokeStyle = `rgba(246, 199, 136, ${0.48 * surfaceFade})`;
          ctx.lineWidth = 1.1;
          for (let r = 0; r < 5; r += 1) {
            const ry = surfaceY + (10 + r * 3) * shipScale;
            const rw = (22 - r * 3 + 6 * Math.sin(t * 2 + r * 3)) * shipScale;
            const rx = shipX - 72 * shipScale + Math.sin(t * 2.1 + r * 1.4) * 8;
            ctx.beginPath();
            ctx.moveTo(rx - rw * 0.5, ry);
            ctx.lineTo(rx + rw * 0.5, ry);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }

    // Gebrochenes Licht unter der Wasseroberfläche.
    const light = 1 - smoothstep(.32, .62, p);
    if (light > 0) {
      ctx.save();
      ctx.translate(0, surfaceY);
      ctx.scale(viewW, viewH - surfaceY);
      for (let i = 0; i < 7; i++) {
        const x = .18 * i + .03 * Math.sin(t * .45 + i * 7);
        const drift = -.23 + .055 * Math.cos(t * .5 + i);
        ctx.save();
        ctx.transform(.06 + .035 * Math.sin(i * 5), 0, drift, 1, x, 0);
        const ray = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        ray.addColorStop(0, "rgba(110,220,255,.16)");
        ray.addColorStop(1, "rgba(40,150,210,0)");
        ctx.fillStyle = ray;
        ctx.globalAlpha = light;
        ctx.fillRect(-1, 0, 2, 1);
        ctx.restore();
      }
      ctx.restore();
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

  // Drei Sonarimpulse locken für kurze Zeit eine Leuchtqualle an.
  const sonar = container.querySelector(".sonar");
  const status = container.querySelector(".sonar-status");
  let hits = 0;
  let pingTime = -Infinity;
  let jellyTime = -Infinity;
  let clearStatus;
  sonar.addEventListener("click", () => {
    pingTime = timeSec;
    if (reducedMotion) jellyTime = -Infinity;
    hits = (hits + 1) % 3;
    if (!hits) jellyTime = timeSec;
    status.textContent = hits ? "Echo " + hits + " / 3" : "Leuchtqualle entdeckt!";
    clearTimeout(clearStatus);
    clearStatus = setTimeout(() => {
      status.textContent = "";
      if (reducedMotion) {
        jellyTime = -Infinity;
        render(performance.now());
      }
    }, hits ? 2400 : 6500);
    if (reducedMotion) render(performance.now());
  });

  function drawSonar(x, y, t) {
    const age = t - pingTime;
    if (!reducedMotion && age < 1.6) {
      ctx.save();
      ctx.strokeStyle = "#94ecff";
      for (const delay of [0, .22, .44]) {
        const u = (age - delay) / 1.16;
        if (u < 0 || u > 1) continue;
        ctx.globalAlpha = .8 * (1 - u) ** 2;
        ctx.beginPath();
        ctx.arc(x, y, 12 + u * Math.max(viewW, viewH) * .75, 0, 2 * Math.PI);
        ctx.stroke();
      }
      ctx.restore();
    }

    const life = reducedMotion && Number.isFinite(jellyTime) ? .45 : (t - jellyTime) / 7;
    if (life >= 1) return;
    const beat = t * 3.8;
    const size = Math.min(1.35, viewH / 350, viewW / 350);
    ctx.save();
    ctx.globalAlpha = smoothstep(0, .12, life) * (1 - smoothstep(.8, 1, life));
    ctx.translate(viewW * (.84 - .17 * life), viewH * (.66 - .34 * life) + Math.sin(beat) * 3);
    ctx.scale(size, size);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 58);
    glow.addColorStop(0, "#62faff88");
    glow.addColorStop(1, "#27bbff00");
    ctx.fillStyle = glow;
    ctx.fillRect(-58, -58, 116, 116);
    ctx.strokeStyle = "#a0ffffbb";
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 5, 0);
      for (let j = 1; j <= 14; j++) {
        const sway = Math.sin(beat - j * .55 + i) * j * .55;
        ctx.lineTo(i * 5 + sway, j * (4 - Math.abs(i) * .56));
      }
      ctx.stroke();
    }
    const pulse = 1 + .13 * Math.sin(beat);
    ctx.scale(pulse, 1 / pulse);
    const bell = ctx.createLinearGradient(0, -23, 0, 5);
    bell.addColorStop(0, "#e4ffff");
    bell.addColorStop(.6, "#5aedff88");
    bell.addColorStop(1, "#ac9bffcc");
    ctx.fillStyle = bell;
    ctx.beginPath();
    ctx.ellipse(0, 0, 23, 22, 0, Math.PI, 2 * Math.PI);
    ctx.bezierCurveTo(16, 8, -16, 8, -23, 0);
    ctx.fill();
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.quadraticCurveTo(side * 13, -16, side * 11, 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* --- Forschungstauchboot (immer IM VORDERGRUND vor Wasser & 3D-Relief sichtbar) --- */
  const drawSubmersible = (p, t, surf, bathy) => {
    const subScale = lerp(
      surf.shipScale * .77,
      Math.min(viewW / 300, viewH / 245, 1.55),
      smoothstep(0.34, 0.62, p)
    );

    // 1. Phase Deck -> Wasser (hängt am Kranseil und taucht ab)
    const subLiftStartY = surf.craneTipY + 36 * surf.shipScale;
    const subMidWaterY = lerp(surf.surfaceY + 48, viewH * 0.48, smoothstep(0.28, 0.54, p));
    const waterX = lerp(surf.sternHookWorldX, viewW * .65, smoothstep(.38, .56, p));
    const waterY = lerp(subLiftStartY, subMidWaterY, surf.lowerRatio);

    // 2. Phase Tiefsee-Flug vor der 3D-Bathymetrie (AOI 01 -> Ziel Schwarze Raucher)
    let subX = waterX;
    let subY = waterY;
    let tilt = lerp(0.0, 0.13, smoothstep(0.46, 0.56, p));

    if (bathy) {
      const aoiHoverX = Math.max(32 * subScale, bathy.aoiScreen.x - 38 * subScale);
      const aoiHoverY = bathy.aoiScreen.y - 4;
      const tgtHoverX = bathy.tgtScreen.x - 39 * subScale;
      const tgtHoverY = bathy.tgtScreen.y + 8;

      const enterTerrain = smoothstep(0.42, 0.70, p);
      const cruiseToTarget = smoothstep(0.70, 0.97, p);

      const terrainX = lerp(aoiHoverX, tgtHoverX, cruiseToTarget);
      const terrainArcLift = Math.sin(cruiseToTarget * Math.PI) * 26;
      const terrainY = lerp(aoiHoverY, tgtHoverY, cruiseToTarget) - terrainArcLift + Math.sin(t * 1.8) * 2.4;

      subX = lerp(waterX, terrainX, enterTerrain);
      subY = lerp(waterY, terrainY, enterTerrain);
      tilt = lerp(tilt, lerp(0.08, -0.10, cruiseToTarget), enterTerrain);
    }

    // Kranseil exakt bis zur Hebeöse auf dem Turm vor dem Abkoppeln
    const release = smoothstep(.36, .45, p);
    const cableAlpha = surf.surfaceFade * (1 - release);
    if (cableAlpha > 0.02) {
      ctx.save();
      ctx.strokeStyle = `rgba(242, 239, 233, ${0.62 * cableAlpha})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(surf.sternHookWorldX, surf.craneTipY);
      const hookY = lerp(subY - 15 * subScale, surf.craneTipY, release);
      ctx.lineTo(surf.sternHookWorldX, hookY);
      ctx.stroke();
      if (release > 0) disc(surf.sternHookWorldX, hookY, 2 * surf.shipScale, "#ecad66");
      ctx.restore();
    }

    drawSonar(subX, subY, t);
    if (p > .3) {
      ctx.save();
      ctx.strokeStyle = "#b4ecff";
      for (let i = 0; i < 14; i++) {
        const age = (t * .52 + i / 14) % 1;
        const x = subX - (25 + age * 45 + Math.sin(i * 42 + t) * 6) * subScale;
        const y = subY - age * age * 82 * subScale;
        if (y < surf.surfaceY + 4) continue;
        ctx.globalAlpha = smoothstep(.3, .45, p) * (1 - age) * .5;
        ctx.beginPath();
        ctx.arc(x, y, (1 + age * 2 + i % 3 * .4) * subScale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Detailliertes Forschungstauchboot (Triton/Alvin-inspiriert im Obsidian-/Gold-Stil)
    ctx.save();
    ctx.translate(subX, subY);
    ctx.rotate(tilt);
    ctx.scale(subScale, subScale);

    ctx.save();
    ctx.translate(6, -1);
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

    ctx.restore();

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

    // Kufen, Tragrahmen und gekapselter Heckantrieb.
    ctx.lineJoin = ctx.lineCap = "round";
    shape("M-14 7 L-17 14 H18 L22 11 M9 7 L12 14 M-20 14 H-17",null,"#b6cad6",1.9);
    shape("M-25 -5 L-18 -9 H-11 V7 H-25Z","#3f576b","#acc2cc");
    shape("M-27 -7 H-23 V7 H-27Z", "#182d40", "#b6c8cf",1.3);
    shape("M-25 -4 V4",null,"#638297",1.2);
    // Hebeöse genau auf der Seilachse.
    shape("M-6 -9 V-13 H5 V-9", "#51677a", "#d0dbe0");
    disc(0,-15,2.7,"#ffbe56");
    disc(0,-15,1.3,"#122339");
    shape("M-14 -8 V-14",null,"#c0d3d9",1.4);
    disc(-14,-14,1.6,"#ff6953");

    // Gelber Auftriebskörper mit dunklem Batteriekasten.
    shape("M-22 -3 Q-19 -11 -8 -11 H12 Q21 -10 21 0 Q21 9 10 10 H-10 Q-22 8 -22 -3Z",
      "#efb34f", "#ffcf80",.8);
    shape("M-21 2 H8 L13 9 H-10 Q-19 8 -21 2Z","#192f43");
    shape("M-15 -6 H-3 M-15 -3 H-3",null,"#79451e",1.3);
    shape("M-18 2 H3",null,"#e8e5ce",1);
    // Seitentriebwerk
    disc(-9,4,4.7,"#a4bac4");
    disc(-9,4,3.5,"#102537");
    ctx.save();
    ctx.translate(-9,4);
    ctx.rotate(t * 4 * smoothstep(.3,.48,p));
    shape("M0 -2.6 V2.6 M-2.6 0 H2.6",null,"#6a93a9",1.4);
    ctx.restore();
    // Flaches, in den Rumpf eingelassenes Bullauge.
    disc(11,0,8,"#142b40");
    disc(11,0,6.6,"#b2c9d1");
    disc(11,0,5.5,"#285572");
    shape("M7.5 -1.5 Q8.5 -4 11 -4", null, "#9ac9d9",1);
    shape("M15 -9 L19 -10 L22 -7 L19 -5Z", "#466076","#d2e7ec",.8);
    disc(21,-7,1.75,"#edffff");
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
      centerY: lerp(1.12, 0.64, terrainAlpha) - targetZoom * (compact ? -0.09 : 0.03),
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
    const aoiAlpha = smoothstep(0.58, 0.72, p) * (1 - smoothstep(.75, .83, p));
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
  let visible = false;
  let frame;
  const render = (nowMs) => {
    if (!visible) return;
    const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
    lastFrameMs = nowMs;
    timeSec += reducedMotion ? 0 : dt;

    computeScrollProgress();
    if (reducedMotion) {
      progress = targetProgress;
    } else {
      progress += (targetProgress - progress) * (1 - Math.exp(-7 * dt));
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

    // Wenn die Kamera abtaucht, läuft das Schiff hinter der Telemetrie aus.
    if (progress > .32 && progress < .56) {
      const shade = ctx.createLinearGradient(0, 0, 0, viewW < 470 ? 45 : 76);
      shade.addColorStop(0, "#050c16");
      shade.addColorStop(.55, "#050c16e6");
      shade.addColorStop(1, "#050c1600");
      ctx.fillStyle = shade;
      ctx.globalAlpha = smoothstep(.32, .39, progress) * (1 - smoothstep(.46, .56, progress));
      ctx.fillRect(0, 0, viewW, 76);
      ctx.globalAlpha = 1;
    }

    if (!reducedMotion) {
      frame = requestAnimationFrame(render);
    }
  };

  resize();
  window.addEventListener("resize", () => {
    resize();
    if (reducedMotion) render(performance.now());
  });

  if (reducedMotion) {
    window.addEventListener("scroll", () => render(performance.now()), { passive: true });
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(frame);
    if (visible) {
      computeScrollProgress();
      progress = targetProgress;
      render(performance.now());
    }
  }, {rootMargin: "160px"});
  observer.observe(canvas);
}
