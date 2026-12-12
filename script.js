/* ---------- orb: pearlescent sphere + two black wrapping bands, 2D canvas ---------- */
function createOrb(canvas, options = {}) {
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    document.documentElement.classList.add("no-canvas");
    return;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const radiusRatio = options.radius || 0.285;
  const bandScale = options.bandScale || 1;
  const segments = options.segments || 240;
  const frameInterval = 1 / (options.fps || 60);
  const activeWhen = typeof options.activeWhen === "function" ? options.activeWhen : null;

  let W = 0;
  let H = 0;
  let DPR = 1;
  let time = 0;
  let running = !reduceMotion.matches;
  let orbVisible = true;
  let lastFrame = 0;
  let budget = frameInterval;
  let sphereLayer = null;

  /* Bands sit on the sphere surface as two great-circle ribbons at different
     tilts. They only spin — no glow, no nodes, no extra effects. */
  const bands = options.bands || [
    { width: 0.150, tiltX: 0.75, tiltY: 0.15, tiltZ: -0.35, spinSpeed: 0.30, phase: 0.2 },
    { width: 0.140, tiltX: -0.60, tiltY: 0.30, tiltZ: 0.75, spinSpeed: -0.22, phase: 1.7 }
  ];

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, canvas.clientWidth || canvas.getBoundingClientRect().width);
    H = Math.max(1, canvas.clientHeight || canvas.getBoundingClientRect().height);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    sphereLayer = buildSphereLayer();
    if (!running) draw();
  }

  /* the pearl body never changes — paint it once per resize and blit it every frame */
  function buildSphereLayer() {
    const layer = document.createElement("canvas");
    layer.width = Math.round(W * DPR);
    layer.height = Math.round(H * DPR);
    const g = layer.getContext("2d");
    if (!g) return null;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSphere(g, W / 2, H / 2, Math.min(W, H) * radiusRatio);
    return layer;
  }

  function rotX(y, z, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [y * c - z * s, y * s + z * c];
  }
  function rotY(x, z, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [x * c + z * s, -x * s + z * c];
  }
  function rotZ(x, y, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [x * c - y * s, x * s + y * c];
  }

  function drawSphere(g, cx, cy, R) {
    // pearl body: white core, pink shoulder, periwinkle rim
    const body = g.createRadialGradient(
      cx - R * 0.36, cy - R * 0.42, R * 0.04,
      cx, cy, R * 1.02
    );
    body.addColorStop(0, "#ffffff");
    body.addColorStop(0.2, "#fff8fc");
    body.addColorStop(0.42, "#f7ebf7");
    body.addColorStop(0.64, "#e8dcf5");
    body.addColorStop(0.83, "#cfd4f2");
    body.addColorStop(0.94, "#b8c3ec");
    body.addColorStop(1, "#a3b0df");

    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fillStyle = body;
    g.fill();

    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.clip();

    // pink sheen — upper right
    const pink = g.createRadialGradient(
      cx + R * 0.46, cy - R * 0.2, 0,
      cx + R * 0.46, cy - R * 0.2, R * 0.92
    );
    pink.addColorStop(0, "rgba(255, 166, 214, 0.42)");
    pink.addColorStop(0.55, "rgba(255, 176, 220, 0.12)");
    pink.addColorStop(1, "rgba(255, 176, 220, 0)");
    g.fillStyle = pink;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);

    // blue sheen — lower left
    const blue = g.createRadialGradient(
      cx - R * 0.3, cy + R * 0.46, 0,
      cx - R * 0.3, cy + R * 0.46, R * 0.95
    );
    blue.addColorStop(0, "rgba(124, 156, 255, 0.34)");
    blue.addColorStop(0.55, "rgba(128, 158, 255, 0.1)");
    blue.addColorStop(1, "rgba(128, 158, 255, 0)");
    g.fillStyle = blue;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);

    // lower-right form shadow
    const shade = g.createRadialGradient(
      cx + R * 0.34, cy + R * 0.62, 0,
      cx + R * 0.34, cy + R * 0.62, R * 0.9
    );
    shade.addColorStop(0, "rgba(72, 92, 168, 0.18)");
    shade.addColorStop(1, "rgba(72, 92, 168, 0)");
    g.fillStyle = shade;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);

    // specular highlight — upper left
    const spec = g.createRadialGradient(
      cx - R * 0.34, cy - R * 0.44, 0,
      cx - R * 0.34, cy - R * 0.44, R * 0.5
    );
    spec.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    spec.addColorStop(0.35, "rgba(255, 255, 255, 0.38)");
    spec.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = spec;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);

    g.restore();

    // thin rim light
    const rim = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    rim.addColorStop(0, "rgba(255, 255, 255, 0.9)");
    rim.addColorStop(0.45, "rgba(255, 255, 255, 0.16)");
    rim.addColorStop(0.78, "rgba(150, 172, 255, 0.16)");
    rim.addColorStop(1, "rgba(190, 160, 255, 0.5)");
    g.beginPath();
    g.arc(cx, cy, R - 0.6, 0, Math.PI * 2);
    g.strokeStyle = rim;
    g.lineWidth = Math.max(0.75, R * 0.008);
    g.stroke();
  }

  function bandGeometry(def, t, cx, cy, R) {
    const count = segments;
    const w = def.width * bandScale;
    const spin = def.spinSpeed * t + def.phase;
    const tiltX = def.tiltX + Math.sin(t * 0.19) * 0.045;
    const tiltY = def.tiltY;
    const tiltZ = def.tiltZ + Math.cos(t * 0.16) * 0.05;

    const outer = [];
    const inner = [];

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;

      const sample = (s) => {
        let x = Math.cos(angle) * Math.cos(s) * R;
        let y = Math.sin(angle) * Math.cos(s) * R;
        let z = Math.sin(s) * R;
        [y, z] = rotX(y, z, tiltX);
        [x, z] = rotY(x, z, tiltY);
        [x, y] = rotZ(x, y, tiltZ);
        [x, z] = rotY(x, z, spin);
        return { x: cx + x, y: cy + y, z };
      };

      outer.push(sample(w));
      inner.push(sample(-w));
    }

    return { outer, inner, count };
  }

  function clipBandQuad(points) {
    const out = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const aIn = a.z >= 0;
      const bIn = b.z >= 0;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = a.z / (a.z - b.z);
        out.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          z: 0
        });
      }
    }
    return out;
  }

  function drawBandFront(geo, cx, cy, R) {
    const { outer, inner, count } = geo;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    ctx.beginPath();
    let any = false;

    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const quad = clipBandQuad([outer[i], outer[j], inner[j], inner[i]]);
      if (quad.length < 3) continue;

      ctx.moveTo(quad[0].x, quad[0].y);
      for (let k = 1; k < quad.length; k++) {
        ctx.lineTo(quad[k].x, quad[k].y);
      }
      ctx.closePath();
      any = true;
    }

    if (any) {
      ctx.fillStyle = "#0a0a0f";
      ctx.fill();
      ctx.strokeStyle = "#0a0a0f";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    ctx.restore();
  }

  function draw() {
    if (!W || !H) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (sphereLayer) ctx.drawImage(sphereLayer, 0, 0);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    const cx = W / 2;
    const cy = H / 2;
    const R = Math.min(W, H) * radiusRatio;

    bands.forEach((def) => {
      const geo = bandGeometry(def, time, cx, cy, R);
      drawBandFront(geo, cx, cy, R);
    });
  }

  function loop(now) {
    if (!running) return;
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 0;
    lastFrame = now;

    const active = !activeWhen || activeWhen();
    if (!active) {
      budget = frameInterval;
    } else if (orbVisible && !reduceMotion.matches) {
      time += dt;
      budget = Math.min(budget + dt, frameInterval * 2);
      if (budget >= frameInterval) {
        budget = 0;
        draw();
      }
    }

    requestAnimationFrame(loop);
  }

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(canvas);
  resize();
  if (running) requestAnimationFrame(loop);
  else draw();

  reduceMotion.addEventListener("change", (event) => {
    running = !event.matches;
    lastFrame = 0;
    if (running) requestAnimationFrame(loop);
    else draw();
  });

  const visibilityObserver = new IntersectionObserver(([entry]) => {
    orbVisible = entry.isIntersecting;
    if (orbVisible && !running) draw();
  }, { threshold: 0 });
  visibilityObserver.observe(canvas);
}

