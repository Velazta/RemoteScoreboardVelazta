import * as THREE from "three";
import { random } from "remotion";

export interface KatanaTextureBundle {
  bladeColorMap: THREE.CanvasTexture;
  bladeRoughnessMap: THREE.CanvasTexture;
  bladeMetalnessMap: THREE.CanvasTexture;
  bladeBumpMap: THREE.CanvasTexture;
  tsubaBumpMap: THREE.CanvasTexture;
  tsukaColorMap: THREE.CanvasTexture;
  tsukaBumpMap: THREE.CanvasTexture;
  tsukaRoughnessMap: THREE.CanvasTexture;
}

let katanaBundleCache: KatanaTextureBundle | null = null;
let emberTextureCache: THREE.CanvasTexture | null = null;
let inkFleckTextureCache: THREE.CanvasTexture | null = null;
let starGlintTextureCache: THREE.CanvasTexture | null = null;
let parryRingTextureCache: THREE.CanvasTexture | null = null;

const makeCanvas = (w: number, h: number): HTMLCanvasElement => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

// Shared wavy serrated hamon boundary function (u in [0..1] across width, v in [0..1] along length).
// Matches GLSL hamon function in Katana3D's progressive heat-edge shader.
export const evaluateHamonEdgeU = (v: number): number => {
  const wave1 = Math.sin(v * 46.0) * 0.055;
  const wave2 = Math.sin(v * 98.0 + 1.1) * 0.024;
  const serration = Math.abs(Math.sin(v * 28.0)) * 0.032;
  return 0.67 + wave1 + wave2 - serration;
};

