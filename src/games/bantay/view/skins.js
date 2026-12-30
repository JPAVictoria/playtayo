import * as THREE from 'three';

// Painted-in-code textures: gun finishes, uniform camouflage, wear, reticles.

function canvas(size, draw, { color = true, repeat = true } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function random(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Draw something nine times so it wraps round the edges.
const wrapped = (g, n, x, y, f) => {
  for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
    g.save();
    g.translate(x + dx, y + dy);
    f();
    g.restore();
  }
};

function blobs(g, n, colors, r, size, count) {
  for (const c of colors) {
    for (let i = 0; i < count; i++) {
      const pts = Array.from({ length: 11 }, (_, k) => {
        const a = (k / 11) * Math.PI * 2;
        const l = size * (0.45 + r() * 0.75);
        return [Math.cos(a) * l * 1.5, Math.sin(a) * l * 0.8];
      });
      const turn = r() * 0.9 - 0.45;
      wrapped(g, n, r() * n, r() * n, () => {
        g.rotate(turn);
        g.fillStyle = c;
        g.beginPath();
        pts.forEach((p, k) => {
          const q = pts[(k + 1) % pts.length];
          const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          if (k) g.quadraticCurveTo(...p, ...mid);
          else {
            const z = pts[pts.length - 1];
            g.moveTo((p[0] + z[0]) / 2, (p[1] + z[1]) / 2);
            g.quadraticCurveTo(...p, ...mid);
          }
        });
        g.fill();
      });
    }
  }
}

function digital(g, n, colors, r, cell, count) {
  for (const c of colors) {
    g.fillStyle = c;
    for (let i = 0; i < count; i++) {
      let x = Math.floor((r() * n) / cell);
      let y = Math.floor((r() * n) / cell);
      for (let k = 0; k < 26; k++) {
        const w = (1 + Math.floor(r() * 3)) * cell;
        const m = n / cell;
        g.fillRect((((x % m) + m) % m) * cell, (((y % m) + m) % m) * cell, w, cell);
        x += Math.floor(r() * 3) - 1;
        y += Math.floor(r() * 3) - 1;
      }
    }
  }
}

function tiger(g, n, base, dark, r) {
  g.fillStyle = base;
  g.fillRect(0, 0, n, n);
  g.fillStyle = dark;
  for (let i = 0; i < 34; i++) {
    const w = n * (0.14 + r() * 0.3);
    const h = n * (0.012 + r() * 0.028);
    const bend = (r() - 0.5) * n * 0.1;
    wrapped(g, n, r() * n, r() * n, () => {
      g.beginPath();
      g.moveTo(-w / 2, 0);
      g.quadraticCurveTo(0, bend - h, w / 2, 0);
      g.quadraticCurveTo(0, bend + h, -w / 2, 0);
      g.fill();
    });
  }
}

const speckle = (g, n, r, k) => {
  for (let i = 0; i < n * n * 0.02; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * k})` : `rgba(255,255,255,${r() * k})`;
    g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 2);
  }
};

const FINISH = {
  black: { base: '#26282a' }, tan: { base: '#8d7552' }, olive: { base: '#4a5034' },
  jungle: { base: '#5c6238', draw: (g, n, r) => blobs(g, n, ['#2f3b22', '#6b5334', '#191c14'], r, n * 0.1, 11) },
  urban: { base: '#7c8184', draw: (g, n, r) => digital(g, n, ['#4d5357', '#b0b4b4', '#25292c'], r, n / 64, 20) },
  tiger: { base: '#7a5a2c', draw: (g, n, r) => tiger(g, n, '#8a6a34', '#17160f', r) },
  brass: { base: '#b98a3d', metal: 0.95, rough: 0.24 },
};
const made = {};

/** The paint for a gun. */
export function finish(id) {
  if (made[id]) return made[id];
  const f = FINISH[id];
  const map = canvas(512, (g, n) => {
    const r = random(id.length * 977 + 5);
    g.fillStyle = f.base;
    g.fillRect(0, 0, n, n);
    f.draw?.(g, n, r);
    speckle(g, n, r, 0.09);
  });
  made[id] = new THREE.MeshPhysicalMaterial({ map, vertexColors: true, metalness: f.metal ?? 0.35, roughness: f.rough ?? 0.6, roughnessMap: wear(), bumpMap: wear(), bumpScale: 0.1, clearcoat: f.metal ? 0.3 : 0.08, clearcoatRoughness: 0.4, side: THREE.DoubleSide });
  return made[id];
}

/** Fine scratches and handling marks: green is roughness. */
export function wear() {
  made.wear ??= canvas(512, (g, n) => {
    const r = random(77);
    g.fillStyle = 'rgb(205,205,205)';
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 90; i++) {
      const [x, y, s] = [r() * n, r() * n, 20 + r() * 70];
      const k = g.createRadialGradient(x, y, 0, x, y, s);
      const v = r() < 0.5 ? 150 : 250;
      k.addColorStop(0, `rgba(${v},${v},${v},0.35)`);
      k.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = k;
      g.fillRect(x - s, y - s, s * 2, s * 2);
    }
    for (let i = 0; i < 150; i++) {
      g.strokeStyle = `rgba(110,110,110,${0.15 + r() * 0.4})`;
      g.lineWidth = 0.5 + r();
      const [x, y, a, l] = [r() * n, r() * n, r() * 0.8 - 0.4, 8 + r() * 60];
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    speckle(g, n, r, 0.16);
  }, { color: false });
  return made.wear;
}

const UNIFORM = {
  rifle: ['#50554a', ['#2f342d', '#6d7164', '#1d211d']], breach: ['#2b2f33', ['#1a1d20', '#43494e', '#101214']], sniper: ['#6e6449', ['#4a4530', '#8c8262', '#2f2d20']], jugg: ['#33352f', ['#1f211d', '#4a4b40', '#131411']],
};

/** Camouflage cloth for one kind of soldier. */
export function camo(kind) {
  made[`u${kind}`] ??= canvas(1024, (g, n) => {
    const r = random(kind.length * 331 + 9);
    const [base, rest] = UNIFORM[kind];
    g.fillStyle = base;
    g.fillRect(0, 0, n, n);
    digital(g, n, rest, r, n / 128, 34);
    speckle(g, n, r, 0.07);
  });
  return made[`u${kind}`];
}

/** Sight pictures, white on clear. */
export function reticle(kind) {
  made[`r${kind}`] ??= canvas(256, (g) => {
    g.translate(128, 128);
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineCap = 'round';
    const dot = (r) => {
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.fill();
    };
    if (kind === 'dot') {
      const k = g.createRadialGradient(0, 0, 3, 0, 0, 16);
      k.addColorStop(0, 'rgba(255,255,255,1)');
      k.addColorStop(0.45, 'rgba(255,255,255,0.75)');
      k.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = k;
      dot(16);
    } else if (kind === 'holo') {
      dot(4);
      g.lineWidth = 4;
      g.beginPath();
      g.arc(0, 0, 52, 0, 7);
      g.stroke();
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        g.beginPath();
        g.moveTo(44, 0);
        g.lineTo(62, 0);
        g.stroke();
      }
    } else {
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-9, 11);
      g.lineTo(0, 0);
      g.lineTo(9, 11);
      g.stroke();
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(0, 18);
      g.lineTo(0, 92);
      for (const [y, w] of [[34, 13], [54, 10], [74, 7]]) {
        g.moveTo(-w, y);
        g.lineTo(w, y);
      }
      for (const s of [-1, 1]) {
        g.moveTo(s * 34, 0);
        g.lineTo(s * 118, 0);
      }
      g.stroke();
    }
  }, { repeat: false });
  return made[`r${kind}`];
}

export function disposeSkins() {
  for (const k of Object.keys(made)) {
    made[k].map?.dispose();
    made[k].dispose();
    delete made[k];
  }
}
