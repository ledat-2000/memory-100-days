/**
 * Custom GLSL Shaders optimized cleanly for iPhone 12 (60fps mobile WebGL):
 * - Polaroid Paper Vertex Bending (wind flutter + page-curl fold)
 * - Polaroid Fragment Aperture (1024px sharp + pre-blurred DOF mix + chemical swirl developing)
 * - Volumetric Projector Cone Beam (Stage 5)
 * - Cinema Post-Processing Shader (Film Grain + Vignette + Bass Chromatic Aberration + 4 Transitions)
 */

export const POLAROID_FRONT_VERT = /* glsl */ `
  uniform float uBend;
  uniform float uFlutter;
  uniform float uTime;
  uniform float uCurl;
  varying vec2 vUv;
  varying float vShade;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Gentle paper bow when gliding through camera or swaying on string
    float rx = pos.x;
    float ry = pos.y;
    float paperBow = uBend * (rx * rx * 0.45 + sin(ry * 2.2) * 0.14);
    float windWave = uFlutter * sin(uTime * 3.8 + ry * 3.2 + rx * 1.4) * (0.45 - ry * 0.5);

    // Optional Page-Curl deformation for Transition 6 (uCurl: 0 -> 1)
    float curlX = clamp((uv.x - (1.0 - uCurl * 1.35)) * 2.6, 0.0, 1.0);
    float curlArch = sin(curlX * 3.14159) * 0.36 * uCurl;
    pos.x -= curlX * 0.25 * uCurl;
    pos.z += paperBow + windWave + curlArch;

    vShade = clamp(0.96 + (paperBow + curlArch) * 0.28, 0.78, 1.08);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const POLAROID_FRONT_FRAG = /* glsl */ `
  uniform sampler2D uPhotoTex;
  uniform sampler2D uBlurTex;
  uniform sampler2D uChinTex;
  uniform float uDofMix;
  uniform float uDevelop;
  uniform float uDissolve;
  uniform float uOpacity;
  uniform float uRimGlow;
  uniform float uTime;
  uniform vec3 uGlowColor;
  varying vec2 vUv;
  varying float vShade;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    // Discard soft sand dissolve when card bursts into particles (Transition 4)
    if (uDissolve > 0.001) {
      float n = hash12(floor(vUv * vec2(70.0, 88.0)));
      if (n < uDissolve) discard;
    }

    // Polaroid aperture boundaries: left/right 0.065, bottom chin 0.21, top 0.065
    bool inWindow = (vUv.x >= 0.068 && vUv.x <= 0.932 && vUv.y >= 0.22 && vUv.y <= 0.932);
    vec3 paperBase = vec3(0.84, 0.82, 0.79) * vShade;

    // Subtle paper fiber noise
    float grain = (hash12(vUv * 420.0) - 0.5) * 0.018;
    paperBase += grain;

    // Soft bevel border shadow around aperture & chin handwritten text
    vec4 chinSample = texture2D(uChinTex, vUv);
    vec3 color = mix(paperBase, chinSample.rgb, chinSample.a);

    if (inWindow) {
      vec2 pUv = vec2(
        (vUv.x - 0.068) / (0.932 - 0.068),
        (vUv.y - 0.22) / (0.932 - 0.22)
      );

      vec3 sharpCol = texture2D(uPhotoTex, pUv).rgb;
      vec3 blurCol = texture2D(uBlurTex, pUv).rgb;
      vec3 photoCol = mix(sharpCol, blurCol, clamp(uDofMix, 0.0, 1.0));

      // Polaroid chemical developing swirl from center outward
      if (uDevelop < 0.999) {
        vec2 c = pUv - 0.5;
        float dist = length(c) * 1.42;
        float swirl = sin(atan(c.y, c.x) * 3.0 + dist * 9.0 - uTime * 2.4) * 0.09;
        float front = smoothstep(uDevelop * 1.35 + swirl, uDevelop * 1.35 - 0.28 + swirl, dist);
        // Un-developed cream film emulsion -> sepia chemical edge -> full true color
        vec3 creamChem = vec3(0.92, 0.89, 0.85);
        float luma = dot(photoCol, vec3(0.299, 0.587, 0.114));
        vec3 sepiaChem = mix(vec3(luma * 1.06, luma * 0.92, luma * 0.78), photoCol, smoothstep(0.35, 0.95, uDevelop));
        photoCol = mix(creamChem, sepiaChem, front);
      }

      color = photoCol * vShade;
    }

    // Spotlight or beat rim lighting around paper perimeter
    float edgeX = min(vUv.x, 1.0 - vUv.x);
    float edgeY = min(vUv.y, 1.0 - vUv.y);
    float edgeMask = 1.0 - smoothstep(0.0, 0.045, min(edgeX, edgeY));
    color += uGlowColor * edgeMask * uRimGlow * 0.22;

    gl_FragColor = vec4(color, uOpacity);
  }