const isPhone = window.matchMedia("(max-width: 720px)").matches;

createOrb(document.getElementById("orbCanvas"), {
  segments: isPhone ? 200 : 240,
  fps: isPhone ? 30 : 60
});

createOrb(document.getElementById("brandCanvas"), {
  radius: 0.43,
  bandScale: 0.92,
  segments: 120,
  fps: 30,
  activeWhen: () => document.body.classList.contains("orb-docked")
});

/* ---------- reveal on scroll ---------- */
(() => {
  const items = document.querySelectorAll(".reveal");
  if (!items.length) return;

  if (!("IntersectionObserver" in window)) {
    window.__revealReady = true;
    items.forEach((el) => el.classList.add("is-in"));
    return;
  }

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -4% 0px" });

  window.__revealReady = true;
  items.forEach((el) => observer.observe(el));
})();

/* ---------- glass nav docked to the hero orb ---------- */
(() => {
  const orb = document.getElementById("heroOrb");
  const body = document.body;
  if (!orb) return;

  const DOCK_AT = 76;
  let docked = false;
  let ticking = false;

  function update() {
    ticking = false;
    const next = orb.getBoundingClientRect().bottom <= DOCK_AT;
    if (next === docked) return;
    docked = next;
    body.classList.toggle("orb-docked", docked);
  }

  function request() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }

  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  window.addEventListener("load", request);
  update();
})();

/* ---------- design showcase: scroll-scrubbed macOS screen ---------- */
(() => {
  const section = document.querySelector("[data-design-scroll]");
  if (!section) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const chipCount = section.querySelectorAll(".design-chips span").length || 5;
  let ticking = false;
  let disabled = false;

  function setStatic(on) {
    disabled = on;
    section.classList.toggle("is-static", on);
    if (on) {
      section.style.removeProperty("--p");
      section.removeAttribute("data-active");
    }
  }

  function update() {
    ticking = false;
    if (disabled) return;

    const rect = section.getBoundingClientRect();
    const total = section.offsetHeight - window.innerHeight;
    if (total <= 0) {
      section.style.setProperty("--p", "1");
      section.dataset.active = String(chipCount - 1);
      return;
    }

    const raw = -rect.top / total;
    const p = raw < 0 ? 0 : raw > 1 ? 1 : raw;
    section.style.setProperty("--p", p.toFixed(4));

    const active = Math.min(chipCount - 1, Math.floor(p * chipCount));
    if (section.dataset.active !== String(active)) {
      section.dataset.active = String(active);
    }
  }

  function request() {
    if (ticking || disabled) return;
    ticking = true;
    requestAnimationFrame(update);
  }

  function syncMotion() {
    setStatic(reduceMotion.matches);
    request();
  }

  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  window.addEventListener("load", request);
  if (typeof reduceMotion.addEventListener === "function") {
    reduceMotion.addEventListener("change", syncMotion);
  } else if (typeof reduceMotion.addListener === "function") {
    reduceMotion.addListener(syncMotion);
  }

  syncMotion();
})();
