import * as THREE from "three";
import { PROJECTOR_BEAM_FRAG } from "./shaders.js";
import {
  buildGold100EmblemTexture,
  buildHeartGoldFoilTexture,
  buildHeartSpriteTexture,
  buildSparkleSpriteTexture,
} from "./polaroidFactory.js";

/** Shared clean curve helper for 2D/3D parametric heart points */
export function sampleHeartPoint(t, scaleX = 1, scaleY = 1) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return { x: (x / 16) * scaleX, y: (y / 16) * scaleY };
}

/** Generate wood grain table canvas texture for Scene 6 Top-Down Desk Drop */
export function buildWoodDeskTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, "#4e2e20");
  g.addColorStop(0.5, "#613928");
  g.addColorStop(1, "#3c2116");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Warm plank grains
  for (let i = 0; i < 90; i++) {
    const y = (i / 90) * 512;
    ctx.strokeStyle = i % 3 === 0 ? "rgba(35, 16, 10, 0.25)" : "rgba(180, 120, 82, 0.08)";
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + Math.sin(i) * 6, 340, y - Math.cos(i) * 6, 512, y);
    ctx.stroke();
  }

  // Soft warm table lamp pool in center
  const lamp = ctx.createRadialGradient(256, 256, 20, 256, 256, 320);
  lamp.addColorStop(0, "rgba(255, 224, 190, 0.22)");
  lamp.addColorStop(1, "rgba(0, 0, 0, 0.38)");
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.Texture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Build Scene 0: 3D Cream Envelope + Breakable Gold Wax Seal Shards */
export function createEnvelopeProp() {
  const group = new THREE.Group();

  // Cream linen envelope body
  const bodyGeo = new THREE.BoxGeometry(2.6, 1.8, 0.06);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: "#f8f0e4",
    roughness: 0.72,
    metalness: 0.05,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);

  // Inner warm golden glow letter inside envelope
  const innerMat = new THREE.MeshBasicMaterial({ color: "#ffe7bd" });
  const innerSheet = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), innerMat);
  innerSheet.position.z = 0.032;
  group.add(innerSheet);

  // Hinged Triangular Envelope Flap
  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, 0.9, 0.036);
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-1.3, 0);
  flapShape.lineTo(1.3, 0);
  flapShape.lineTo(0, -1.02);
  flapShape.closePath();
  const flapGeo = new THREE.ShapeGeometry(flapShape);
  const flapMat = new THREE.MeshStandardMaterial({
    color: "#efe2d0",
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const flap = new THREE.Mesh(flapGeo, flapMat);
  flapPivot.add(flap);
  group.add(flapPivot);

  // Shattering 4-Quadrant Burgundy & Gold Wax Seal ("100")
  const sealGroup = new THREE.Group();
  sealGroup.position.set(0, -0.04, 0.08);
  const sealShards = [];
  const shardColors = ["#8e1b3e", "#9e2349", "#a82a52", "#831637"];
  const shardOffsets = [
    [-0.14, 0.14],
    [0.14, 0.14],
    [-0.14, -0.14],
    [0.14, -0.14],
  ];
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 16, (i * Math.PI) / 2, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: shardColors[i],
        roughness: 0.35,
        metalness: 0.25,
      })
    );
    seg.userData.dir = new THREE.Vector3(shardOffsets[i][0] * 4.5, shardOffsets[i][1] * 4.5, 2.2);
    sealShards.push(seg);
    sealGroup.add(seg);
  }

  // Gold foil "100" seal medallion face
  const sealEmblemMat = new THREE.MeshBasicMaterial({
    map: buildGold100EmblemTexture(),
    transparent: true,
  });
  const sealEmblem = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.23), sealEmblemMat);
  sealEmblem.position.z = 0.012;
  sealGroup.add(sealEmblem);
  group.add(sealGroup);

  return { group, flapPivot, sealGroup, sealShards, sealEmblem };
}

/** Build Scene 3: Catenary Fairy String + 10 Glowing Bulbs + 7 Tiny Wooden Clips */
export function createStringLightsProp(bulbCount = 11, cardCount = 7) {
  const group = new THREE.Group();
  const points = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = -5.5 + t * 11.0;
    const sag = -Math.sin(t * Math.PI) * 0.65;
    points.push(new THREE.Vector3(x, 1.38 + sag, 0));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const wireGeo = new THREE.TubeGeometry(curve, 40, 0.015, 6, false);
  const wireMat = new THREE.MeshBasicMaterial({ color: "#4a3324" });
  group.add(new THREE.Mesh(wireGeo, wireMat));

  const bulbs = [];
  const bulbGeo = new THREE.SphereGeometry(0.085, 12, 12);
  for (let i = 0; i < bulbCount; i++) {
    const t = 0.06 + (i / (bulbCount - 1)) * 0.88;
    const pt = curve.getPointAt(t);
    const mat = new THREE.MeshBasicMaterial({ color: "#ffcf77" });
    const bulb = new THREE.Mesh(bulbGeo, mat);
    bulb.position.copy(pt).add(new THREE.Vector3(0, -0.07, 0));
    bulbs.push({ mesh: bulb, mat, basePos: pt.clone() });
    group.add(bulb);
  }

  // 7 tiny wooden clothespins hanging along string
  const clips = [];
  const clipGeo = new THREE.BoxGeometry(0.07, 0.22, 0.06);
  const clipMat = new THREE.MeshStandardMaterial({ color: "#b67e52", roughness: 0.8 });
  for (let i = 0; i < cardCount; i++) {
    const t = 0.1 + (i / (cardCount - 1)) * 0.8;
    const pt = curve.getPointAt(t);
    const clip = new THREE.Mesh(clipGeo, clipMat);
    clip.position.copy(pt).add(new THREE.Vector3(0, -0.06, 0.02));
    clips.push({ mesh: clip, t, anchor: pt.clone() });
    group.add(clip);
  }

  return { group, curve, bulbs, clips };
}