`;

export const POSTCARD_BACK_FRAG = /* glsl */ `
  uniform sampler2D uBackTex;
  uniform float uOpacity;
  uniform float uDissolve;
  uniform float uIsGoldFoil;
  uniform float uTime;
  varying vec2 vUv;
  varying float vShade;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    if (uDissolve > 0.001) {
      if (hash12(floor(vUv * vec2(70.0, 88.0))) < uDissolve) discard;
    }
    vec4 tex = texture2D(uBackTex, vec2(1.0 - vUv.x, vUv.y));
    vec3 col = tex.rgb * 0.84 * vShade;

    if (uIsGoldFoil > 0.5) {
      float sweep = smoothstep(0.18, 0.0, abs(vUv.x + vUv.y * 0.5 - fract(uTime * 0.42) * 2.0 + 0.3));
      col += vec3(1.15, 0.98, 0.62) * sweep * 0.48;
    }

    gl_FragColor = vec4(col, uOpacity * tex.a);
  }
`;

export const BG_SKY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.999, 1.0);
  }
`;

export const BG_SKY_FRAG = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uBotColor;
  uniform vec3 uAccentColor;
  uniform float uSpotGlow;
  uniform vec2 uSpotPos;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec3 col = mix(uBotColor, uTopColor, smoothstep(0.05, 0.95, vUv.y));
    // Soft ambient atmospheric wash
    float glow = exp(-length((vUv - uSpotPos) * vec2(0.85, 1.35)) * 2.8);
    col += uAccentColor * glow * (0.16 + uSpotGlow * 0.58);
    // Warm candlelight breath
    float breath = 0.02 * sin(uTime * 1.4 + vUv.y * 3.0);
    gl_FragColor = vec4(max(col + breath, vec3(0.0)), 1.0);
  }
`;

export const PROJECTOR_BEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uBass;
  uniform float uOpacity;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    // Cone gradient widest near screen (vUv.y ~ 0), tight at lens (vUv.y ~ 1)
    float axial = pow(smoothstep(0.0, 1.0, vUv.y), 0.72);
    float dust = sin(vUv.y * 18.0 - uTime * 2.2) * 0.14 + sin(vUv.x * 24.0 + uTime * 1.7) * 0.12;
    float alpha = (0.14 + uBass * 0.16) * (0.35 + 0.65 * axial) * (0.85 + dust) * uOpacity;
    vec3 col = vec3(1.0, 0.91, 0.78);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.42));
  }
`;

/**
 * Custom Post-Processing ShaderPass combining:
 * - Subtle Cinema Film Grain & Dark Vignette
 * - Bass-triggered Chromatic Aberration (disabled automatically if FPS < 45)
 * - 4 Zero-Repeat Transitions: Film Burn, Heart Iris, Whip-Pan Radial Blur, Lens Flash
 */
