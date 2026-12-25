import * as THREE from "three";
import { random } from "remotion";

export interface FlashlightTextureBundle {
  knurlAlbedoMap: THREE.CanvasTexture;
  knurlBumpMap: THREE.CanvasTexture;
  knurlRoughnessMap: THREE.CanvasTexture;
  metalAlbedoMap: THREE.CanvasTexture;
  metalBumpMap: THREE.CanvasTexture;
  metalRoughnessMap: THREE.CanvasTexture;
  ledDieMap: THREE.CanvasTexture;
}

let bundleCache: FlashlightTextureBundle | null = null;
let dustMoteTexCache: THREE.CanvasTexture | null = null;
let bokehRingTexCache: THREE.CanvasTexture | null = null;

const makeCanvas = (w: number, h: number): HTMLCanvasElement => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

// Generates 1024x1024 procedural PBR maps: CNC diamond knurling, anodized gunmetal edge-wear, and quad-core LED die.
export const getFlashlightTextureBundle = (): FlashlightTextureBundle => {
  if (bundleCache) {
    return bundleCache;
  }

  // 1. 1024x1024 Diamond Knurling + Anodized Gunmetal Barrel Maps
  const kSize = 1024;
  const kAlbedoC = makeCanvas(kSize, kSize);
  const kBumpC = makeCanvas(kSize, kSize);
  const kRoughC = makeCanvas(kSize, kSize);

  const aData = new Uint8ClampedArray(kSize * kSize * 4);
  const bData = new Uint8ClampedArray(kSize * kSize * 4);
  const rData = new Uint8ClampedArray(kSize * kSize * 4);

  const freqU = 34; // Circumferential diamond pitch
  const freqV = 22; // Longitudinal diamond pitch

  for (let y = 0; y < kSize; y++) {
    const v = y / kSize;
    // Knurling sits cleanly inside the central grip band (v in [0.08..0.92]); end collars stay machined smooth with wear.
    const inKnurl = v > 0.075 && v < 0.925;
    const edgeBevelBand =
      Math.exp(-Math.pow((v - 0.075) / 0.012, 2)) +
      Math.exp(-Math.pow((v - 0.925) / 0.012, 2));

    for (let x = 0; x < kSize; x++) {
      const u = x / kSize;
      const idx = (y * kSize + x) * 4;

      // Fine CNC lathe turning grain + deterministic micro-speckle
      const lathe = Math.sin(y * 1.35) * 0.02;
      const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const noise = (h - Math.floor(h) - 0.5) * 0.035;

      let height = 0.52 + lathe + noise;
      let peakWear = edgeBevelBand * 0.65;

      if (inKnurl) {
        // Intersecting 45-degree diagonal diamond flutes -> crisp chamfered pyramid grid.
        const d1 = u * freqU + v * freqV;
        const d2 = u * freqU - v * freqV;
        const tri1 = 1 - Math.abs((d1 - Math.floor(d1)) * 2 - 1);
        const tri2 = 1 - Math.abs((d2 - Math.floor(d2)) * 2 - 1);
        const pyramid = Math.min(tri1, tri2);
        // Flat machined diamond plateau at top of each knurl tooth catches razor highlights.
        const plateau = Math.min(1, pyramid * 1.48);
        const groove = Math.pow(plateau, 1.35);
        height = 0.08 + groove * 0.88 + noise * 0.4;
        // Subtle silver edge wear right on diamond crown plateaus.
        peakWear = Math.max(peakWear, Math.max(0, (plateau - 0.82) / 0.18) * 0.42);
      }

      // Anodized gunmetal base (#181B20) -> worn brushed alloy (#4A505A) on diamond tips & bevel shoulders.
      const valleyAO = inKnurl ? 0.58 + height * 0.48 : 0.96;
      const rCol = (24 * valleyAO + peakWear * 54 + noise * 18);
      const gCol = (27 * valleyAO + peakWear * 58 + noise * 18);
      const bCol = (32 * valleyAO + peakWear * 66 + noise * 20);

      aData[idx] = Math.max(0, Math.min(255, Math.round(rCol)));
      aData[idx + 1] = Math.max(0, Math.min(255, Math.round(gCol)));
      aData[idx + 2] = Math.max(0, Math.min(255, Math.round(bCol)));
      aData[idx + 3] = 255;

      const bByte = Math.max(0, Math.min(255, Math.round(height * 255)));
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      // Roughness: dark grooves matte (~0.76), anodized body satin (~0.44), worn peaks shiny brushed metal (~0.20).
      const rough = inKnurl
        ? 0.76 - height * 0.34 - peakWear * 0.24
        : 0.42 - peakWear * 0.22 + noise;
      const rByte = Math.max(40, Math.min(225, Math.round(rough * 255)));
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;
    }
  }

  const kaCtx = kAlbedoC.getContext("2d")!;
  const kbCtx = kBumpC.getContext("2d")!;
  const krCtx = kRoughC.getContext("2d")!;
  kaCtx.putImageData(new ImageData(aData, kSize, kSize), 0, 0);
  kbCtx.putImageData(new ImageData(bData, kSize, kSize), 0, 0);
  krCtx.putImageData(new ImageData(rData, kSize, kSize), 0, 0);

  // Overlay crisp deterministic tactical micro-scratches across anodized barrel.
  for (let i = 0; i < 85; i++) {
    const sx = random(`ksc-x-${i}`) * kSize;
    const sy = random(`ksc-y-${i}`) * kSize;
    const len = 16 + random(`ksc-l-${i}`) * 75;
    const ang = (random(`ksc-a-${i}`) - 0.5) * 0.65;
    const ex = sx + Math.cos(ang) * len;
    const ey = sy + Math.sin(ang) * len;

    kaCtx.strokeStyle = "rgba(110, 120, 138, 0.34)";
    kaCtx.lineWidth = 1.1;
    kaCtx.beginPath();
    kaCtx.moveTo(sx, sy);
    kaCtx.lineTo(ex, ey);
    kaCtx.stroke();

    kbCtx.strokeStyle = "rgba(40, 40, 40, 0.55)";
    kbCtx.lineWidth = 1.2;
    kbCtx.beginPath();
    kbCtx.moveTo(sx, sy);
    kbCtx.lineTo(ex, ey);
    kbCtx.stroke();

    krCtx.strokeStyle = "rgba(55, 55, 55, 0.6)";
    krCtx.lineWidth = 1.3;
    krCtx.beginPath();
    krCtx.moveTo(sx, sy);
    krCtx.lineTo(ex, ey);
    krCtx.stroke();
  }

  const knurlAlbedoMap = new THREE.CanvasTexture(kAlbedoC);
  knurlAlbedoMap.colorSpace = THREE.SRGBColorSpace;
  knurlAlbedoMap.wrapS = THREE.RepeatWrapping;
  knurlAlbedoMap.anisotropy = 8;

  const knurlBumpMap = new THREE.CanvasTexture(kBumpC);
  knurlBumpMap.wrapS = THREE.RepeatWrapping;
  knurlBumpMap.anisotropy = 8;

  const knurlRoughnessMap = new THREE.CanvasTexture(kRoughC);
  knurlRoughnessMap.wrapS = THREE.RepeatWrapping;
  knurlRoughnessMap.anisotropy = 8;

  // 2. 512x512 CNC Anodized Gunmetal (Head, Cooling Fins, Collar & Tail Cap) with micro-scratches + edge wear
  const mSize = 512;
  const mAlbedoC = makeCanvas(mSize, mSize);
  const mBumpC = makeCanvas(mSize, mSize);
  const mRoughC = makeCanvas(mSize, mSize);

  const maCtx = mAlbedoC.getContext("2d")!;
  const mbCtx = mBumpC.getContext("2d")!;
  const mrCtx = mRoughC.getContext("2d")!;

  maCtx.fillStyle = "#1B1F26";
  maCtx.fillRect(0, 0, mSize, mSize);
  mbCtx.fillStyle = "#808080";
  mbCtx.fillRect(0, 0, mSize, mSize);
  mrCtx.fillStyle = "#6C6C6C";
  mrCtx.fillRect(0, 0, mSize, mSize);

  // Subtle horizontal CNC machining bands
  for (let y = 0; y < mSize; y += 2) {
    const v = random(`cnc-${y}`) * 10;
    maCtx.fillStyle = `rgba(${28 + v}, ${32 + v}, ${40 + v}, 0.35)`;
    maCtx.fillRect(0, y, mSize, 1);
    const bv = Math.round(118 + random(`cncb-${y}`) * 22);
    mbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    mbCtx.fillRect(0, y, mSize, 1);
  }

  // Edge-wear metallic bands along top & bottom shoulders
  const wearGradTop = maCtx.createLinearGradient(0, 0, 0, 26);
  wearGradTop.addColorStop(0, "rgba(116, 128, 146, 0.55)");
  wearGradTop.addColorStop(1, "rgba(116, 128, 146, 0)");
  maCtx.fillStyle = wearGradTop;
  maCtx.fillRect(0, 0, mSize, 26);

  const wearGradBot = maCtx.createLinearGradient(0, mSize - 26, 0, mSize);
  wearGradBot.addColorStop(0, "rgba(116, 128, 146, 0)");
  wearGradBot.addColorStop(1, "rgba(116, 128, 146, 0.55)");
  maCtx.fillStyle = wearGradBot;
  maCtx.fillRect(0, mSize - 26, mSize, 26);

  // Fine tactical surface scuffs & specular wear scratches
  for (let i = 0; i < 65; i++) {
    const x1 = random(`msc-x-${i}`) * mSize;
    const y1 = random(`msc-y-${i}`) * mSize;
    const len = 14 + random(`msc-l-${i}`) * 58;
    const ang = (random(`msc-a-${i}`) - 0.5) * 0.5;
    const x2 = x1 + Math.cos(ang) * len;
    const y2 = y1 + Math.sin(ang) * len;

    maCtx.strokeStyle = "rgba(120, 132, 152, 0.32)";
    maCtx.lineWidth = 1;
    maCtx.beginPath();
    maCtx.moveTo(x1, y1);
    maCtx.lineTo(x2, y2);
    maCtx.stroke();

    mrCtx.strokeStyle = "rgba(48, 48, 48, 0.7)";
    mrCtx.lineWidth = 1.2;
    mrCtx.beginPath();
    mrCtx.moveTo(x1, y1);
    mrCtx.lineTo(x2, y2);
    mrCtx.stroke();
  }

  const metalAlbedoMap = new THREE.CanvasTexture(mAlbedoC);
  metalAlbedoMap.colorSpace = THREE.SRGBColorSpace;
  metalAlbedoMap.wrapS = THREE.RepeatWrapping;
  metalAlbedoMap.wrapT = THREE.RepeatWrapping;
  metalAlbedoMap.anisotropy = 8;

  const metalBumpMap = new THREE.CanvasTexture(mBumpC);
  metalBumpMap.wrapS = THREE.RepeatWrapping;
  metalBumpMap.wrapT = THREE.RepeatWrapping;

  const metalRoughnessMap = new THREE.CanvasTexture(mRoughC);
  metalRoughnessMap.wrapS = THREE.RepeatWrapping;
  metalRoughnessMap.wrapT = THREE.RepeatWrapping;

  // 3. 256x256 Authentic Quad-Core LED Emitter Die (CREE XHP70-style ceramic + 4 phosphor dies + gold bond pads)
  const ledC = makeCanvas(256, 256);
  const lCtx = ledC.getContext("2d")!;
  lCtx.fillStyle = "#1E222B";
  lCtx.fillRect(0, 0, 256, 256);
  // White ceramic emitter MCPCB substrate
  lCtx.fillStyle = "#D8DCE4";
  lCtx.fillRect(28, 28, 200, 200);
  // Gold perimeter contact busbars
  lCtx.fillStyle = "#D4A438";
  lCtx.fillRect(36, 36, 184, 14);
  lCtx.fillRect(36, 206, 184, 14);
  // Four bright yellow-gold phosphor emitter quadrants
  const quads: Array<[number, number]> = [
    [60, 62],
    [134, 62],
    [60, 134],
    [134, 134],
  ];
  for (const [qx, qy] of quads) {
    lCtx.fillStyle = "#FFCC33";
    lCtx.fillRect(qx, qy, 62, 60);
    lCtx.fillStyle = "#FFF2B2";
    lCtx.fillRect(qx + 6, qy + 6, 50, 48);
  }
  // Fine dark cross seam dividing the 4 LED cores
  lCtx.fillStyle = "#2A2418";
  lCtx.fillRect(122, 58, 12, 140);
  lCtx.fillRect(56, 122, 144, 12);

  const ledDieMap = new THREE.CanvasTexture(ledC);
  ledDieMap.colorSpace = THREE.SRGBColorSpace;

  bundleCache = {
    knurlAlbedoMap,
    knurlBumpMap,
    knurlRoughnessMap,
    metalAlbedoMap,
    metalBumpMap,
    metalRoughnessMap,
    ledDieMap,
  };
  return bundleCache;
};

