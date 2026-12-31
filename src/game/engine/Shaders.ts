// Custom GLSL shaders for THE LAST SIGNAL.
// Sky, animated abyss sea, signal wave, hologram reveals, particles and color grading.

export const NOISE_GLSL = /* glsl */ `
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  f = f*f*(3.0-2.0*f);
  float a = hash21(i), b = hash21(i+vec2(1.0,0.0)), c = hash21(i+vec2(0.0,1.0)), d = hash21(i+vec2(1.0,1.0));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0; float a = 0.5;
  for(int i=0;i<5;i++){ v += a*vnoise(p); p = p*2.03 + vec2(13.1, 7.7); a *= 0.5; }
  return v;
}
`;

export const SKY_VERT = /* glsl */ `
varying vec3 vWorldPos;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SKY_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uBottom;
uniform vec3 uAccent;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uPlanetDir;
uniform vec3 uPlanetColor;
uniform float uTime;
uniform float uStars;
uniform float uPlanet;
uniform float uCloud;
varying vec3 vWorldPos;
${NOISE_GLSL}
void main(){
  vec3 dir = normalize(vWorldPos - cameraPosition);
  float h = dir.y;
  vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.55));
  col = mix(col, uBottom, smoothstep(0.0, -0.28, h));

  // Sun / key light and its atmospheric bloom.
  float sd = max(dot(dir, normalize(uSunDir)), 0.0);
  col += uSunColor * (pow(sd, 900.0) * 5.0 + pow(sd, 24.0) * 0.45 + pow(sd, 5.0) * 0.10);

  // Soft cloud bands hugging the horizon.
  if(h > -0.02){
    vec2 cuv = dir.xz / (abs(dir.y) + 0.22) * 1.15;
    float n = fbm(cuv + vec2(uTime * 0.008, 0.0));
    float n2 = fbm(cuv * 2.1 - vec2(uTime * 0.011, 1.3));
    float clouds = smoothstep(0.42, 0.82, n * 0.72 + n2 * 0.38) * smoothstep(1.0, 0.55, abs(h));
    col = mix(col, mix(uHorizon * 1.25, uAccent, 0.22) + uSunColor * pow(sd, 3.0) * 0.35, clouds * uCloud * 0.72);
  }

  // Distant planet / moon.
  if(uPlanet > 0.001){
    vec3 pd = normalize(uPlanetDir);
    float c = dot(dir, pd);
    float radius = 0.16;
    float disc = smoothstep(cos(radius), cos(radius - 0.0025), c);
    if(disc > 0.0){
      vec3 right = normalize(cross(pd, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(right, pd);
      vec2 q = vec2(dot(dir, right), dot(dir, up)) / sin(radius);
      float limb = sqrt(max(0.0, 1.0 - dot(q, q)));
      vec2 lightDir = normalize(vec2(-0.55, 0.5));
      float lit = smoothstep(-0.35, 0.85, dot(q, lightDir) + limb * 0.45);
      float bands = fbm(q * 3.0 + vec2(1.2, 0.4));
      vec3 pcol = mix(uPlanetColor * 0.08, uPlanetColor * (0.65 + 0.7 * bands), lit);
      float rim = pow(1.0 - limb, 3.0);
      pcol += uAccent * rim * 0.55;
      col = mix(col, pcol, disc * uPlanet);
    }
    // faint halo
    float halo = pow(max(c, 0.0), 90.0) * 0.16 * uPlanet;
    col += uAccent * halo;
  }

  // Stars.
  if(uStars > 0.001 && h > -0.05){
    vec3 sd3 = dir * 240.0;
    vec3 cell = floor(sd3);
    float rnd = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    vec3 fp = fract(sd3) - 0.5;
    float star = smoothstep(0.995, 1.0, rnd) * smoothstep(0.32, 0.0, length(fp));
    float tw = 0.65 + 0.35 * sin(uTime * (1.5 + rnd * 5.0) + rnd * 60.0);
    col += vec3(0.8, 0.9, 1.0) * star * tw * uStars * smoothstep(-0.05, 0.2, h) * 3.4;
  }

  // Horizon glow line.
  float hg = exp(-abs(h) * 26.0);
  col += mix(uHorizon, uAccent, 0.5) * hg * 0.20;

  gl_FragColor = vec4(col, 1.0);
}
`;

