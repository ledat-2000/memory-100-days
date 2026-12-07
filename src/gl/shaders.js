/**
 * Romantic Korean/Taiwanese Ballad MV Shaders (60fps mobile WebGL):
 * - Unified Kodak Portra warm film LUT across all 26 photos + video
 * - Aspect-safe cover crop anchored on face `objectPosition` + subtle 2.5D depth breathing
 * - GPU Golden Dust Convergence shader (Scene 1 & Scene 8)
 * - Strictly 3 soft transitions: Warm Light Leak cross-dissolve, Dreamy glow dissolve, Warm Cream Bloom expand/fade
 *   (Zero Heart Iris, zero Whip-Pan, zero Chromatic Aberration, zero Burn scratches)
 */

const GLSL_PORTRA_LUT = /* glsl */ `
  vec3 applyKodakPortra(vec3 c) {
    // Softly lift shadow black point into warm espresso-burgundy (never crushed harsh black)
    vec3 outCol = c * 0.90 + vec3(0.036, 0.022, 0.020);
    // Soft highlight roll-off (gentle film S-curve contrast)
    outCol = outCol / (0.86 + outCol * 0.24);
    float luma = dot(outCol, vec3(0.299, 0.587, 0.114));
    float midMask = clamp(4.0 * luma * (1.0 - luma), 0.0, 1.0);
    // Warm rosy peach skin bias & creamy amber highlights, gently cooling harsh blue casts
    outCol.r += 0.034 * midMask + 0.015 * luma;
    outCol.g += 0.014 * midMask + 0.008 * luma;
    outCol.b -= 0.014 * (1.0 - luma) + 0.010 * luma;
    return clamp(outCol, 0.0, 1.0);
  }
`;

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

    float rx = pos.x;
    float ry = pos.y;
    float paperBow = uBend * (rx * rx * 0.28 + sin(ry * 2.0) * 0.08);
    float gentleSway = uFlutter * sin(uTime * 1.9 + ry * 2.2 + rx * 1.1) * (0.45 - ry * 0.45);
    pos.z += paperBow + gentleSway;

    vShade = clamp(0.97 + paperBow * 0.2, 0.88, 1.04);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const POLAROID_FRONT_FRAG = /* glsl */ `
  uniform sampler2D uPhotoTex;
  uniform sampler2D uBlurTex;
  uniform sampler2D uChinTex;
  uniform vec2 uUvScale;
  uniform vec2 uUvOffset;
  uniform vec2 uFocus;
  uniform vec2 uParallax;
  uniform float uBorderless;
  uniform float uDofMix;
  uniform float uDevelop;
  uniform float uMelt;
  uniform float uOpacity;
  uniform float uRimGlow;
  uniform vec3 uGlowColor;
  uniform float uDarkTint;
  varying vec2 vUv;
  varying float vShade;

  ${GLSL_PORTRA_LUT}

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec3 sampleCoverPhoto(sampler2D tex, vec2 winUv) {
    vec2 baseUv = uUvOffset + winUv * uUvScale;
    // Smooth 2.5D depth-map approximation anchored around face center uFocus
    vec2 toFace = (baseUv - uFocus) * vec2(1.15, 0.92);
    float subjMask = exp(-dot(toFace, toFace) * 3.8);
    float depthBias = subjMask * 0.65 + (1.0 - winUv.y) * 0.2 - 0.35;
    vec2 shifted = clamp(baseUv + uParallax * depthBias, vec2(0.003), vec2(0.997));
    return texture2D(tex, shifted).rgb;
  }

  void main() {
    bool inWindow = uBorderless > 0.5
      ? (vUv.x >= 0.015 && vUv.x <= 0.985 && vUv.y >= 0.015 && vUv.y <= 0.985)
      : (vUv.x >= 0.068 && vUv.x <= 0.932 && vUv.y >= 0.22 && vUv.y <= 0.932);

    vec3 paperBase = vec3(0.95, 0.91, 0.86) * vShade;
    paperBase += (hash12(vUv * 380.0) - 0.5) * 0.012;

    vec4 chinSample = uBorderless > 0.5 ? vec4(0.0) : texture2D(uChinTex, vUv);
    vec3 color = mix(paperBase, chinSample.rgb, chinSample.a);
    float alpha = uOpacity;

    if (inWindow) {
      vec2 pUv = uBorderless > 0.5
        ? vec2((vUv.x - 0.015) / 0.97, (vUv.y - 0.015) / 0.97)
        : vec2((vUv.x - 0.068) / (0.932 - 0.068), (vUv.y - 0.22) / (0.932 - 0.22));

      vec3 sharpCol = applyKodakPortra(sampleCoverPhoto(uPhotoTex, pUv));
      vec3 blurCol = applyKodakPortra(sampleCoverPhoto(uBlurTex, pUv));
      vec3 photoCol = mix(sharpCol, blurCol, clamp(uDofMix, 0.0, 1.0));

      // Safe ordered-edge film develop (never edge0 > edge1)
      if (uDevelop < 0.999) {
        float dist = length((pUv - 0.5) * vec2(1.0, 1.15));
        float revealR = clamp(uDevelop, 0.0, 1.0) * 1.45;
        float e0 = max(0.0, revealR - 0.45);
        float e1 = e0 + 0.45;
        float front = 1.0 - smoothstep(e0, e1, dist);
        vec3 warmCream = vec3(0.98, 0.91, 0.82);
        photoCol = mix(warmCream, photoCol, front);
      }

      // Luminance-melt soft dissolve (strictly ordered smoothstep)
      if (uMelt > 0.001) {
        float lum = dot(photoCol, vec3(0.299, 0.587, 0.114));
        float meltT = clamp(uMelt, 0.0, 1.0);
        float mEdge0 = clamp(meltT * 1.25 - 0.25, 0.0, 1.0);
        float mEdge1 = min(1.02, mEdge0 + 0.28);
        float dissolveAlpha = 1.0 - smoothstep(mEdge0, mEdge1, lum * 0.65 + hash12(floor(pUv * 80.0)) * 0.35);
        alpha *= dissolveAlpha;
        photoCol = mix(photoCol, vec3(1.0, 0.90, 0.76), meltT * 0.45);
      }

      if (uBorderless > 0.5) {
        // Gentle vignette border on fullscreen 2.5D Scene 6 photos
        float borderFade = smoothstep(0.0, 0.04, min(min(pUv.x, 1.0 - pUv.x), min(pUv.y, 1.0 - pUv.y)));
        float cornerVignette = 1.0 - smoothstep(0.42, 0.92, length(pUv - 0.5)) * 0.24;
        photoCol *= cornerVignette;
        alpha *= borderFade;
      }

      color = photoCol * vShade;
    } else if (uMelt > 0.001) {
      alpha *= (1.0 - clamp(uMelt * 1.15, 0.0, 1.0));
    }

    // Soft distant background card dimming (for background cards in Scene 2)
    color = mix(color, color * vec3(0.46, 0.34, 0.35), clamp(uDarkTint, 0.0, 1.0));

    // Gentle warm golden edge halo
    float edgeX = min(vUv.x, 1.0 - vUv.x);
    float edgeY = min(vUv.y, 1.0 - vUv.y);
    float edgeMask = 1.0 - smoothstep(0.0, 0.042, min(edgeX, edgeY));
    color += uGlowColor * edgeMask * uRimGlow * 0.16;

    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`;

