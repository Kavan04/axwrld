import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

/*
 * Space behind the globe: a star field on a canvas and a handful of planets that are food.
 * Nothing here moves by itself. It moves with the camera: turning the globe slides the
 * stars and planets at different depths (parallax), zooming pushes them outward, and a fast
 * spin streaks the stars. GlobeWorld calls update(camera) on every camera move.
 */

const HOME_LNG = 12;
const HOME_LAT = 22;
const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const mod = (value, size) => ((value % size) + size) % size;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/* ---------- The planets: light comes from the top left ---------- */

function Shade({ id, cx = "32%", cy = "28%" }) {
  return (
    <radialGradient id={id} cx={cx} cy={cy} r="80%">
      <stop offset="0.5" stopColor="#0b0620" stopOpacity="0" />
      <stop offset="1" stopColor="#0b0620" stopOpacity="0.62" />
    </radialGradient>
  );
}

const calyx = (() => {
  const points = [];
  for (let k = 0; k < 5; k += 1) {
    const tip = ((-90 + k * 72) * Math.PI) / 180;
    const notch = ((-90 + k * 72 + 36) * Math.PI) / 180;
    points.push(`${60 + 19 * Math.cos(tip)},${20 + 9 * Math.sin(tip)}`);
    points.push(`${60 + 5 * Math.cos(notch)},${20 + 3 * Math.sin(notch)}`);
  }
  return points.join(" ");
})();

function Tomato() {
  return (
    <svg viewBox="0 0 120 120">
      <defs>
        <radialGradient id="sp-tomato" cx="36%" cy="32%" r="70%">
          <stop offset="0" stopColor="#ff9a7a" />
          <stop offset="0.45" stopColor="#f0452a" />
          <stop offset="1" stopColor="#8c1406" />
        </radialGradient>
        <Shade id="sp-tomato-shade" />
      </defs>
      <ellipse cx="60" cy="66" rx="52" ry="48" fill="url(#sp-tomato)" />
      <g fill="none" stroke="#7a1206" strokeLinecap="round">
        <path d="M60 22 C 44 44, 42 90, 56 113" strokeWidth="3" opacity="0.22" />
        <path d="M60 22 C 76 44, 78 90, 64 113" strokeWidth="3" opacity="0.22" />
        <path d="M60 22 C 28 36, 14 78, 30 104" strokeWidth="2.5" opacity="0.14" />
        <path d="M60 22 C 92 36, 106 78, 90 104" strokeWidth="2.5" opacity="0.14" />
      </g>
      <ellipse cx="60" cy="66" rx="52" ry="48" fill="url(#sp-tomato-shade)" />
      <ellipse cx="38" cy="44" rx="13" ry="7" fill="#fff" opacity="0.38" transform="rotate(-38 38 44)" />
      <polygon points={calyx} fill="#3c9a3f" stroke="#256b29" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M60 20 q2 -10 9 -13" fill="none" stroke="#256b29" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

const DIMPLES = [
  [80, 50], [96, 44], [112, 52], [72, 66], [90, 62], [108, 70], [122, 60], [84, 82], [102, 86], [118, 80], [94, 100], [76, 94],
];

function Citrus() {
  return (
    <svg viewBox="0 0 200 140">
      <defs>
        <radialGradient id="sp-citrus" cx="36%" cy="30%" r="72%">
          <stop offset="0" stopColor="#ffd27a" />
          <stop offset="0.5" stopColor="#f58a17" />
          <stop offset="1" stopColor="#9c4304" />
        </radialGradient>
        <linearGradient id="sp-ring" x1="0" x2="1">
          <stop offset="0" stopColor="#fff6c2" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#ffe066" />
          <stop offset="1" stopColor="#fff6c2" stopOpacity="0.5" />
        </linearGradient>
        <Shade id="sp-citrus-shade" />
      </defs>
      <g transform="rotate(-16 100 70)">
        <ellipse cx="100" cy="70" rx="92" ry="20" fill="none" stroke="url(#sp-ring)" strokeWidth="10" opacity="0.75" />
      </g>
      <circle cx="100" cy="70" r="44" fill="url(#sp-citrus)" />
      <g fill="#7a3302" opacity="0.16">
        {DIMPLES.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />
        ))}
      </g>
      <circle cx="100" cy="70" r="44" fill="url(#sp-citrus-shade)" />
      <ellipse cx="84" cy="50" rx="11" ry="6" fill="#fff" opacity="0.35" transform="rotate(-35 84 50)" />
      <g transform="rotate(-16 100 70)" fill="none">
        <path d="M8 70 A92 20 0 0 0 192 70" stroke="url(#sp-ring)" strokeWidth="10" />
        <path d="M8 70 A92 20 0 0 0 192 70" stroke="#f2a81d" strokeWidth="2" strokeDasharray="2 10" />
      </g>
    </svg>
  );
}