export const ABYSS_VERT = /* glsl */ `
varying vec3 vWorldPos;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const ABYSS_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uAccent;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec3 uFogColor;
uniform float uMode; // 0 sea, 1 molten, 2 neon water, 3 cosmic lattice
uniform float uFogDensity;
varying vec3 vWorldPos;
${NOISE_GLSL}
void main(){
  vec2 p = vWorldPos.xz;
  float t = uTime;
  vec3 col;
  if(uMode < 0.5){
    // Dark mirror sea with slow rolling fog waves.
    float w = fbm(p * 0.055 + vec2(t * 0.018, t * 0.011));
    float w2 = fbm(p * 0.17 - vec2(t * 0.03, 0.0));
    vec3 n = normalize(vec3((w - 0.5) * 0.55, 1.0, (w2 - 0.5) * 0.55));
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fres = pow(1.0 - max(viewDir.y, 0.0), 3.5);
    col = mix(uDeep, uShallow, w * 0.75 + w2 * 0.25);
    col += uAccent * fres * 0.32;
    float glint = pow(max(dot(reflect(-viewDir, n), normalize(uSunDir)), 0.0), 180.0);
    col += uSunColor * glint * 0.8;
    float foam = smoothstep(0.74, 0.82, w) * (0.35 + 0.65 * w2);
    col = mix(col, uShallow * 1.8 + uAccent * 0.25, foam * 0.35);
  } else if(uMode < 1.5){
    // Slow river of molten metal under the refineries.
    float n = fbm(p * 0.075 + vec2(t * 0.035, t * 0.012));
    float n2 = fbm(p * 0.24 - vec2(t * 0.055, t * 0.02));
    float cracks = 1.0 - abs(fbm(p * 0.11 + vec2(n * 1.8, t * 0.03)) * 2.0 - 1.0);
    cracks = pow(cracks, 7.0);
    float cells = pow(abs(n2 * 2.0 - 1.0), 3.5);
    col = mix(uDeep, uShallow, n * 0.8 + n2 * 0.25);
    col += uAccent * cracks * 2.6;
    col += vec3(1.0, 0.78, 0.45) * pow(cells, 2.0) * 0.55;
    col *= 0.82 + 0.25 * sin(t * 0.55 + p.y * 0.2);
  } else if(uMode < 2.5){
    // Neon dark water with electric caustic ripples.
    float w = fbm(p * 0.09 + vec2(t * 0.025, 0.0));
    float w2 = fbm(p * 0.31 - vec2(0.0, t * 0.045));
    float caust = pow(1.0 - abs(w2 * 2.0 - 1.0), 5.0);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fres = pow(1.0 - max(viewDir.y, 0.0), 3.0);
    col = mix(uDeep, uShallow, w * 0.7);
    col += uAccent * caust * (0.45 + 0.5 * fres);
    float lane = smoothstep(0.035, 0.0, abs(fract(p.x * 0.05 + p.y * 0.017) - 0.5));
    col += mix(uAccent, vec3(0.2, 0.9, 1.0), 0.5) * lane * 0.16;
    col += uAccent * fres * 0.35;
  } else {
    // Cosmic lattice: a vast computational substrate beneath the final station.
    float gx = abs(fract(p.x * 0.075) - 0.5);
    float gz = abs(fract(p.y * 0.075) - 0.5);
    float grid = smoothstep(0.485, 0.5, max(gx, gz));
    float pulse = pow(fbm(p * 0.035 + vec2(t * 0.02, -t * 0.013)), 2.0);
    float glow = exp(-length(p) * 0.012);
    col = uDeep * (0.45 + glow * 0.9);
    col += uAccent * grid * (0.18 + glow * 0.95) * (0.65 + 0.35 * sin(t * 0.6 + p.x * 0.07));
    col += uShallow * pulse * 0.65;
    float ring = smoothstep(0.02, 0.0, abs(length(p) - 34.0 - sin(t * 0.25) * 5.0));
    col += uAccent * ring * 0.45;
  }

  // Blend into atmospheric fog at distance so the deck melts into the horizon.
  float dist = length(vWorldPos.xz - cameraPosition.xz);
  float fog = 1.0 - exp(-pow(dist * uFogDensity * 0.55, 2.0));
  col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}
`;