/** Build Scene 4: Pink-Violet Neon Ferris Ring for Night City Memories */
export function createNeonWheelProp() {
  const group = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(1.38, 0.042, 14, 64);
  const ringMat = new THREE.MeshBasicMaterial({ color: "#ff4db8" });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  group.add(ring);

  const innerRingGeo = new THREE.TorusGeometry(1.12, 0.018, 10, 64);
  const innerRingMat = new THREE.MeshBasicMaterial({ color: "#9f87ff" });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  group.add(innerRing);

  return { group, ring, ringMat, innerRingMat };
}

/** Build Scene 5: 35mm Cinema Screen Frame + Volumetric Projector Beam */
export function createProjectorRig(videoEl) {
  const group = new THREE.Group();

  const videoTex = new THREE.VideoTexture(videoEl);
  videoTex.colorSpace = THREE.SRGBColorSpace;
  videoTex.minFilter = THREE.LinearFilter;
  videoTex.magFilter = THREE.LinearFilter;

  // Video plane centered on 35mm perforated dark reel frame
  const reelBg = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 2.55),
    new THREE.MeshBasicMaterial({ color: "#12090d" })
  );
  group.add(reelBg);

  // Top & Bottom 35mm Sprocket Holes
  const holeGeo = new THREE.PlaneGeometry(0.11, 0.08);
  const holeMat = new THREE.MeshBasicMaterial({ color: "#f6e7d7", transparent: true, opacity: 0.72 });
  for (let x = -0.92; x <= 0.94; x += 0.22) {
    const hTop = new THREE.Mesh(holeGeo, holeMat);
    hTop.position.set(x, 1.15, 0.005);
    const hBot = new THREE.Mesh(holeGeo, holeMat);
    hBot.position.set(x, -1.15, 0.005);
    group.add(hTop, hBot);
  }

  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.76, 1.98),
    new THREE.MeshBasicMaterial({ map: videoTex })
  );
  screenMesh.position.z = 0.01;
  group.add(screenMesh);

  // Volumetric cone projector beam coming from upper-back toward the screen
  const beamGeo = new THREE.ConeGeometry(1.9, 5.2, 24, 1, true);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBass: { value: 0.2 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: PROJECTOR_BEAM_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.rotation.x = Math.PI * 0.5;
  beamMesh.position.set(0, 0.15, -2.55);
  group.add(beamMesh);

  return { group, videoTex, screenMesh, beamMat };
}

/**
 * Build Scene 7 Dense 66-Tile 3D Heart Collage (26 photos interleaved so adjacent tiles never match)
 * with Solid Gold-Foil "100" Reverse Medallion + Hero p16 Centerpiece.
 */
