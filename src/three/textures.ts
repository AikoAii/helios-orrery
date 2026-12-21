import * as THREE from 'three';
import type { PlanetDefinition, RingDefinition } from '../types/orrery';

function hash2D(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Tileable horizontally (longitude wraps cleanly at u=0 / u=1) */
function fbmPeriodicX(
  u: number,
  v: number,
  freqX: number,
  freqY: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = freqX;
  let fy = freqY;

  for (let o = 0; o < octaves; o += 1) {
    const angle = u * Math.PI * 2;
    const x1 = Math.cos(angle) * fx * 0.42 + 12.0;
    const x2 = Math.sin(angle) * fx * 0.42 + 12.0;
    const y = v * fy;
    const n1 = valueNoise(x1, y, seed + o * 17.3);
    const n2 = valueNoise(x2, y + 7.1, seed + o * 31.7);
    sum += (n1 * 0.5 + n2 * 0.5) * amp;
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / Math.max(norm, 1e-6);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function seedFromString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10000;
}

/**
 * Resolution-aware procedural texture cache keyed by `${bodyId}:${resolution}:${variant}`.
 * System switches reuse cached entries with zero regeneration stalls; preset changes
 * call `disposeTexturesNotMatchingResolution` to free old GPU textures cleanly.
 */
const textureCache = new Map<string, THREE.CanvasTexture>();

function makeCacheKey(bodyId: string, resolution: number, variant: string): string {
  return `${bodyId}:${resolution}:${variant}`;
}

export function getTextureCacheSize(): number {
  return textureCache.size;
}

export function disposeTexturesNotMatchingResolution(keepResolution: number): number {
  const marker = `:${keepResolution}:`;
  let disposedCount = 0;
  for (const [key, tex] of textureCache.entries()) {
    // Keep resolution-independent compass/glow entries untouched
    if (key.includes(':global:')) continue;
    if (!key.includes(marker)) {
      tex.dispose();
      textureCache.delete(key);
      disposedCount += 1;
    }
  }
  return disposedCount;
}

export function disposeAllCachedTextures(): void {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
}

export function getOrCreatePlanetTextures(
  planet: PlanetDefinition,
  resolution: number,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const colorKey = makeCacheKey(planet.id, resolution, 'color');
  const bumpKey = makeCacheKey(planet.id, resolution, 'bump');
  const cachedColor = textureCache.get(colorKey);
  const cachedBump = textureCache.get(bumpKey);
  if (cachedColor && cachedBump) {
    return { map: cachedColor, bumpMap: cachedBump };
  }

  const width = resolution;
  const height = Math.max(128, Math.round(resolution / 2));

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cCtx = colorCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(width, height);

  const seed = seedFromString(planet.id);
  const cPrimary = hexToRgb(planet.palette.primary);
  const cSecondary = hexToRgb(planet.palette.secondary);
  const cAccent = hexToRgb(planet.palette.accent);
  const cIce: [number, number, number] = [232, 239, 244];

  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    const lat = Math.abs(v - 0.5) * 2;

    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const idx = (y * width + x) * 4;

      let rgb: [number, number, number] = cPrimary;
      let bump = 128;

      if (planet.kind === 'gas-giant' || planet.kind === 'ice-giant' || planet.kind === 'sub-neptune') {
        const warp = fbmPeriodicX(u, v, 6, 8, 4, seed) * 0.14;
        const bandFreq = planet.kind === 'gas-giant' ? 14 : 7;
        const bandWave = Math.sin((v + warp) * Math.PI * bandFreq);
        const fineWave = Math.sin((v + warp * 1.4) * Math.PI * bandFreq * 2.5);
        const t = bandWave * 0.5 + 0.5;
        rgb = mixRgb(cSecondary, cPrimary, t);
        rgb = mixRgb(rgb, cAccent, Math.max(0, fineWave) * 0.38);

        if (planet.id === 'jupiter') {
          const du = ((u - 0.36 + 1.5) % 1) - 0.5;
          const dv = v - 0.62;
          const d = Math.sqrt((du * du) / 0.0022 + (dv * dv) / 0.0014);
          if (d < 1.2) {
            const swirl = Math.max(0, 1 - d / 1.2);
            rgb = mixRgb(rgb, [186, 88, 56], swirl * 0.85);
          }
        }
        if (lat > 0.78) {
          rgb = mixRgb(rgb, cSecondary, (lat - 0.78) * 2.2);
        }
        bump = Math.round(115 + t * 28);
      } else if (planet.kind === 'ocean') {
        const n = fbmPeriodicX(u, v, 5, 4, 5, seed);
        const detail = fbmPeriodicX(u, v, 14, 12, 3, seed + 41);
        const elev = n * 0.8 + detail * 0.2;
        if (elev < 0.52) {
          const depthT = Math.max(0, Math.min(1, elev / 0.52));
          rgb = mixRgb([12, 38, 72], cPrimary, depthT);
          bump = 90;
        } else {
          const landT = (elev - 0.52) / 0.48;
          rgb = mixRgb(cSecondary, cAccent, Math.min(1, landT * 1.4));
          bump = Math.round(145 + landT * 95);
        }
        const iceThreshold = 0.81 - detail * 0.14;
        if (lat > iceThreshold) {
          rgb = mixRgb(rgb, cIce, Math.min(1, (lat - iceThreshold) * 6.5));
          bump = Math.max(bump, 180);
        }
      } else if (planet.kind === 'volcanic') {
        const n = fbmPeriodicX(u, v, 6, 5, 5, seed);
        const ridge = Math.abs(fbmPeriodicX(u, v, 12, 10, 4, seed + 19) - 0.5) * 2;
        rgb = mixRgb(cSecondary, cPrimary, n);
        if (ridge < 0.11 && planet.id !== 'venus') {
          const glow = 1 - ridge / 0.11;
          rgb = mixRgb(rgb, cAccent, glow * 0.9);
          bump = 75;
        } else if (planet.id === 'venus') {
          const band = Math.sin((v + n * 0.18) * Math.PI * 10) * 0.5 + 0.5;
          rgb = mixRgb(rgb, cAccent, band * 0.45);
          bump = Math.round(120 + band * 35);
        } else {
          bump = Math.round(105 + n * 120);
        }
      } else if (planet.kind === 'ice') {
        const n = fbmPeriodicX(u, v, 5, 4, 4, seed);
        const crack = Math.abs(fbmPeriodicX(u, v, 16, 12, 3, seed + 77) - 0.5) * 2;
        rgb = mixRgb(cSecondary, cPrimary, n);
        if (crack < 0.08) {
          rgb = mixRgb(rgb, cAccent, (1 - crack / 0.08) * 0.75);
          bump = 95;
        } else {
          bump = Math.round(135 + n * 65);
        }
      } else {
        const n = fbmPeriodicX(u, v, 5, 4, 5, seed);
        const fine = fbmPeriodicX(u, v, 18, 14, 3, seed + 23);
        rgb = mixRgb(cSecondary, cPrimary, n);
        rgb = mixRgb(rgb, cAccent, Math.max(0, fine - 0.58) * 1.6);
        if (planet.id === 'mars' && lat > 0.85 - fine * 0.06) {
          rgb = mixRgb(rgb, cIce, 0.82);
        }
        bump = Math.round(95 + (n * 0.65 + fine * 0.35) * 135);
      }

      cImg.data[idx] = rgb[0];
      cImg.data[idx + 1] = rgb[1];
      cImg.data[idx + 2] = rgb[2];
      cImg.data[idx + 3] = 255;

      bImg.data[idx] = bump;
      bImg.data[idx + 1] = bump;
      bImg.data[idx + 2] = bump;
      bImg.data[idx + 3] = 255;
    }
  }

  if (planet.kind === 'arid') {
    const count = planet.id === 'mercury' ? 36 : 18;
    const rScale = resolution / 512;
    for (let i = 0; i < count; i += 1) {
      const cx = hash2D(i, 1, seed) * width;
      const cy = (0.12 + hash2D(i, 2, seed) * 0.76) * height;
      const r = (4 + hash2D(i, 3, seed) * 14) * rScale;
      for (let dy = -Math.ceil(r + 2); dy <= Math.ceil(r + 2); dy += 1) {
        const py = Math.round(cy + dy);
        if (py < 0 || py >= height) continue;
        for (let dx = -Math.ceil(r + 2); dx <= Math.ceil(r + 2); dx += 1) {
          const px = (Math.round(cx + dx) + width) % width;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < r) {
            const idx = (py * width + px) * 4;
            const rim = dist > r * 0.72 ? 1.1 : 0.86;
            cImg.data[idx] = Math.min(255, Math.round(cImg.data[idx] * rim));
            cImg.data[idx + 1] = Math.min(255, Math.round(cImg.data[idx + 1] * rim));
            cImg.data[idx + 2] = Math.min(255, Math.round(cImg.data[idx + 2] * rim));
            bImg.data[idx] = Math.max(0, Math.min(255, Math.round(dist > r * 0.75 ? 205 : 68)));
            bImg.data[idx + 1] = bImg.data[idx];
            bImg.data[idx + 2] = bImg.data[idx];
          }
        }
      }
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  textureCache.set(colorKey, map);
  textureCache.set(bumpKey, bumpMap);
  return { map, bumpMap };
}

/**
 * Generates procedural warm city-light clusters mapped onto Earth's land continents
 * using the exact same elevation seed as `earth` so lights never float over open oceans.
 */
export function getOrCreateEarthNightLightsTexture(
  resolution: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const key = makeCacheKey('earth', resolution, 'night');
  const cached = textureCache.get(key);
  if (cached) return cached;

  const width = resolution;
  const height = Math.max(128, Math.round(resolution / 2));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);
  const seed = seedFromString('earth');

  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    const lat = Math.abs(v - 0.5) * 2;
    const latMask = Math.max(0, 1 - Math.max(0, (lat - 0.1) / 0.62));

    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const idx = (y * width + x) * 4;
      const n = fbmPeriodicX(u, v, 5, 4, 5, seed);
      const detail = fbmPeriodicX(u, v, 14, 12, 3, seed + 41);
      const elev = n * 0.8 + detail * 0.2;

      // Concentrate lights along habitable coastlines and lowland basins
      if (elev >= 0.515 && elev <= 0.72 && latMask > 0.05) {
        const coastBoost = elev < 0.58 ? 1.25 : 0.78;
        const cluster = fbmPeriodicX(u, v, 20, 16, 2, seed + 93);
        const sparkle = hash2D(x, y, seed + 301);
        const raw = (cluster - 0.54) * 3.1 * coastBoost * latMask;
        const intensity = Math.max(0, Math.min(1, raw * (0.4 + sparkle * 0.9)));
        if (intensity > 0.08) {
          img.data[idx] = Math.round(255 * intensity);
          img.data[idx + 1] = Math.round(196 * intensity);
          img.data[idx + 2] = Math.round(112 * intensity);
          img.data[idx + 3] = Math.round(235 * intensity);
        }
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  textureCache.set(key, tex);
  return tex;
}

export function getOrCreateCloudTexture(
  seedKey: string,
  resolution: number,
): THREE.CanvasTexture {
  const key = makeCacheKey(seedKey, resolution, 'clouds');
  const cached = textureCache.get(key);
  if (cached) return cached;

  const width = resolution;
  const height = Math.max(128, Math.round(resolution / 2));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);
  const seed = seedFromString(seedKey + '_clouds');

  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const n = fbmPeriodicX(u, v, 8, 6, 4, seed);
      const streak = fbmPeriodicX(u + n * 0.08, v, 14, 12, 3, seed + 51);
      const alpha = Math.max(0, Math.min(1, (streak - 0.5) * 3.1));
      const idx = (y * width + x) * 4;
      img.data[idx] = 245;
      img.data[idx + 1] = 248;
      img.data[idx + 2] = 252;
      img.data[idx + 3] = Math.round(alpha * 205);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set(key, tex);
  return tex;
}