export const WAVE_RING_VERT = /* glsl */ `
varying vec2 vLocal;
void main(){
  vLocal = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const WAVE_RING_FRAG = /* glsl */ `
precision highp float;
uniform float uFront;      // normalized 0..1 of mesh half-size
uniform float uStrength;   // fade near the end
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uColor2;
varying vec2 vLocal;
${NOISE_GLSL}
void main(){
  float d = length(vLocal);
  float ang = atan(vLocal.y, vLocal.x);
  float n = vnoise(vec2(ang * 5.0, uTime * 1.5));
  float front = uFront;
  float band = exp(-pow((d - front) / 0.017, 2.0));
  float outer = exp(-pow((d - front + 0.024) / 0.006, 2.0));
  float trail = smoothstep(front - 0.22, front, d) * (1.0 - smoothstep(front, front + 0.012, d));
  float inner = smoothstep(front - 0.11, front - 0.03, d) * (1.0 - smoothstep(front - 0.03, front, d));
  float pattern = 0.65 + 0.35 * sin(ang * 32.0 + uTime * 3.0 + n * 6.0);
  float alpha = band * 1.15 + outer * 0.75 * pattern + trail * 0.18 * (0.6 + n) + inner * 0.12;
  alpha *= (1.0 - smoothstep(0.82, 1.0, front)) * uStrength;
  alpha += smoothstep(1.0, 0.94, d) * band * 0.4;
  vec3 col = mix(uColor, uColor2, clamp(band * 0.9 + outer, 0.0, 1.0));
  gl_FragColor = vec4(col * (1.4 + band * 2.8), alpha);
  if(alpha < 0.003) discard;
}
`;

export const WAVE_SHELL_VERT = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vWorldPos;
varying vec3 vLocal;
void main(){
  vLocal = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const WAVE_SHELL_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uColor;
uniform vec3 uColor2;
uniform float uTime;
uniform float uFade;
varying vec3 vNormalW;
varying vec3 vWorldPos;
varying vec3 vLocal;
${NOISE_GLSL}
void main(){
  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  float rim = pow(1.0 - abs(dot(normalize(vNormalW), viewDir)), 2.6);
  float n = fbm(vLocal.xy * 5.0 + vec2(uTime * 0.25, vLocal.z * 2.0));
  float bands = 0.55 + 0.45 * sin(vLocal.y * 34.0 + uTime * 4.0 + n * 5.0);
  float a = (rim * 0.7 + 0.045) * bands * uFade;
  vec3 col = mix(uColor, uColor2, n);
  gl_FragColor = vec4(col * (1.3 + rim * 2.2), a);
}
`;

export const HOLO_VERT = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vNormalW;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const HOLO_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uOrigin;
uniform float uAge;       // seconds since last pulse (negative if none)
uniform float uSpeed;
uniform float uWindow;
uniform float uRange;
uniform vec3 uColor;
uniform vec3 uColor2;
uniform float uTime;
uniform float uAlpha;
varying vec3 vWorldPos;
varying vec3 vNormalW;

float gridLine(vec2 p, float scale, float width){
  vec2 g = abs(fract(p * scale - 0.5) - 0.5) / fwidth(p * scale);
  return 1.0 - min(min(g.x, g.y) / width, 1.0);
}