export const CinemaPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uChroma: { value: 0 },
    uGrain: { value: 0.045 },
    uVignette: { value: 0.46 },
    uBurn: { value: 0 },        // Transition 1: Film Burn sweep (0..1)
    uHeartIris: { value: 1.8 }, // Transition 4: Heart Iris radius (1.8 open -> 0.02 closed)
    uWhipBlur: { value: 0 },    // Transition 2: Whip-Pan directional smear (0..1)
    uFlash: { value: 0 },       // Transition 5: Camera flash & optical flare (0..1)
    uFadeOut: { value: 0 },     // Final scene dim to black (0..1)
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uChroma;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uBurn;
    uniform float uHeartIris;
    uniform float uWhipBlur;
    uniform float uFlash;
    uniform float uFadeOut;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    // Signed-distance heart field centered cleanly for Heart Iris transition
    float sdHeart(vec2 p) {
      p.x = abs(p.x);
      if (p.y + p.x > 1.0)
        return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
      return sqrt(min(
        dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)),
        dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0))
      )) * sign(p.x - p.y);
    }

    void main() {
      vec2 uv = vUv;
      vec3 col;

      if (uWhipBlur > 0.005) {
        // Directional fast pan smear across 5 crisp taps
        vec2 dir = vec2(0.024, 0.008) * uWhipBlur;
        col = (
          texture2D(tDiffuse, uv - dir * 2.0).rgb +
          texture2D(tDiffuse, uv - dir).rgb +
          texture2D(tDiffuse, uv).rgb +
          texture2D(tDiffuse, uv + dir).rgb +
          texture2D(tDiffuse, uv + dir * 2.0).rgb
        ) * 0.2;
      } else if (uChroma > 0.0005) {
        vec2 offset = (uv - 0.5) * uChroma * 0.018;
        float r = texture2D(tDiffuse, uv + offset).r;
        float g = texture2D(tDiffuse, uv).g;
        float b = texture2D(tDiffuse, uv - offset).b;
        col = vec3(r, g, b);
      } else {
        col = texture2D(tDiffuse, uv).rgb;
      }

      // 1) Film Burn transition (orange-amber organic heat leak wave)
      if (uBurn > 0.001) {
        float wave = sin(uv.y * 5.0 + uTime * 2.0) * 0.14 + rand(floor(uv * 22.0)) * 0.08;
        float sweep = 1.0 - abs((uv.x * 0.75 + uv.y * 0.35 + wave) - uBurn * 1.25);
        float burnIntensity = pow(clamp(sweep * 1.45, 0.0, 1.0), 2.0) * sin(clamp(uBurn, 0.0, 1.0) * 3.14159);
        vec3 fireCol = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.90, 0.72), burnIntensity);
        col += fireCol * burnIntensity * 1.25;
      }

      // 2) Optical Lens Flash + Radial Flare
      if (uFlash > 0.001) {
        float flareDist = length((uv - vec2(0.5, 0.55)) * vec2(0.75, 1.15));
        float streak = exp(-abs(uv.y - 0.55) * 28.0) * exp(-abs(uv.x - 0.5) * 4.5);
        vec3 flashCol = vec3(1.0, 0.96, 0.9) * (uFlash * 0.36 + exp(-flareDist * 3.4) * uFlash * 0.42 + streak * uFlash * 0.38);
        col = min(vec3(1.05), col + flashCol);
      }

      // Subtle cinema vignette & film grain
      float vigDist = length(uv - 0.5);
      col *= 1.0 - smoothstep(0.32, 0.86, vigDist) * uVignette;
      float grainVal = (rand(uv * 320.0 + fract(uTime)) - 0.5) * uGrain;
      col += grainVal;

      // 3) Heart Iris Mask when uHeartIris < 1.7
      if (uHeartIris < 1.65) {
        vec2 hp = (uv - vec2(0.5, 0.44)) * vec2(1.4, 2.1);
        float d = sdHeart(hp / max(0.03, uHeartIris));
        float mask = 1.0 - smoothstep(-0.04, 0.04, d);
        col = mix(vec3(0.04, 0.015, 0.025), col, mask);
      }

      // Filmic soft highlight roll-off to keep paper borders & text crisp
      float lum = max(max(col.r, col.g), col.b);
      if (lum > 0.85) {
        col = mix(col, col / (col + vec3(0.22)), smoothstep(0.85, 1.6, lum));
      }

      // Final fade down
      col *= (1.0 - clamp(uFadeOut, 0.0, 1.0));

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    }
  `,
};