// Generates high-resolution procedural PBR maps for the Black Nichirin blade, gunmetal-bronze tsuba, and wrapped tsuka.
export const getKatanaTextureBundle = (): KatanaTextureBundle => {
  if (katanaBundleCache) {
    return katanaBundleCache;
  }

  // 1. Blade PBR maps (512 width [mune -> ha], 1024 length [habaki -> kissaki]).
  const bw = 512;
  const bh = 1024;
  const bladeColorC = makeCanvas(bw, bh);
  const bladeRoughC = makeCanvas(bw, bh);
  const bladeMetalC = makeCanvas(bw, bh);
  const bladeBumpC = makeCanvas(bw, bh);

  const cData = new Uint8ClampedArray(bw * bh * 4);
  const rData = new Uint8ClampedArray(bw * bh * 4);
  const mData = new Uint8ClampedArray(bw * bh * 4);
  const bData = new Uint8ClampedArray(bw * bh * 4);

  for (let y = 0; y < bh; y++) {
    // Canvas y=0 corresponds to v=1 (tip) in Three.js flipY=true UV space.
    const v = 1 - y / (bh - 1);
    const hamonU = evaluateHamonEdgeU(v);

    for (let x = 0; x < bw; x++) {
      const u = x / (bw - 1);
      const idx = (y * bw + x) * 4;

      // Subtle forged brushed-steel grain running along blade length.
      const h1 = Math.sin(x * 19.31 + Math.floor(y / 14) * 43.17) * 43758.5453;
      const grain = (h1 - Math.floor(h1) - 0.5) * 14;
      const polishStreak = Math.sin(y * 0.72 + x * 0.08) * 4;

      // Crisp wavy/serrated transition from Black Nichirin flat into gleaming silver chrome ha.
      const distFromHamon = u - hamonU;
      const edgeBlend = Math.max(0, Math.min(1, (distFromHamon + 0.018) / 0.036));
      const hamonCrystalline = Math.exp(-Math.pow(distFromHamon / 0.022, 2));
      const shinogiHighlight = Math.exp(-Math.pow((u - 0.42) / 0.016, 2));

      // Albedo: deep black Nichirin (#0D0E12) on body, razor silver-chrome (#E6EEF8 -> #FFFFFF) on ha.
      const baseR = 13 + grain * 0.25 + shinogiHighlight * 28;
      const baseG = 14 + grain * 0.25 + shinogiHighlight * 31;
      const baseB = 19 + grain * 0.3 + shinogiHighlight * 38;

      const edgeR = 228 + polishStreak + (u > 0.93 ? 22 : 0);
      const edgeG = 236 + polishStreak + (u > 0.93 ? 18 : 0);
      const edgeB = 248 + polishStreak + (u > 0.93 ? 7 : 0);

      const cr = baseR * (1 - edgeBlend) + edgeR * edgeBlend + hamonCrystalline * 32;
      const cg = baseG * (1 - edgeBlend) + edgeG * edgeBlend + hamonCrystalline * 34;
      const cb = baseB * (1 - edgeBlend) + edgeB * edgeBlend + hamonCrystalline * 40;

      cData[idx] = Math.max(0, Math.min(255, Math.round(cr)));
      cData[idx + 1] = Math.max(0, Math.min(255, Math.round(cg)));
      cData[idx + 2] = Math.max(0, Math.min(255, Math.round(cb)));
      cData[idx + 3] = 255;

      // Roughness: satin-matte black Nichirin (~0.36) vs mirror-sharp chrome ha (~0.11).
      const roughVal =
        0.37 * (1 - edgeBlend) +
        0.11 * edgeBlend +
        hamonCrystalline * 0.09 +
        grain * 0.0025;
      const rByte = Math.max(24, Math.min(180, Math.round(roughVal * 255)));
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;

      // Metalness: forged black steel (~0.84) -> pure bright steel chrome (~0.98).
      const metalVal = 0.84 * (1 - edgeBlend) + 0.98 * edgeBlend;
      const mByte = Math.max(180, Math.min(252, Math.round(metalVal * 255)));
      mData[idx] = mByte;
      mData[idx + 1] = mByte;
      mData[idx + 2] = mByte;
      mData[idx + 3] = 255;

      // Bump: shinogi ridge line + brushed forge grain + crystalline hamon seam.
      const bumpVal =
        128 +
        grain * 1.15 +
        shinogiHighlight * 54 +
        hamonCrystalline * 24 -
        edgeBlend * 10;
      const bByte = Math.max(0, Math.min(255, Math.round(bumpVal)));
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;
    }
  }

  bladeColorC
    .getContext("2d")!
    .putImageData(new ImageData(cData, bw, bh), 0, 0);
  bladeRoughC
    .getContext("2d")!
    .putImageData(new ImageData(rData, bw, bh), 0, 0);
  bladeMetalC
    .getContext("2d")!
    .putImageData(new ImageData(mData, bw, bh), 0, 0);
  bladeBumpC
    .getContext("2d")!
    .putImageData(new ImageData(bData, bw, bh), 0, 0);

  const bladeColorMap = new THREE.CanvasTexture(bladeColorC);
  bladeColorMap.colorSpace = THREE.SRGBColorSpace;
  bladeColorMap.anisotropy = 8;

  const bladeRoughnessMap = new THREE.CanvasTexture(bladeRoughC);
  bladeRoughnessMap.anisotropy = 8;

  const bladeMetalnessMap = new THREE.CanvasTexture(bladeMetalC);
  bladeMetalnessMap.anisotropy = 8;

  const bladeBumpMap = new THREE.CanvasTexture(bladeBumpC);
  bladeBumpMap.anisotropy = 8;

  // 2. Weathered gunmetal-bronze tsuba hammered bump texture.
  const tsubaC = makeCanvas(256, 256);
  const tCtx = tsubaC.getContext("2d")!;
  tCtx.fillStyle = "#808080";
  tCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    const px = random(`tsuba-x-${i}`) * 256;
    const py = random(`tsuba-y-${i}`) * 256;
    const rad = 2 + random(`tsuba-r-${i}`) * 7;
    const bright = random(`tsuba-b-${i}`) > 0.5 ? 165 : 92;
    tCtx.fillStyle = `rgba(${bright},${bright},${bright},0.35)`;
    tCtx.beginPath();
    tCtx.arc(px, py, rad, 0, Math.PI * 2);
    tCtx.fill();
  }
  // Engraved concentric trim ring
  tCtx.strokeStyle = "#2E2E2E";
  tCtx.lineWidth = 5;
  tCtx.beginPath();
  tCtx.arc(128, 128, 96, 0, Math.PI * 2);
  tCtx.stroke();

  const tsubaBumpMap = new THREE.CanvasTexture(tsubaC);
  tsubaBumpMap.wrapS = THREE.RepeatWrapping;
  tsubaBumpMap.wrapT = THREE.RepeatWrapping;

  // 3. Tsuka (handle) black diamond tsuka-ito wrap with silver samegawa dots/diamonds.
  const tw = 512;
  const th = 512;
  const tsukaColorC = makeCanvas(tw, th);
  const tsukaBumpC = makeCanvas(tw, th);
  const tsukaRoughC = makeCanvas(tw, th);

  const tcCtx = tsukaColorC.getContext("2d")!;
  const tbCtx = tsukaBumpC.getContext("2d")!;
  const trCtx = tsukaRoughC.getContext("2d")!;

  // Base dark charcoal-black ito cord wrap
  tcCtx.fillStyle = "#0F1117";
  tcCtx.fillRect(0, 0, tw, th);
  tbCtx.fillStyle = "#B8B8B8";
  tbCtx.fillRect(0, 0, tw, th);
  trCtx.fillStyle = "#DBDBDB";
  trCtx.fillRect(0, 0, tw, th);

  // Subtle fabric cord ribbing
  for (let y = 0; y < th; y += 4) {
    tcCtx.fillStyle = y % 8 === 0 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.22)";
    tcCtx.fillRect(0, y, tw, 2);
  }

  // Crisscrossing tsuka-ito folds + recessed diamond windows showing bright silver samegawa studs.
  const rows = 9;
  const rowH = th / rows;
  const colCenters = [tw * 0.25, tw * 0.75];

  for (let r = 0; r < rows; r++) {
    const cy = (r + 0.5) * rowH;

    // Diagonal ito cord shadows
    tbCtx.strokeStyle = "#3C3C3C";
    tbCtx.lineWidth = 8;
    tbCtx.beginPath();
    tbCtx.moveTo(0, r * rowH);
    tbCtx.lineTo(tw, (r + 1) * rowH);
    tbCtx.moveTo(tw, r * rowH);
    tbCtx.lineTo(0, (r + 1) * rowH);
    tbCtx.stroke();

    for (const cx of colCenters) {
      const dx = 42;
      const dy = rowH * 0.36;

      // Dark diamond recess behind silver samegawa
      tcCtx.fillStyle = "#191D26";
      tcCtx.beginPath();
      tcCtx.moveTo(cx, cy - dy);
      tcCtx.lineTo(cx + dx, cy);
      tcCtx.lineTo(cx, cy + dy);
      tcCtx.lineTo(cx - dx, cy);
      tcCtx.closePath();
      tcCtx.fill();

      tbCtx.fillStyle = "#363636";
      tbCtx.beginPath();
      tbCtx.moveTo(cx, cy - dy);
      tbCtx.lineTo(cx + dx, cy);
      tbCtx.lineTo(cx, cy + dy);
      tbCtx.lineTo(cx - dx, cy);
      tbCtx.closePath();
      tbCtx.fill();

      // Gleaming silver samegawa diamond / stud dots inside each wrap window
      const dots: Array<[number, number, number]> = [
        [cx, cy, 8.5],
        [cx - 16, cy, 5.2],
        [cx + 16, cy, 5.2],
        [cx, cy - 11, 4.8],
        [cx, cy + 11, 4.8],
      ];
      for (const [px, py, pr] of dots) {
        tcCtx.fillStyle = "#D8E2EE";
        tcCtx.beginPath();
        tcCtx.arc(px, py, pr, 0, Math.PI * 2);
        tcCtx.fill();

        tbCtx.fillStyle = "#F0F0F0";
        tbCtx.beginPath();
        tbCtx.arc(px, py, pr, 0, Math.PI * 2);
        tbCtx.fill();

        trCtx.fillStyle = "#363636";
        trCtx.beginPath();
        trCtx.arc(px, py, pr, 0, Math.PI * 2);
        trCtx.fill();
      }

      // Raised black cord edge framing each diamond
      tcCtx.strokeStyle = "#08090C";
      tcCtx.lineWidth = 4;
      tcCtx.beginPath();
      tcCtx.moveTo(cx, cy - dy);
      tcCtx.lineTo(cx + dx, cy);
      tcCtx.lineTo(cx, cy + dy);
      tcCtx.lineTo(cx - dx, cy);
      tcCtx.closePath();
      tcCtx.stroke();
    }
  }

  const tsukaColorMap = new THREE.CanvasTexture(tsukaColorC);
  tsukaColorMap.colorSpace = THREE.SRGBColorSpace;
  tsukaColorMap.wrapS = THREE.RepeatWrapping;
  tsukaColorMap.wrapT = THREE.ClampToEdgeWrapping;

  const tsukaBumpMap = new THREE.CanvasTexture(tsukaBumpC);
  tsukaBumpMap.wrapS = THREE.RepeatWrapping;

  const tsukaRoughnessMap = new THREE.CanvasTexture(tsukaRoughC);
  tsukaRoughnessMap.wrapS = THREE.RepeatWrapping;

  katanaBundleCache = {
    bladeColorMap,
    bladeRoughnessMap,
    bladeMetalnessMap,
    bladeBumpMap,
    tsubaBumpMap,
    tsukaColorMap,
    tsukaBumpMap,
    tsukaRoughnessMap,
  };
  return katanaBundleCache;
};

