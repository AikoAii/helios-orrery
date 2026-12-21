import * as THREE from 'three';

/**
 * Animated stellar photosphere shader with plasma granulation cells and physical limb darkening.
 */
export function createStarSurfaceMaterial(colorHex: string, coronaHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(colorHex) },
      uRimColor: { value: new THREE.Color(coronaHex) },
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
        vec3 p = vObjPos * 4.2;
        float n1 = fbm(p + vec3(uTime * 0.06, -uTime * 0.04, uTime * 0.05));
        float n2 = fbm(p * 2.1 - vec3(uTime * 0.08, uTime * 0.05, -uTime * 0.03) + n1 * 1.4);
        float cells = smoothstep(0.24, 0.84, n2);

        float ndotv = clamp(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 2.3);

        vec3 hotCore = mix(uRimColor, uBaseColor, 0.55 + cells * 0.45);
        hotCore = mix(hotCore, vec3(1.0, 0.98, 0.92), smoothstep(0.62, 0.98, cells) * 0.55);
        vec3 finalColor = mix(hotCore, uRimColor * 1.35, rim * 0.72);

        gl_FragColor = vec4(finalColor * (0.95 + ndotv * 0.28), 1.0);
      }
    `,
    toneMapped: true,
  });
}

/**
 * Fresnel atmospheric rim scattering shader for planets with atmospheres.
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
        // vUv.y runs radially from 0 (inner) to 1 (outer) on our custom radial ring geometry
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