// Crisp glowing dust mote sprite with hue-matched zero-alpha edge (no grey fringe).
export const getDustMoteTexture = (): THREE.CanvasTexture => {
  if (dustMoteTexCache) {
    return dustMoteTexCache;
  }
  const size = 64;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255, 252, 238, 1)");
  grad.addColorStop(0.38, "rgba(255, 236, 178, 0.85)");
  grad.addColorStop(0.75, "rgba(255, 198, 92, 0.25)");
  grad.addColorStop(1, "rgba(255, 198, 92, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  dustMoteTexCache = new THREE.CanvasTexture(c);
  dustMoteTexCache.colorSpace = THREE.SRGBColorSpace;
  return dustMoteTexCache;
};

// Soft cinematic optical bokeh halo ring texture for blind peak flare.
export const getBokehRingTexture = (): THREE.CanvasTexture => {
  if (bokehRingTexCache) {
    return bokehRingTexCache;
  }
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, "rgba(255, 248, 220, 0.28)");
  grad.addColorStop(0.55, "rgba(255, 214, 118, 0.14)");
  grad.addColorStop(0.84, "rgba(255, 235, 175, 0.65)");
  grad.addColorStop(0.92, "rgba(140, 235, 255, 0.35)");
  grad.addColorStop(1, "rgba(255, 175, 65, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bokehRingTexCache = new THREE.CanvasTexture(c);
  bokehRingTexCache.colorSpace = THREE.SRGBColorSpace;
  return bokehRingTexCache;
};