// Alpha-safe glowing ember sprite for Hinoko particles.
export const getEmberSpriteTexture = (): THREE.CanvasTexture => {
  if (emberTextureCache) {
    return emberTextureCache;
  }
  const size = 64;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255, 252, 232, 1)");
  grad.addColorStop(0.32, "rgba(255, 209, 102, 0.96)");
  grad.addColorStop(0.65, "rgba(255, 107, 0, 0.72)");
  grad.addColorStop(1, "rgba(217, 4, 41, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  emberTextureCache = new THREE.CanvasTexture(c);
  emberTextureCache.colorSpace = THREE.SRGBColorSpace;
  return emberTextureCache;
};

// Crisp Sumi-e brush splatter fleck texture for dark anime ink accents.
export const getInkFleckTexture = (): THREE.CanvasTexture => {
  if (inkFleckTextureCache) {
    return inkFleckTextureCache;
  }
  const size = 64;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#0B0C10";
  ctx.beginPath();
  ctx.moveTo(8, 34);
  ctx.quadraticCurveTo(28, 12, 58, 28);
  ctx.quadraticCurveTo(38, 48, 14, 46);
  ctx.closePath();
  ctx.fill();

  inkFleckTextureCache = new THREE.CanvasTexture(c);
  inkFleckTextureCache.colorSpace = THREE.SRGBColorSpace;
  return inkFleckTextureCache;
};