function Dumpling() {
  return (
    <svg viewBox="0 0 120 110">
      <defs>
        <radialGradient id="sp-momo" cx="38%" cy="30%" r="78%">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="0.55" stopColor="#efd7ad" />
          <stop offset="1" stopColor="#a9834f" />
        </radialGradient>
        <Shade id="sp-momo-shade" cy="20%" />
      </defs>
      <path d="M12 80 C 8 50, 38 22, 60 18 C 82 22, 112 50, 108 80 C 102 100, 18 100, 12 80 Z" fill="url(#sp-momo)" />
      <g fill="none" stroke="#a37a44" strokeLinecap="round" strokeWidth="2.4" opacity="0.5">
        <path d="M60 20 C 48 32, 34 48, 26 70" />
        <path d="M60 20 C 54 36, 46 54, 44 78" />
        <path d="M60 20 C 66 36, 74 54, 76 78" />
        <path d="M60 20 C 72 32, 86 48, 94 70" />
      </g>
      <path d="M12 80 C 8 50, 38 22, 60 18 C 82 22, 112 50, 108 80 C 102 100, 18 100, 12 80 Z" fill="url(#sp-momo-shade)" />
      <ellipse cx="60" cy="18" rx="8" ry="5" fill="#f6e3c0" stroke="#b08a55" strokeWidth="1.5" />
      <ellipse cx="38" cy="48" rx="10" ry="5" fill="#fff" opacity="0.5" transform="rotate(-40 38 48)" />
    </svg>
  );
}