void main(){
  float d = distance(vWorldPos.xz, uOrigin.xz);
  float arrival = d / uSpeed;
  float rel = uAge - arrival;
  float appear = smoothstep(-0.05, 0.14, rel);
  float fade = 1.0 - smoothstep(uWindow, uWindow + 2.4, rel);
  float reached = step(d, uRange) * step(0.0, uAge);
  float vis = appear * fade * reached;
  if(vis < 0.004) discard;

  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  float fres = pow(1.0 - abs(dot(normalize(vNormalW), viewDir)), 2.0);

  vec2 p = vWorldPos.xz;
  float gridMain = gridLine(p, 0.5, 1.4);
  float gridFine = gridLine(p + 0.31, 1.5, 1.0);
  float sweep = 0.5 + 0.5 * sin(vWorldPos.x * 2.2 + vWorldPos.z * 1.7 - uTime * 2.4);
  float scan = smoothstep(0.86, 1.0, sin(vWorldPos.y * 18.0 + uTime * 2.0) * 0.5 + 0.5);

  float flash = exp(-rel * rel * 22.0) * 2.6;
  float edge = smoothstep(0.5, 0.72, fres);

  vec3 base = mix(uColor, uColor2, clamp(sweep * 0.55 + fres * 0.3, 0.0, 1.0));
  vec3 col = base * (0.30 + gridMain * 2.7 + gridFine * 0.55 + edge * 1.4 + scan * 0.45 + sweep * 0.22);
  col += vec3(0.85, 1.0, 1.0) * flash * 3.0;

  float alpha = vis * uAlpha * clamp(0.38 + gridMain * 0.55 + gridFine * 0.16 + edge * 0.55 + scan * 0.12 + flash, 0.0, 1.0);
  gl_FragColor = vec4(col * (1.2 + flash * 2.0), alpha);
}
`;

export const PARTICLE_VERT = /* glsl */ `
attribute vec3 aSeed;
uniform float uTime;
uniform vec3 uArea;
uniform float uSize;
uniform float uPixelRatio;
uniform float uSpeed;
uniform float uMode; // 0 dust, 1 embers, 2 neon motes, 3 stardust
varying float vFade;
varying float vSeed;
void main(){
  vSeed = aSeed.x;
  vec3 p = position;
  float drift = uTime * uSpeed;
  if(uMode < 0.5){
    p.y = mod(p.y + drift * (0.25 + aSeed.y * 0.5), uArea.y) - uArea.y * 0.35;
    p.x += sin(uTime * 0.15 + aSeed.z * 40.0) * 2.2;
    p.z += cos(uTime * 0.12 + aSeed.x * 30.0) * 2.2;
    vFade = 0.35 + 0.65 * aSeed.z;
  } else if(uMode < 1.5){
    p.y = mod(p.y + drift * (0.9 + aSeed.y * 1.6), uArea.y) - uArea.y * 0.25;
    p.x += sin(uTime * 0.7 + aSeed.z * 50.0) * 1.3;
    p.z += cos(uTime * 0.55 + aSeed.x * 40.0) * 1.3;
    vFade = (0.4 + 0.6 * sin(uTime * (4.0 + aSeed.y * 7.0) + aSeed.z * 30.0)) * (0.6 + 0.4 * aSeed.x);
  } else if(uMode < 2.5){
    p.y = mod(p.y + drift * (0.45 + aSeed.y * 1.0), uArea.y) - uArea.y * 0.35;
    p.x += sin(uTime * 0.4 + aSeed.z * 30.0) * 1.8;
    vFade = 0.45 + 0.55 * sin(uTime * (2.0 + aSeed.y * 5.0) + aSeed.z * 24.0);
  } else {
    p.y = mod(p.y - drift * (0.08 + aSeed.y * 0.2), uArea.y) - uArea.y * 0.3;
    p.x += sin(uTime * 0.08 + aSeed.z * 20.0) * 1.4;
    vFade = 0.3 + 0.7 * aSeed.z;
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float sz = uSize * (0.45 + aSeed.y * 1.2) * (1.0 + aSeed.z * 0.7);
  gl_PointSize = clamp(sz * uPixelRatio * (24.0 / max(-mv.z, 1.0)), 1.0, 15.0);
  vFade *= smoothstep(2.0, 12.0, -mv.z) * (1.0 - smoothstep(70.0, 115.0, -mv.z));
}
`;

export const PARTICLE_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uColor;
uniform vec3 uColor2;
varying float vFade;
varying float vSeed;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  if(r > 0.5) discard;
  float core = exp(-r * r * 26.0);
  float halo = exp(-r * r * 5.0) * 0.35;
  vec3 col = mix(uColor, uColor2, smoothstep(0.2, 0.8, vSeed));
  float a = (core * 0.95 + halo) * (0.22 + 0.58 * vFade);
  gl_FragColor = vec4(col * (0.85 + core * 1.25), a);
}
`;

export const GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as unknown },
    uTime: { value: 0 },
    uResolution: { value: [1, 1] as [number, number] },
    uShadowTint: { value: [0.92, 1.0, 1.08] as [number, number, number] },
    uHighlightTint: { value: [1.05, 1.0, 0.94] as [number, number, number] },
    uSaturation: { value: 1.08 },
    uContrast: { value: 1.06 },
    uVignette: { value: 0.55 },
    uGrain: { value: 0.035 },
    uAberration: { value: 0.0018 },
    uWaveTime: { value: -1 },
    uWaveCenter: { value: [0.5, 0.5] as [number, number] },
    uDamage: { value: 0 },
    uFade: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uAberration;
    uniform float uWaveTime;
    uniform vec2 uWaveCenter;
    uniform float uDamage;
    uniform float uFade;
    varying vec2 vUv;

    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }

    void main(){
      vec2 uv = vUv;
      float aspect = uResolution.x / max(uResolution.y, 1.0);
      vec2 centered = (uv - 0.5) * vec2(aspect, 1.0);
      float radius = length(centered);

      // Signal wave camera refraction ring.
      float wave = 0.0;
      if(uWaveTime >= 0.0 && uWaveTime < 2.0 && aspect > 0.0){
        vec2 wc = (uWaveCenter - 0.5) * vec2(aspect, 1.0);
        vec2 rel = centered - wc;
        float r = length(rel);
        float front = uWaveTime * 0.95;
        float ring = exp(-pow((r - front) / 0.055, 2.0));
        float ring2 = exp(-pow((r - front + 0.15) / 0.035, 2.0));
        wave = (ring + ring2 * 0.45) * (1.0 - smoothstep(1.2, 2.0, uWaveTime));
        uv -= normalize(rel + vec2(0.0001)) * wave * 0.014;
      }

      // Radial chromatic aberration.
      vec2 dir = normalize(centered + vec2(0.0001));
      float ca = (uAberration + wave * 0.012) * (0.25 + radius * radius * 2.2);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + dir * ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - dir * ca).b;
      col += vec3(0.25, 0.95, 1.0) * wave * 0.10;

      // Split-tone cinema grade.
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col *= mix(uShadowTint, uHighlightTint, smoothstep(0.05, 0.85, lum));
      col = mix(vec3(lum), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;
      col = max(col, vec3(0.0));

      // Cinematic vignette.
      float vig = smoothstep(0.98, 0.28, length((vUv - 0.5) * vec2(1.05, 1.18)));
      col *= mix(1.0, vig, uVignette);

      // Damage pulse at the screen edges.
      float dmg = uDamage * smoothstep(0.25, 0.8, length(vUv - 0.5));
      col = mix(col, vec3(0.85, 0.06, 0.04), dmg * 0.55);

      // Fine film grain.
      float g = hash(vUv * uResolution + fract(uTime) * 121.0) - 0.5;
      col += g * uGrain;

      col *= 1.0 - uFade;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