export function getOrCreateRingTexture(
  bodyId: string,
  ring: RingDefinition,
  resolution: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const key = makeCacheKey(bodyId, resolution, 'ring');
  const cached = textureCache.get(key);
  if (cached) return cached;

  const width = Math.max(256, resolution);
  const height = 16;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const [r, g, b] = hexToRgb(ring.tint);

  for (let x = 0; x < width; x += 1) {
    const t = x / (width - 1);
    let density = 0;
    let tintShift = 1.0;

    if (ring.style === 'saturn') {
      if (t < 0.12) {
        density = t * 1.4;
        tintShift = 0.72;
      } else if (t < 0.56) {
        density = 0.76 + 0.18 * Math.sin(t * 140) + 0.08 * Math.sin(t * 320);
        tintShift = 1.05;
      } else if (t < 0.63) {
        density = 0.06;
      } else if (t < 0.89) {
        density = 0.58 + 0.14 * Math.sin(t * 190);
        tintShift = 0.92;
      } else if (t < 0.915) {
        density = 0.12;
      } else {
        density = Math.max(0, (1 - (t - 0.915) / 0.085) * 0.48);
        tintShift = 0.86;
      }
      density *= 0.84 + 0.16 * Math.sin(t * 480);
    } else {
      const band1 = Math.exp(-Math.pow((t - 0.25) / 0.04, 2));
      const band2 = Math.exp(-Math.pow((t - 0.58) / 0.06, 2));
      const band3 = Math.exp(-Math.pow((t - 0.84) / 0.035, 2));
      density = (band1 * 0.55 + band2 * 0.75 + band3 * 0.9) * ring.opacity;
      tintShift = 0.95 + 0.1 * t;
    }

    const cr = Math.min(255, Math.round(r * tintShift));
    const cg = Math.min(255, Math.round(g * tintShift));
    const cb = Math.min(255, Math.round(b * tintShift));
    const alpha = Math.max(0, Math.min(1, density * ring.opacity));

    ctx.fillStyle = `rgba(${cr},${cg},${cb},${alpha.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  textureCache.set(key, tex);
  return tex;
}

export function getOrCreateStarGlowTexture(colorHex: string): THREE.CanvasTexture {
  const key = makeCacheKey(colorHex.replace('#', ''), 256, 'global:glow');
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const [r, g, b] = hexToRgb(colorHex);

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, `rgba(255, 250, 240, 1.0)`);
  grad.addColorStop(0.16, `rgba(${Math.min(255, r + 40)}, ${Math.min(255, g + 35)}, ${Math.min(255, b + 20)}, 0.82)`);
  grad.addColorStop(0.38, `rgba(${r}, ${g}, ${b}, 0.28)`);
  grad.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, 0.06)`);
  grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createOrreryCompassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const key = makeCacheKey('compass', 1024, 'global:compass');
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  const outerR = size * 0.478;
  const innerR = size * 0.448;

  ctx.strokeStyle = 'rgba(214, 180, 114, 0.36)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(130, 158, 194, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.stroke();

  for (let deg = 0; deg < 360; deg += 2) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 10 === 0;
    const r0 = outerR;
    const r1 = isMajor ? innerR - 4 : isMid ? outerR - 16 : outerR - 8;

    ctx.strokeStyle = isMajor
      ? 'rgba(226, 191, 122, 0.62)'
      : isMid
        ? 'rgba(164, 188, 218, 0.32)'
        : 'rgba(140, 165, 195, 0.16)';
    ctx.lineWidth = isMajor ? 2 : 1;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
    ctx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    ctx.stroke();

    if (deg % 30 === 0) {
      ctx.save();
      const labelR = innerR - 22;
      ctx.translate(cx + Math.cos(rad) * labelR, cy + Math.sin(rad) * labelR);
      ctx.rotate(rad + Math.PI / 2);
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = deg % 90 === 0 ? 'rgba(232, 198, 128, 0.78)' : 'rgba(170, 192, 220, 0.44)';
      ctx.fillText(`${deg}°`, 0, 0);
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  textureCache.set(key, tex);
  return tex;
}