// Blinding 4-point diamond cross-star parry glint texture (NormalBlending alpha-safe).
export const getParryStarGlintTexture = (): THREE.CanvasTexture => {
  if (starGlintTextureCache) {
    return starGlintTextureCache;
  }
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d")!;
  const mid = size / 2;

  // Tight golden-white hot core (hue-matched zero-alpha outer stop avoids grey halo on light backgrounds)
  const core = ctx.createRadialGradient(mid, mid, 2, mid, mid, 108);
  core.addColorStop(0, "rgba(255, 255, 255, 1)");
  core.addColorStop(0.24, "rgba(255, 245, 200, 0.96)");
  core.addColorStop(0.52, "rgba(255, 175, 55, 0.55)");
  core.addColorStop(0.82, "rgba(255, 107, 0, 0.12)");
  core.addColorStop(1, "rgba(255, 107, 0, 0)");
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  const drawDiamondSpike = (len: number, width: number, angle: number, color: string) => {
    ctx.save();
    ctx.translate(mid, mid);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, "rgba(255, 209, 102, 0)");
    g.addColorStop(0.35, color);
    g.addColorStop(0.5, "rgba(255, 255, 255, 1)");
    g.addColorStop(0.65, color);
    g.addColorStop(1, "rgba(255, 209, 102, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(0, -width);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, width);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Primary horizontal & vertical diamond flares + diagonal crisp accents
  drawDiamondSpike(250, 14, 0, "rgba(255, 209, 102, 0.92)");
  drawDiamondSpike(215, 12, Math.PI / 2, "rgba(255, 209, 102, 0.88)");
  drawDiamondSpike(135, 6, Math.PI / 4, "rgba(255, 107, 0, 0.82)");
  drawDiamondSpike(135, 6, -Math.PI / 4, "rgba(255, 107, 0, 0.82)");

  starGlintTextureCache = new THREE.CanvasTexture(c);
  starGlintTextureCache.colorSpace = THREE.SRGBColorSpace;
  return starGlintTextureCache;
};

// Razor-sharp Parry shockwave ring texture with hue-matched alpha-0 stops (zero grey rim).
export const getParryShockwaveTexture = (): THREE.CanvasTexture => {
  if (parryRingTextureCache) {
    return parryRingTextureCache;
  }
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 96, 128, 128, 126);
  grad.addColorStop(0, "rgba(255, 209, 102, 0)");
  grad.addColorStop(0.58, "rgba(255, 107, 0, 0.18)");
  grad.addColorStop(0.78, "rgba(255, 209, 102, 0.94)");
  grad.addColorStop(0.85, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.92, "rgba(217, 4, 41, 0.72)");
  grad.addColorStop(1, "rgba(217, 4, 41, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  parryRingTextureCache = new THREE.CanvasTexture(c);
  parryRingTextureCache.colorSpace = THREE.SRGBColorSpace;
  return parryRingTextureCache;
};

// Pure cool-steel studio PMREM reflections so the blade stays crisp silver chrome before Hinokami fire ignites at f15.
export const createKatanaStudioEnvMap = (
  renderer: THREE.WebGLRenderer,
): THREE.Texture => {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#161C28");

  const addPanel = (
    color: string,
    pos: [number, number, number],
    scale: [number, number, number],
    rot: [number, number, number],
    boost = 2.6,
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(boost),
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Sharp cool-steel overhead & back rim strip
  addPanel("#F4F9FF", [0, 7.5, -2.0], [14, 3.8, 1], [Math.PI / 2.2, 0, 0], 3.0);
  // Front-left cold studio softbox
  addPanel("#E2F0FF", [-6, 3.5, 5.5], [7, 7, 1], [0, 0.65, 0], 2.4);
  // Right cool silver kicker (keeps hamon pure silver-chrome before dynamic fire pointLight ignites)
  addPanel("#DCEBFF", [6.5, 1.0, 2.5], [5.5, 8, 1], [0, -Math.PI / 2.4, 0], 2.5);
  // Subtle deep steel left rim
  addPanel("#56709A", [-6.5, -2.0, -1.5], [4, 6, 1], [0, Math.PI / 2.4, 0], 1.6);
  // Cool slate floor bounce
  addPanel("#455772", [0, -6.5, 2], [12, 8, 1], [-Math.PI / 2, 0, 0], 1.4);

  const rt = pmrem.fromScene(envScene, 0.03);
  pmrem.dispose();
  return rt.texture;
};