export const VIDEO_PORTRA_FRAG = /* glsl */ `
  uniform sampler2D uVideoTex;
  uniform vec2 uParallax;
  uniform float uOpacity;
  uniform float uMelt;
  varying vec2 vUv;

  ${GLSL_PORTRA_LUT}

  void main() {
    bool inWindow = (vUv.x >= 0.068 && vUv.x <= 0.932 && vUv.y >= 0.22 && vUv.y <= 0.932);
    vec3 color = vec3(0.95, 0.91, 0.86);

    if (inWindow) {
      vec2 pUv = vec2(
        (vUv.x - 0.068) / (0.932 - 0.068),
        (vUv.y - 0.22) / (0.932 - 0.22)
      );
      vec2 sampleUv = clamp(pUv + uParallax * 0.35, vec2(0.003), vec2(0.997));
      color = applyKodakPortra(texture2D(uVideoTex, sampleUv).rgb);
      float vig = 1.0 - smoothstep(0.38, 0.85, length(pUv - 0.5)) * 0.24;
      color *= vig;
    }

    float edgeX = min(vUv.x, 1.0 - vUv.x);
    float edgeY = min(vUv.y, 1.0 - vUv.y);
    float halo = 1.0 - smoothstep(0.0, 0.045, min(edgeX, edgeY));
    color += vec3(1.0, 0.88, 0.72) * halo * 0.08;

    float alpha = uOpacity * (1.0 - clamp(uMelt, 0.0, 1.0));
    gl_FragColor = vec4(color, alpha);
  }
`;

