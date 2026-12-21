import * as THREE from 'three';

/**
 * Animated stellar photosphere shader with spectral-class contrast:
 * - G/F/K stars: warm crisp solar granulation cells and golden limb darkening.
 * - M-dwarf stars (M1V / M5.5Ve / M8V): deeper crimson convection cells, magnetic
 *   starspots, and subtle coronal prominence flare variation.
 */
export function createStarSurfaceMaterial(
  colorHex: string,
  coronaHex: string,
  isRedDwarf = false,
  bloomBoost = 1.0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(colorHex) },
      uRimColor: { value: new THREE.Color(coronaHex) },
      uIsRedDwarf: { value: isRedDwarf ? 1.0 : 0.0 },
      uBloomBoost: { value: bloomBoost },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      varying vec3 vObjPos;

      void main() {
        vObjPos = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalDir = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uRimColor;
      uniform float uIsRedDwarf;
      uniform float uBloomBoost;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      varying vec3 vObjPos;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.06 + vec3(1.7, 9.2, 4.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float granScale = mix(5.2, 3.3, uIsRedDwarf);
        float speed = mix(0.06, 0.085, uIsRedDwarf);
        vec3 p = vObjPos * granScale;

        float n1 = fbm(p + vec3(uTime * speed, -uTime * speed * 0.7, uTime * speed * 0.8));
        float n2 = fbm(p * 2.1 - vec3(uTime * speed * 1.2, uTime * speed * 0.8, -uTime * speed * 0.5) + n1 * 1.45);
        float cells = smoothstep(0.22, 0.84, n2);

        // Cool magnetic starspots more prominent on convective M dwarfs
        float spotNoise = fbm(vObjPos * 2.6 + vec3(0.0, uTime * 0.025, 0.0));
        float starspot = mix(
          smoothstep(0.26, 0.14, spotNoise) * 0.14,
          smoothstep(0.36, 0.18, spotNoise) * 0.42,
          uIsRedDwarf
        );

        // Localized bright flare regions along active latitudes on red dwarfs
        float flareMask = uIsRedDwarf * smoothstep(0.72, 0.94, n1) * (0.65 + 0.35 * sin(uTime * 1.4 + n2 * 6.28318));

        float ndotv = clamp(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0);
        float limb = pow(1.0 - ndotv, mix(2.2, 1.85, uIsRedDwarf));

        vec3 hotCore = mix(uRimColor, uBaseColor, 0.52 + cells * 0.48);
        vec3 whiteHot = mix(vec3(1.0, 0.97, 0.88), vec3(1.0, 0.82, 0.66), uIsRedDwarf);
        hotCore = mix(hotCore, whiteHot, smoothstep(0.62, 0.98, cells) * mix(0.58, 0.36, uIsRedDwarf));
        hotCore *= (1.0 - starspot);
        hotCore += uRimColor * flareMask * 0.62;

        vec3 finalColor = mix(hotCore, uRimColor * mix(1.38, 1.52, uIsRedDwarf), limb * 0.72);
        float radiance = (0.94 + ndotv * 0.28) * uBloomBoost;
        gl_FragColor = vec4(finalColor * radiance, 1.0);
      }
    `,
    toneMapped: true,
  });
}

/**
 * Fresnel atmospheric rim scattering shader for planets and star chromospheres.
 */
export function createAtmosphereMaterial(
  colorHex: string,
  intensity: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalDir;
      varying vec3 vViewDir;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalDir = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;

      void main() {
        float fresnel = pow(1.0 - clamp(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0), 3.1);
        float alpha = fresnel * uIntensity;
        gl_FragColor = vec4(uColor * (0.8 + fresnel * 0.7), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Soft-feathered habitable zone annulus ring shader rendered along the ecliptic plane.
 */
export function createHabitableZoneMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#2fb886') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        float edge = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        float innerLine = exp(-pow(vUv.y / 0.02, 2.0)) * 0.55;
        float outerLine = exp(-pow((1.0 - vUv.y) / 0.02, 2.0)) * 0.55;
        float alpha = edge * 0.14 + (innerLine + outerLine) * 0.18;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Twinkling starfield Points shader with per-star phase and size attributes.
 */
export function createTwinkleStarfieldMaterial(pixelRatio: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uMotionScale: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uMotionScale;

      void main() {
        vColor = color;
        float speed = 0.9 + fract(aPhase * 3.17) * 1.4;
        float wave = sin(uTime * speed * uMotionScale + aPhase * 6.2831853);
        vTwinkle = mix(0.92, 0.72 + 0.28 * wave, uMotionScale);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float sizePx = aSize * uPixelRatio * (380.0 / max(-mvPosition.z, 60.0));
        gl_PointSize = clamp(sizePx, 1.0, 5.5);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float core = smoothstep(1.0, 0.12, d);
        gl_FragColor = vec4(vColor * vTwinkle, core * vTwinkle * 0.95);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
}

/**
 * Procedural tilted Milky Way galactic band shader rendered on an outer BackSide sphere.
 * Zero external image assets.
 */
export function createMilkyWayBandMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uIntensity: { value: 0.24 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      varying vec3 vDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.15 + vec3(3.1, 1.9, 5.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // Galactic plane band centered at local y = 0 (sphere tilted in scene)
        float lat = abs(vDir.y);
        float band = exp(-pow(lat / 0.24, 2.0));
        float cloud = fbm(vDir * 4.5);
        float detail = fbm(vDir * 10.5 + vec3(cloud * 1.1));
        float darkRift = smoothstep(0.42, 0.72, fbm(vDir * 6.8 + vec3(2.4, 0.0, 1.1))) * exp(-pow(lat / 0.085, 2.0));

        float density = max(0.0, band * (0.35 + cloud * 0.65) * (0.45 + detail * 0.65) - darkRift * 0.36);

        vec3 outerBlue = vec3(0.16, 0.24, 0.42);
        vec3 coreWarm = vec3(0.48, 0.42, 0.34);
        float coreBulge = exp(-pow(length(vDir - vec3(0.62, 0.0, 0.78)) / 0.85, 2.0));
        vec3 color = mix(outerBlue, coreWarm, coreBulge * 0.65 + detail * 0.2);

        gl_FragColor = vec4(color * density * uIntensity, density * uIntensity * 0.9);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    fog: false,
  });
}

/**
 * Subtle ecliptic stardust Points shader (disabled on Low quality tier).
 */
export function createEclipticDustMaterial(pixelRatio: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uOpacity: { value: 0.34 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float shimmer = 0.55 + 0.45 * sin(uTime * 0.45 + aPhase * 6.2831853);
        vAlpha = shimmer;
        gl_PointSize = clamp(aSize * uPixelRatio * (180.0 / max(-mvPosition.z, 25.0)), 1.0, 3.6);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAlpha;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float glow = smoothstep(1.0, 0.0, d);
        gl_FragColor = vec4(0.68, 0.78, 0.94, glow * vAlpha * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
}

/**
 * Orbital wake / fading trail shader applied directly onto each planet's existing `LineLoop`.
 * Zero extra draw calls. Passes unit circle vector (cos θ, sin θ) to stay 100% continuous
 * across the 0 ↔ 2π wrap-around seam.
 */
export function createOrbitalWakeMaterial(
  colorHex: string,
  baseOpacity: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uBaseOpacity: { value: baseOpacity },
      uTrailBoost: { value: 0.42 },
      uPlanetAnomaly: { value: 0 },
      uDirection: { value: 1.0 },
      uTrailArc: { value: Math.PI * 0.85 },
    },
    vertexShader: /* glsl */ `
      attribute float aAngle;
      varying vec2 vAngleVec;
      void main() {
        vAngleVec = vec2(cos(aAngle), sin(aAngle));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      const float TWO_PI = 6.28318530718;
      uniform vec3 uColor;
      uniform float uBaseOpacity;
      uniform float uTrailBoost;
      uniform float uPlanetAnomaly;
      uniform float uDirection;
      uniform float uTrailArc;
      varying vec2 vAngleVec;

      void main() {
        float vAngle = atan(vAngleVec.y, vAngleVec.x);
        float distBehind = mod(uDirection * (uPlanetAnomaly - vAngle) + TWO_PI, TWO_PI);
        float t = clamp(1.0 - distBehind / max(uTrailArc, 0.001), 0.0, 1.0);
        float wake = t * t;
        float alpha = clamp(uBaseOpacity * 0.48 + wake * uTrailBoost, 0.0, 0.96);
        vec3 col = mix(uColor, mix(uColor, vec3(1.0, 0.97, 0.92), 0.35), wake * 0.72);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Analytic ray-sphere planetary shadow shader for rings (Saturn, Uranus, Proxima c).
 * Casts a soft-edged shadow behind the planet opposite the host star.
 */
export function createRingShadowMaterial(
  ringMap: THREE.Texture,
  planetRadius: number,
  opacity = 0.95,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: ringMap },
      uOpacity: { value: opacity },
      uPlanetWorldPos: { value: new THREE.Vector3() },
      uStarWorldPos: { value: new THREE.Vector3(0, 0, 0) },
      uPlanetRadius: { value: planetRadius },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform vec3 uPlanetWorldPos;
      uniform vec3 uStarWorldPos;
      uniform float uPlanetRadius;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec4 texel = texture2D(uMap, vUv);
        if (texel.a < 0.01) discard;

        // Vector from ring fragment toward the host star
        vec3 toStar = normalize(uStarWorldPos - vWorldPos);
        vec3 rel = vWorldPos - uPlanetWorldPos;

        // Ray-sphere intersection check: positive tAlong means planet is between fragment and star
        float tAlong = dot(-rel, toStar);
        float shadowFactor = 1.0;
        if (tAlong > 0.0) {
          vec3 closest = rel + toStar * tAlong;
          float perpDist = length(closest);
          shadowFactor = mix(0.14, 1.0, smoothstep(uPlanetRadius * 0.92, uPlanetRadius * 1.12, perpDist));
        }

        // Gentle radial backlit bounce so icy rings stay dimensional
        vec3 shaded = texel.rgb * (0.28 + 0.88 * shadowFactor);
        gl_FragColor = vec4(shaded, texel.a * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Terminator-masked procedural Earth night city lights shader.
 * Renders warm additive light clusters exclusively on the hemisphere facing away from the star.
 */
export function createEarthNightLightsMaterial(nightMap: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: nightMap },
      uStarWorldPos: { value: new THREE.Vector3(0, 0, 0) },
      uPlanetWorldPos: { value: new THREE.Vector3() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uStarWorldPos;
      uniform vec3 uPlanetWorldPos;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec4 lights = texture2D(uMap, vUv);
        if (lights.a < 0.02) discard;

        vec3 toStar = normalize(uStarWorldPos - uPlanetWorldPos);
        float ndotl = dot(normalize(vWorldNormal), toStar);
        float nightMask = smoothstep(0.18, -0.22, ndotl);
        float intensity = nightMask * lights.a * 0.92;
        if (intensity < 0.01) discard;

        gl_FragColor = vec4(lights.rgb * intensity, intensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