// Blender Cycles-inspired studio softbox PMREM environment map for anodized gunmetal, cooling fins, and mirror reflector.
export const createFlashlightStudioEnvMap = (
  renderer: THREE.WebGLRenderer,
): THREE.Texture => {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#131720");

  const addSoftbox = (
    color: string,
    pos: [number, number, number],
    scale: [number, number, number],
    rot: [number, number, number],
    boost: number,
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

  // 1. Wide cool-white overhead studio softbox (carves crisp cylindrical specular along barrel & cooling fins)
  addSoftbox("#F4F8FF", [-1.5, 7.5, 1.5], [14, 3.6, 1], [Math.PI / 2.15, 0, 0], 3.1);
  // 2. Front-left crisp key strip highlighting diamond knurling pyramids
  addSoftbox("#E2EEFF", [-6.5, 3.2, 5.5], [5.5, 7.5, 1], [0, 0.68, 0], 2.5);
  // 3. Warm tactical orange rim reflector from back-bottom separating dark gunmetal silhouette
  addSoftbox("#FF7A1A", [2.5, -5.8, -4.5], [10, 3.8, 1], [-Math.PI / 2.6, 0, 0], 2.9);
  // 4. Crisp right-side metallic edge kicker catching strike bezel & chrome reflector
  addSoftbox("#DCEBFF", [7.2, 2.2, 2.0], [4.0, 6.5, 1], [0, -Math.PI / 2.3, 0], 2.4);
  // 5. Cool gunmetal ambient floor bounce
  addSoftbox("#3E4C63", [0, -7.2, 3.0], [12, 8, 1], [-Math.PI / 2, 0, 0], 1.2);

  const rt = pmrem.fromScene(envScene, 0.032);
  pmrem.dispose();
  return rt.texture;
};