export const POSTCARD_BACK_FRAG = /* glsl */ `
  uniform sampler2D uBackTex;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vShade;

  void main() {
    vec4 tex = texture2D(uBackTex, vec2(1.0 - vUv.x, vUv.y));
    vec3 col = tex.rgb * 0.92 * vShade;
    gl_FragColor = vec4(col, uOpacity * tex.a);
  }
`;

export const PHOTO_DUST_VERT = /* glsl */ `
  attribute vec3 aTarget;
  attribute vec3 aColor;
  attribute float aSeed;
  uniform float uProgress;
  uniform float uTime;
  uniform float uPointSize;
  varying vec3 vColor;
  varying float vProgress;
  varying float vSeed;

  void main() {
    vColor = aColor;
    vSeed = aSeed;

    // Stagger each grain gently so dust sweeps seamlessly into the portrait
    float p = clamp((uProgress - aSeed * 0.26) / 0.74, 0.0, 1.0);
    // Smooth sine-in-out ease
    float ease = 0.5 - 0.5 * cos(3.14159265 * p);
    vProgress = ease;

    vec3 startPos = position;
    // Gentle romantic orbital arc while flying inward
    float arc = sin(ease * 3.14159265);
    float angle = (aSeed - 0.5) * 1.4 * (1.0 - ease);
    vec3 pos = mix(startPos, aTarget, ease);
    pos.x += sin(uTime * 1.1 + aSeed * 6.28) * 0.18 * (1.0 - ease) + sin(angle) * 0.22 * arc;
    pos.y += cos(uTime * 0.9 + aSeed * 6.28) * 0.16 * (1.0 - ease) + arc * 0.16;
    pos.z += arc * 0.35;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float sizeFactor = mix(1.45, 0.85, ease);
    gl_PointSize = clamp((uPointSize * sizeFactor) / max(0.8, -mvPos.z), 1.5, 18.0);
  }
`;

export const PHOTO_DUST_FRAG = /* glsl */ `
  uniform sampler2D uSpriteTex;
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vProgress;
  varying float vSeed;

  ${GLSL_PORTRA_LUT}

  void main() {
    vec4 sp = texture2D(uSpriteTex, gl_PointCoord);
    if (sp.a < 0.02) discard;

    vec3 goldCol = mix(vec3(1.25, 1.05, 0.80), vec3(1.12, 0.82, 0.88), step(0.75, vSeed));
    vec3 trueCol = applyKodakPortra(vColor) * 1.18;
    vec3 col = mix(goldCol, trueCol, smoothstep(0.45, 0.95, vProgress));
    float alpha = sp.a * uOpacity * (0.85 + 0.15 * vProgress);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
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
    vec3 col = mix(uBotColor, uTopColor, smoothstep(0.06, 0.94, vUv.y));
    float glow = exp(-length((vUv - uSpotPos) * vec2(0.85, 1.25)) * 2.5);
    col += uAccentColor * glow * (0.12 + uSpotGlow * 0.26);
    float breath = 0.008 * sin(uTime * 1.1 + vUv.y * 2.4);
    gl_FragColor = vec4(max(col + breath, vec3(0.0)), 1.0);
  }
`;

/**
 * Romantic Ballad Post-Processing ShaderPass:
 * - Soft Kodak fine film grain & gentle edge vignette
 * - ONLY the 3 approved gentle transitions:
 *   1) uLeak: Warm golden-peach Light Leak & Cross-Dissolve wave
 *   2) uDreamy: GL-transition "dreamy" silky defocus + warm golden bloom
 *   3) uWarmBloom: Expanding warm cream-white center glow -> soft fade
 */