function Watermelon() {
  return (
    <svg viewBox="0 0 100 100">
      <defs>
        <radialGradient id="sp-melon" cx="36%" cy="30%" r="72%">
          <stop offset="0" stopColor="#a6e08f" />
          <stop offset="0.5" stopColor="#3f9d4a" />
          <stop offset="1" stopColor="#174d22" />
        </radialGradient>
        <clipPath id="sp-melon-clip">
          <circle cx="50" cy="50" r="44" />
        </clipPath>
        <Shade id="sp-melon-shade" />
      </defs>
      <circle cx="50" cy="50" r="44" fill="url(#sp-melon)" />
      <g clipPath="url(#sp-melon-clip)" fill="none" stroke="#1d5a26" strokeWidth="6" opacity="0.7" strokeLinecap="round">
        {[14, 30, 46, 62, 78, 94].map((x) => (
          <path key={x} d={`M${x} 2 C ${x - 9} 28, ${x + 9} 62, ${x - 3} 98`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="44" fill="url(#sp-melon-shade)" />
      <ellipse cx="34" cy="30" rx="10" ry="5" fill="#fff" opacity="0.35" transform="rotate(-40 34 30)" />
    </svg>
  );
}

function Blueberry() {
  return (
    <svg viewBox="0 0 60 60">
      <defs>
        <radialGradient id="sp-berry" cx="36%" cy="30%" r="72%">
          <stop offset="0" stopColor="#a4adff" />
          <stop offset="0.5" stopColor="#4b50c4" />
          <stop offset="1" stopColor="#1c1c5e" />
        </radialGradient>
      </defs>
      <circle cx="30" cy="31" r="26" fill="url(#sp-berry)" />
      <path d="M38 10 l2 4 4 -1 -2 4 3 3 -4 1 0 4 -3 -3 -3 3 0 -4 -4 -1 3 -3 -2 -4 4 1 z" fill="#1c1a4d" opacity="0.85" />
      <ellipse cx="21" cy="21" rx="6" ry="3.5" fill="#fff" opacity="0.4" transform="rotate(-38 21 21)" />
    </svg>
  );
}

function ChiliComet() {
  return (
    <svg viewBox="0 0 200 90">
      <defs>
        <linearGradient id="sp-tail" x1="1" x2="0" y1="0.5" y2="0">
          <stop offset="0" stopColor="#ffcf5a" stopOpacity="0.85" />
          <stop offset="0.5" stopColor="#ff7a3c" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ff7a3c" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sp-chili" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ff6a4a" />
          <stop offset="0.6" stopColor="#d9230f" />
          <stop offset="1" stopColor="#8a1004" />
        </linearGradient>
      </defs>
      <path d="M146 32 C 106 22, 52 10, 2 4 C 50 22, 104 42, 146 52 Z" fill="url(#sp-tail)" />
      <g fill="#ffe7a3">
        <circle cx="96" cy="26" r="1.6" opacity="0.9" />
        <circle cx="64" cy="16" r="1.2" opacity="0.7" />
        <circle cx="118" cy="40" r="1.3" opacity="0.8" />
        <circle cx="36" cy="10" r="1" opacity="0.5" />
      </g>
      <path d="M140 30 C 162 24, 184 36, 191 58 C 195 72, 191 83, 185 87 C 182 71, 170 57, 151 53 C 140 51, 133 37, 140 30 Z" fill="url(#sp-chili)" />
      <path d="M150 34 C 166 34, 180 44, 186 58" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
      <path d="M137 30 C 142 22, 151 23, 153 31 C 147 34, 141 34, 137 30 Z" fill="#4caf50" />
      <path d="M141 27 C 136 21, 134 15, 138 9" fill="none" stroke="#2f7d32" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

function Plum() {
  return (
    <svg viewBox="0 0 100 100">
      <defs>
        <radialGradient id="sp-plum" cx="36%" cy="30%" r="72%">
          <stop offset="0" stopColor="#c59bff" />
          <stop offset="0.5" stopColor="#6b3fd4" />
          <stop offset="1" stopColor="#24105e" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="52" r="46" fill="url(#sp-plum)" />
      <path d="M50 8 C 40 30, 40 70, 52 98" fill="none" stroke="#2a1270" strokeWidth="2" opacity="0.35" />
      <ellipse cx="32" cy="30" rx="11" ry="6" fill="#fff" opacity="0.3" transform="rotate(-40 32 30)" />
    </svg>
  );
}

/*
 * Where each planet sits, around the globe: angle (degrees, clockwise from the right) and distance in
 * globe radii, its size in globe radii, its height as a share of its width, and its depth (how far it
 * slides when the globe turns: nearer things slide more).
 */
const PLANETS = [
  { id: "citrus", Art: Citrus, angle: -38, dist: 1.6, size: 0.62, ratio: 0.7, depth: 0.5 },
  { id: "tomato", Art: Tomato, angle: 38, dist: 1.5, size: 0.36, ratio: 1, depth: 0.7 },
  { id: "dumpling", Art: Dumpling, angle: -142, dist: 1.5, size: 0.3, ratio: 110 / 120, depth: 0.6 },
  { id: "watermelon", Art: Watermelon, angle: 148, dist: 1.5, size: 0.22, ratio: 1, depth: 0.4 },
  { id: "blueberry", Art: Blueberry, angle: 96, dist: 1.24, size: 0.1, ratio: 1, depth: 0.3 },
  { id: "chili", Art: ChiliComet, angle: -84, dist: 1.3, size: 0.44, ratio: 0.45, depth: 0.85 },
  { id: "plum", Art: Plum, angle: 178, dist: 2.2, size: 0.9, ratio: 1, depth: 0.25 },
];

/* ---------- Stars ---------- */

const STAR_COLORS = ["255,255,255", "255,255,255", "255,255,255", "255,226,184", "207,224,255"];

function makeStars(width, height) {
  const count = Math.min(900, Math.round((width * height) / 1700));
  // A seeded generator, so the sky is the same on every visit.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    const layer = random();
    const depth = layer < 0.7 ? 0.12 : layer < 0.93 ? 0.3 : 0.55;
    stars.push({
      x: random() * (width + 200),
      y: random() * (height + 200),
      depth,
      r: depth === 0.12 ? 0.45 + random() * 0.45 : depth === 0.3 ? 0.7 + random() * 0.6 : 1.1 + random() * 0.7,
      alpha: 0.3 + random() * 0.7,
      color: STAR_COLORS[Math.floor(random() * STAR_COLORS.length)],
    });
  }
  return stars;
}

const SpaceBackdrop = forwardRef(function SpaceBackdrop(_props, ref) {
  const canvasRef = useRef(null);
  const planetRefs = useRef({});
  const state = useRef({
    width: 0,
    height: 0,
    dpr: 1,
    stars: [],
    camera: null,
    lastLng: null,
    turned: 0, // degrees turned since load, never wrapped, so a full turn slides smoothly
    offsetX: 0,
    velocity: 0, // px per ms at depth 1, smoothed
    lastTime: 0,
    frame: 0,
  });

  const draw = (now) => {
    const s = state.current;
    s.frame = 0;
    const canvas = canvasRef.current;
    if (!canvas || !s.camera) return;
    const { width: W, height: H } = s;
    const { lat, zoom, padding, homeZoom, radius } = s.camera;

    const offsetX = -(s.turned / 360) * W * 1.15;
    const offsetY = ((lat - HOME_LAT) / 180) * H * 0.6;
    const dt = Math.max(1, now - (s.lastTime || now - 16));
    const instant = (offsetX - s.offsetX) / dt;
    s.velocity += (instant - s.velocity) * Math.min(1, dt / 60);
    s.offsetX = offsetX;
    s.lastTime = now;
    const zoomIn = clamp(zoom - homeZoom, -1, 3);
    const streaky = !reduceMotion();

    // The globe's centre on screen: the middle of the part the sheet leaves free.
    const cx = padding.left + (W - padding.left - padding.right) / 2;
    const cy = padding.top + (H - padding.top - padding.bottom) / 2;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = "round";
    for (const star of s.stars) {
      const grow = 1 + zoomIn * 0.07 * star.depth;
      const x = (mod(star.x + offsetX * star.depth, W + 200) - 100 - cx) * grow + cx;
      const y = (mod(star.y + offsetY * star.depth, H + 200) - 100 - cy) * grow + cy;
      const streak = streaky ? clamp(s.velocity * star.depth * 28, -90, 90) : 0;
      if (Math.abs(streak) > 1) {
        ctx.strokeStyle = `rgba(${star.color},${star.alpha * 0.8})`;
        ctx.lineWidth = star.r * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - streak, y);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(${star.color},${star.alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // On a narrow screen, tuck the planets in so they stay in view.
    const squeezeX = clamp((W / 2 - 16) / (1.7 * radius), 0.45, 1);
    const squeezeY = clamp((H / 2 - 16) / (1.7 * radius), 0.6, 1);
    for (const planet of PLANETS) {
      const el = planetRefs.current[planet.id];
      if (!el) continue;
      const size = planet.size * radius;
      const angle = (planet.angle * Math.PI) / 180;
      const baseX = cx + Math.cos(angle) * planet.dist * radius * squeezeX;
      const baseY = cy + Math.sin(angle) * planet.dist * radius * squeezeY;
      const span = W + size * 2;
      const x = mod(baseX + offsetX * planet.depth + size, span) - size;
      const y = baseY + offsetY * planet.depth;
      const grow = 1 + zoomIn * 0.12 * planet.depth;
      el.style.width = `${size}px`;
      el.style.height = `${size * planet.ratio}px`;
      el.style.transform = `translate3d(${(x - cx) * grow + cx - size / 2}px, ${(y - cy) * grow + cy - (size * planet.ratio) / 2}px, 0) scale(${grow})`;
    }

    // Let a streak fade out after the globe stops.
    if (Math.abs(s.velocity) > 0.003) s.frame = requestAnimationFrame(draw);
  };

  const schedule = () => {
    const s = state.current;
    if (!s.frame) s.frame = requestAnimationFrame(draw);
  };

  useImperativeHandle(ref, () => ({
    /** camera: { lng, lat, zoom, padding, homeZoom, radius } */
    update(camera) {
      const s = state.current;
      if (s.lastLng != null) s.turned += mod(camera.lng - s.lastLng + 180, 360) - 180;
      else s.turned = camera.lng - HOME_LNG;
      s.lastLng = camera.lng;
      s.camera = camera;
      schedule();
    },
  }));

  useEffect(() => {
    const resize = () => {
      const s = state.current;
      const canvas = canvasRef.current;
      if (!canvas) return;
      s.width = window.innerWidth;
      s.height = window.innerHeight;
      s.dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(s.width * s.dpr);
      canvas.height = Math.round(s.height * s.dpr);
      s.stars = makeStars(s.width, s.height);
      schedule();
    };
    resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(state.current.frame);
      state.current.frame = 0;
    };
  }, []);

  return (
    <div className="space" aria-hidden="true">
      <canvas ref={canvasRef} className="space-stars" />
      {PLANETS.map(({ id, Art }, index) => (
        <div
          key={id}
          ref={(el) => {
            planetRefs.current[id] = el;
          }}
          className={`planet planet-${id}`}
        >
          <div className="planet-art" style={{ animationDelay: `${200 + index * 90}ms` }}>
            <Art />
          </div>
        </div>
      ))}
    </div>
  );
});

export default SpaceBackdrop;