export function createDenseHeartCollageProp(photos, mediaPool) {
  const group = new THREE.Group();
  const tiles = [];

  // Build 66 tile coordinates packed across outer contour (34), middle band (22), inner band (10)
  const slots = [];
  const rings = [
    { count: 34, sx: 1.52, sy: 1.44, z: 0.0 },
    { count: 22, sx: 1.06, sy: 1.0, z: 0.05 },
    { count: 10, sx: 0.62, sy: 0.58, z: 0.09 },
  ];
  rings.forEach((ring, rIdx) => {
    for (let i = 0; i < ring.count; i++) {
      const t = ((i + rIdx * 0.37) / ring.count) * Math.PI * 2;
      const p = sampleHeartPoint(t, ring.sx, ring.sy);
      slots.push({ x: p.x, y: p.y + 0.1, z: ring.z + (i % 2) * 0.018 });
    }
  });

  // Interleave photos stride-wise so neighboring slots never display identical photos
  const nonHero = photos.filter((p) => !p.isHero);
  const miniGeo = new THREE.PlaneGeometry(0.24, 0.28);

  for (let i = 0; i < slots.length; i++) {
    const p = nonHero[(i * 7) % nonHero.length];
    const entry = mediaPool.getEntry(p.id);
    const mat = new THREE.MeshBasicMaterial({
      map: entry?.fullTex || null,
      transparent: true,
      opacity: 1,
      side: THREE.FrontSide,
    });
    const tile = new THREE.Mesh(miniGeo, mat);
    const slot = slots[i];
    tile.userData.target = new THREE.Vector3(slot.x, slot.y, slot.z);
    tile.userData.startAngle = Math.random() * Math.PI * 2;
    tile.position.copy(tile.userData.target);
    tiles.push(tile);
    group.add(tile);
  }

  // Large centered Hero p16 card at front of Heart Collage
  const heroEntry = mediaPool.getEntry(photos.find((p) => p.isHero)?.id || photos[0].id);
  const heroFront = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 1.1),
    new THREE.MeshBasicMaterial({
      map: heroEntry?.fullTex || null,
      transparent: true,
      side: THREE.FrontSide,
    })
  );
  heroFront.position.set(0, 0.08, 0.16);
  group.add(heroFront);

  // Reverse Gold-Foil "100" Heart Backing displayed cleanly when whole Heart rotates 360deg
  const goldHeartShape = new THREE.Shape();
  for (let i = 0; i <= 48; i++) {
    const t = (i / 48) * Math.PI * 2;
    const pt = sampleHeartPoint(t, 1.62, 1.54);
    if (i === 0) goldHeartShape.moveTo(pt.x, pt.y + 0.08);
    else goldHeartShape.lineTo(pt.x, pt.y + 0.08);
  }
  const backGeo = new THREE.ShapeGeometry(goldHeartShape);
  // Normalize UVs on ShapeGeometry cleanly into [0..1]
  const posAttr = backGeo.attributes.position;
  const uvs = [];
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    uvs.push(1.0 - (x + 1.65) / 3.3, (y + 1.65) / 3.3);
  }
  backGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));

  const goldBackMat = new THREE.MeshBasicMaterial({
    map: buildHeartGoldFoilTexture(),
    side: THREE.BackSide,
    transparent: true,
  });
  const goldBackMesh = new THREE.Mesh(backGeo, goldBackMat);
  goldBackMesh.position.z = -0.025;
  group.add(goldBackMesh);

  return { group, tiles, heroFront, goldBackMesh };
}

/** Build 100 Tiny Glowing Heart Burst Sprites (Scene 7 explosion -> Scene 8 convergence) */
export function createHundredHeartsExplosion() {
  const count = 100;
  const heartTex = buildHeartSpriteTexture();
  const group = new THREE.Group();
  const sprites = [];
  const palette = ["#ff7494", "#ffe596", "#ffb3c6", "#f6d365", "#ffffff"];

  for (let i = 0; i < count; i++) {
    const col = new THREE.Color(palette[i % palette.length]).multiplyScalar(1.42);
    const mat = new THREE.SpriteMaterial({
      map: heartTex,
      color: col,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const speed = 1.6 + (i % 5) * 0.45;
    sp.userData.vel = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta) * speed,
      Math.cos(phi) * speed * 0.85 + 0.3,
      Math.sin(phi) * Math.sin(theta) * 0.9
    );
    sp.scale.setScalar(0.14 + (i % 3) * 0.04);
    sprites.push(sp);
    group.add(sp);
  }

  return { group, sprites };
}

/** Ambient multi-color GPU sparkle particle system with Bass Scaling & Auto-Degrade cap */
export function createAmbientParticles(maxCount = 260) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(maxCount * 3);
  const seeds = new Float32Array(maxCount);

  for (let i = 0; i < maxCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 9.0;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 11.0;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 10.0 - 1.5;
    seeds[i] = Math.random();
  }

  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.11,
    map: buildSparkleSpriteTexture(),
    color: new THREE.Color("#ffd8a8"),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  let activeCount = maxCount;

  function setActiveFraction(fraction) {
    activeCount = Math.max(20, Math.round(maxCount * fraction));
    geo.setDrawRange(0, activeCount);
  }

  function update(dt, bass, color, vx = 0.05, vy = 0.35) {
    mat.color.copy(color).multiplyScalar(1.32);
    mat.size = 0.085 + bass * 0.095;
    const pos = geo.attributes.position.array;
    const speedScale = 1 + bass * 0.85;
    for (let i = 0; i < activeCount; i++) {
      const idx = i * 3;
      const sway = Math.sin(performance.now() * 0.001 + seeds[i] * 6.28) * 0.14;
      pos[idx] += (vx + sway) * dt * speedScale;
      pos[idx + 1] += vy * dt * speedScale;
      if (pos[idx + 1] > 5.8) pos[idx + 1] = -5.8;
      if (pos[idx + 1] < -5.8) pos[idx + 1] = 5.8;
      if (pos[idx] > 4.6) pos[idx] = -4.6;
      if (pos[idx] < -4.6) pos[idx] = 4.6;
    }
    geo.attributes.position.needsUpdate = true;
  }

  return { points, mat, setActiveFraction, update };
}

/** 3D Gold Foil "100" Mesh with Diagonal Moving Light Sweep (Scene 7 Climax) */
export function createGold100Plane() {
  const mat = new THREE.MeshBasicMaterial({
    map: buildGold100EmblemTexture(),
    color: new THREE.Color("#fff3cc").multiplyScalar(1.45),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.15), mat);
  return { mesh, mat };
}