export const CinemaPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.022 },
    uVignette: { value: 0.34 },
    uLeak: { value: 0 },
    uLeakSide: { value: 1 },
    uDreamy: { value: 0 },
    uWarmBloom: { value: 0 },
    uFadeOut: { value: 0 },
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
    uniform float uGrain;
    uniform float uVignette;
    uniform float uLeak;
    uniform float uLeakSide;
    uniform float uDreamy;
    uniform float uWarmBloom;
    uniform float uFadeOut;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      vec3 col = texture2D(tDiffuse, uv).rgb;

      // 1) GL-Transition "Dreamy" (soft radial silk blur + champagne glow veil across ~1.2s)
      if (uDreamy > 0.002) {
        float bell = sin(clamp(uDreamy, 0.0, 1.0) * 3.14159265);
        float sh = 0.0055 * bell;
        vec2 wave = vec2(sin(uv.y * 5.0 + uDreamy * 4.0), cos(uv.x * 4.0 - uDreamy * 3.0)) * 0.004 * bell;
        vec3 blurTap = (
          texture2D(tDiffuse, uv + wave + vec2(sh, sh)).rgb +
          texture2D(tDiffuse, uv + wave + vec2(-sh, sh)).rgb +
          texture2D(tDiffuse, uv + wave + vec2(sh, -sh)).rgb +
          texture2D(tDiffuse, uv + wave + vec2(-sh, -sh)).rgb
        ) * 0.25;
        col = mix(col, blurTap, bell * 0.72);
        col += vec3(0.32, 0.22, 0.16) * bell * 0.32;
      }

      // 2) Warm Light Leak & Cross-Dissolve Wash
      if (uLeak > 0.002) {
        float bell = sin(clamp(uLeak, 0.0, 1.0) * 3.14159265);
        float lx = uLeakSide > 0.0 ? (1.0 - uv.x * 0.85) : (0.15 + uv.x * 0.85);
        float leakBand = exp(-pow(abs(uv.x - (0.5 - 0.32 * uLeakSide)) * 2.1, 2.0)) * (0.45 + 0.55 * uv.y);
        float streak = exp(-abs(uv.x * 0.7 + uv.y * 0.55 - (0.35 + uLeak * 0.65)) * 4.2);
        vec3 warmGold = vec3(1.0, 0.84, 0.62);
        vec3 warmRose = vec3(0.96, 0.71, 0.76);
        col += mix(warmRose, warmGold, clamp(lx, 0.0, 1.0)) * (leakBand * 0.38 + streak * 0.28) * bell;
      }

      // 3) Soft Warm Cream-White Expanding Bloom -> Soft Fade (never opaque flat fog)
      if (uWarmBloom > 0.002) {
        float bell = sin(clamp(uWarmBloom, 0.0, 1.0) * 3.14159265);
        float rDist = length((uv - vec2(0.5, 0.5)) * vec2(0.85, 1.18));
        float radius = 0.18 + clamp(uWarmBloom, 0.0, 1.0) * 0.95;
        float glow = exp(-pow(rDist / max(0.15, radius), 2.0) * 1.55);
        vec3 creamGlow = vec3(1.0, 0.91, 0.78);
        col = mix(col, creamGlow, glow * bell * 0.24);
        col += vec3(0.24, 0.18, 0.12) * glow * bell;
      }

      // Gentle dark romantic vignette & subtle film grain
      float vigDist = length(uv - 0.5);
      col *= 1.0 - smoothstep(0.36, 0.92, vigDist) * uVignette;
      float grainVal = (rand(uv * 320.0 + fract(uTime)) - 0.5) * uGrain;
      col += grainVal;

      // Soft highlight roll-off to keep faces natural and whites warm cream
      float lum = max(max(col.r, col.g), col.b);
      if (lum > 0.88) {
        col = mix(col, col / (col + vec3(0.26)), smoothstep(0.88, 1.65, lum));
      }

      // Smooth fade toward wine-dark #1a0d10 at final end
      vec3 endDark = vec3(0.102, 0.051, 0.063);
      col = mix(col, endDark, clamp(uFadeOut, 0.0, 1.0));

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    }
  `,
};
