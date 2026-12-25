import * as THREE from "three";
import { random } from "remotion";

export interface SkullTextureBundle {
  armorColorMap: THREE.CanvasTexture;
  armorBumpMap: THREE.CanvasTexture;
  armorRoughnessMap: THREE.CanvasTexture;
  crackEmissiveMap: THREE.CanvasTexture;
  bladeColorMap: THREE.CanvasTexture;
  bladeBumpMap: THREE.CanvasTexture;
  bladeRoughnessMap: THREE.CanvasTexture;
  bladeEmissiveMap: THREE.CanvasTexture;
  shockwaveMap: THREE.CanvasTexture;
  shockwaveCrimsonMap: THREE.CanvasTexture;
  streakMap: THREE.CanvasTexture;
}

let cachedSkullBundle: SkullTextureBundle | null = null;

const makeCanvas = (w: number, h: number): HTMLCanvasElement => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

export const getSkullTextureBundle = (): SkullTextureBundle => {
  if (cachedSkullBundle) {
    return cachedSkullBundle;
  }

  // 1. PMGC/MPL MACHINED OBSIDIAN-TITANIUM ARMORED SKULL PBR MAPS (1024x1024) + MOLTEN CROWN FRACTURES
  const armC = makeCanvas(1024, 1024);
  const armB = makeCanvas(1024, 1024);
  const armR = makeCanvas(1024, 1024);
  const crackE = makeCanvas(1024, 1024);
  const acCtx = armC.getContext("2d")!;
  const abCtx = armB.getContext("2d")!;
  const arCtx = armR.getContext("2d")!;
  const ceCtx = crackE.getContext("2d")!;

  // Dark anodized gunmetal-titanium gradient (sleek esports trophy finish, zero plastic cartoon look)
  const metalGrad = acCtx.createLinearGradient(0, 0, 0, 1024);
  metalGrad.addColorStop(0, "#4B5364");
  metalGrad.addColorStop(0.28, "#343A48");
  metalGrad.addColorStop(0.62, "#232833");
  metalGrad.addColorStop(1, "#14171F");
  acCtx.fillStyle = metalGrad;
  acCtx.fillRect(0, 0, 1024, 1024);

  abCtx.fillStyle = "#808080";
  abCtx.fillRect(0, 0, 1024, 1024);
  arCtx.fillStyle = "#5C5C5C";
  arCtx.fillRect(0, 0, 1024, 1024);
  ceCtx.fillStyle = "#000000";
  ceCtx.fillRect(0, 0, 1024, 1024);

  // Subtle brushed dark-titanium diagonal CNC grain
  for (let i = 0; i < 650; i++) {
    const x = random(`tg-x-${i}`) * 1024;
    const y = random(`tg-y-${i}`) * 1024;
    const len = 30 + random(`tg-l-${i}`) * 140;
    const bright = random(`tg-b-${i}`) > 0.48;
    acCtx.strokeStyle = bright ? "rgba(210, 224, 245, 0.08)" : "rgba(6, 8, 12, 0.16)";
    acCtx.lineWidth = 1.2;
    acCtx.beginPath();
    acCtx.moveTo(x, y);
    acCtx.lineTo(x + len, y + len * 0.18);
    acCtx.stroke();

    abCtx.strokeStyle = bright ? "#969696" : "#6A6A6A";
    abCtx.lineWidth = 1.2;
    abCtx.beginPath();
    abCtx.moveTo(x, y);
    abCtx.lineTo(x + len, y + len * 0.18);
    abCtx.stroke();
  }

  // Tactical carbon hex-micro weave in darker temple/side regions + crisp armor panel seams
  acCtx.strokeStyle = "rgba(10, 12, 18, 0.72)";
  acCtx.lineWidth = 4;
  abCtx.strokeStyle = "#202020";
  abCtx.lineWidth = 6;
  for (const seamY of [220, 410, 610]) {
    acCtx.beginPath();
    acCtx.moveTo(0, seamY);
    acCtx.lineTo(1024, seamY);
    acCtx.stroke();
    abCtx.beginPath();
    abCtx.moveTo(0, seamY);
    abCtx.lineTo(1024, seamY);
    abCtx.stroke();
  }

  // Edge wear silver micro-scuffs catching studio rim highlights
  for (let i = 0; i < 240; i++) {
    const x = random(`ew-x-${i}`) * 1024;
    const y = random(`ew-y-${i}`) * 1024;
    const len = 8 + random(`ew-l-${i}`) * 26;
    const ang = (random(`ew-a-${i}`) - 0.5) * 1.4;
    acCtx.strokeStyle = "rgba(225, 236, 250, 0.24)";
    acCtx.lineWidth = 1.4;
    acCtx.beginPath();
    acCtx.moveTo(x, y);
    acCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    acCtx.stroke();

    arCtx.strokeStyle = "#222222";
    arCtx.lineWidth = 2;
    arCtx.beginPath();
    arCtx.moveTo(x, y);
    arCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    arCtx.stroke();
  }

  // Radiating molten fracture fissures descending aggressively from crown pole (ubun-ubun) across brow & cheeks
  for (let c = 0; c < 18; c++) {
    let cx = (c / 18) * 1024 + (random(`cr-sx-${c}`) - 0.5) * 44;
    let cy = 0;
    const segs = 14;
    const maxLen = 290 + random(`cr-ml-${c}`) * 270;

    const pts: Array<[number, number]> = [[cx, cy]];
    for (let s = 1; s <= segs; s++) {
      cx += (random(`cr-dx-${c}-${s}`) - 0.5) * 34;
      cy = (s / segs) * maxLen;
      pts.push([cx, cy]);
    }

    const strokePath = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let s = 1; s < pts.length; s++) {
        ctx.lineTo(pts[s][0], pts[s][1]);
      }
      ctx.stroke();
    };

    // Deep charred crevice
    acCtx.strokeStyle = "rgba(8, 2, 4, 0.96)";
    acCtx.lineWidth = 5.5;
    strokePath(acCtx);

    abCtx.strokeStyle = "#080808";
    abCtx.lineWidth = 7.5;
    strokePath(abCtx);

    // Outer crimson magma glow + white-hot orange core along every fracture line
    const cg = ceCtx.createLinearGradient(0, 0, 0, maxLen);
    cg.addColorStop(0, "rgba(255, 240, 170, 1)");
    cg.addColorStop(0.28, "rgba(255, 107, 0, 1)");
    cg.addColorStop(0.68, "rgba(217, 4, 41, 0.92)");
    cg.addColorStop(1, "rgba(217, 4, 41, 0)");
    ceCtx.strokeStyle = cg;
    ceCtx.lineWidth = 6.2;
    strokePath(ceCtx);

    // Branching micro-lightning sub-cracks
    if (c % 2 === 0 && pts.length > 6) {
      const [bx, by] = pts[5];
      ceCtx.beginPath();
      ceCtx.moveTo(bx, by);
      ceCtx.lineTo(bx + (random(`br-x1-${c}`) - 0.5) * 90, by + 65);
      ceCtx.lineTo(bx + (random(`br-x2-${c}`) - 0.5) * 120, by + 130);
      ceCtx.lineWidth = 3.0;
      ceCtx.stroke();
    }
  }

  // Intense molten crown impact crater halo at ubun-ubun (y=0..175)
  const crownGlow = ceCtx.createLinearGradient(0, 0, 0, 175);
  crownGlow.addColorStop(0, "rgba(255, 225, 130, 1)");
  crownGlow.addColorStop(0.35, "rgba(255, 95, 0, 0.85)");
  crownGlow.addColorStop(0.75, "rgba(217, 4, 41, 0.45)");
  crownGlow.addColorStop(1, "rgba(217, 4, 41, 0)");
  ceCtx.fillStyle = crownGlow;
  ceCtx.fillRect(0, 0, 1024, 175);

  const armorColorMap = new THREE.CanvasTexture(armC);
  armorColorMap.colorSpace = THREE.SRGBColorSpace;
  armorColorMap.wrapS = THREE.RepeatWrapping;
  const armorBumpMap = new THREE.CanvasTexture(armB);
  armorBumpMap.wrapS = THREE.RepeatWrapping;
  const armorRoughnessMap = new THREE.CanvasTexture(armR);
  armorRoughnessMap.wrapS = THREE.RepeatWrapping;
  const crackEmissiveMap = new THREE.CanvasTexture(crackE);
  crackEmissiveMap.colorSpace = THREE.SRGBColorSpace;
  crackEmissiveMap.wrapS = THREE.RepeatWrapping;

  // 2. FORGED CYBER-RITUAL WAR-BLADE PBR MAPS (512x512) + GLOWING ENERGY SPINE
  const bldC = makeCanvas(512, 512);
  const bldB = makeCanvas(512, 512);
  const bldR = makeCanvas(512, 512);
  const bldE = makeCanvas(512, 512);
  const bdcCtx = bldC.getContext("2d")!;
  const bdbCtx = bldB.getContext("2d")!;
  const bdrCtx = bldR.getContext("2d")!;
  const bdeCtx = bldE.getContext("2d")!;

  // Mirror-chrome cutting bevels framing dark obsidian carbon-steel core
  const steelG = bdcCtx.createLinearGradient(0, 0, 512, 0);
  steelG.addColorStop(0, "#F0F6FF");
  steelG.addColorStop(0.18, "#B8C6DA");
  steelG.addColorStop(0.32, "#242936");
  steelG.addColorStop(0.5, "#12151C");
  steelG.addColorStop(0.68, "#242936");
  steelG.addColorStop(0.82, "#B8C6DA");
  steelG.addColorStop(1, "#F0F6FF");
  bdcCtx.fillStyle = steelG;
  bdcCtx.fillRect(0, 0, 512, 512);

  bdbCtx.fillStyle = "#808080";
  bdbCtx.fillRect(0, 0, 512, 512);
  bdrCtx.fillStyle = "#323232";
  bdrCtx.fillRect(0, 0, 512, 512);
  bdeCtx.fillStyle = "#000000";
  bdeCtx.fillRect(0, 0, 512, 512);

  // Machined brushed steel grind lines
  for (let i = 0; i < 240; i++) {
    const y = random(`bsl-y-${i}`) * 512;
    const bright = random(`bsl-b-${i}`) > 0.5;
    bdcCtx.fillStyle = bright ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.18)";
    bdcCtx.fillRect(0, y, 512, 1.5);
    bdbCtx.fillStyle = bright ? "#9A9A9A" : "#646464";
    bdbCtx.fillRect(0, y, 512, 1.5);
  }

  // Molten Crimson-Orange Energy Channel glowing down the center spine + serrated edge heat
  const spineGrad = bdeCtx.createLinearGradient(224, 0, 288, 0);
  spineGrad.addColorStop(0, "rgba(217, 4, 41, 0)");
  spineGrad.addColorStop(0.3, "rgba(217, 4, 41, 0.92)");
  spineGrad.addColorStop(0.5, "rgba(255, 224, 128, 1)");
  spineGrad.addColorStop(0.7, "rgba(255, 107, 0, 0.95)");
  spineGrad.addColorStop(1, "rgba(217, 4, 41, 0)");
  bdeCtx.fillStyle = spineGrad;
  bdeCtx.fillRect(224, 30, 64, 460);

  // Subtle heated orange edge glint along razor cutting edges
  bdeCtx.fillStyle = "rgba(255, 107, 0, 0.72)";
  bdeCtx.fillRect(0, 120, 14, 392);
  bdeCtx.fillRect(498, 120, 14, 392);

  const bladeColorMap = new THREE.CanvasTexture(bldC);
  bladeColorMap.colorSpace = THREE.SRGBColorSpace;
  const bladeBumpMap = new THREE.CanvasTexture(bldB);
  const bladeRoughnessMap = new THREE.CanvasTexture(bldR);
  const bladeEmissiveMap = new THREE.CanvasTexture(bldE);
  bladeEmissiveMap.colorSpace = THREE.SRGBColorSpace;

  // 3. ALPHA-SAFE WHITE-GOLD-ORANGE SHOCKWAVE RING (256x256)
  const swC = makeCanvas(256, 256);
  const swCtx = swC.getContext("2d")!;
  const swG = swCtx.createRadialGradient(128, 128, 76, 128, 128, 126);
  swG.addColorStop(0, "rgba(255, 107, 0, 0)");
  swG.addColorStop(0.52, "rgba(217, 4, 41, 0.25)");
  swG.addColorStop(0.74, "rgba(255, 107, 0, 0.95)");
  swG.addColorStop(0.84, "rgba(255, 255, 255, 1)");
  swG.addColorStop(0.93, "rgba(255, 107, 0, 0.7)");
  swG.addColorStop(1, "rgba(217, 4, 41, 0)");
  swCtx.fillStyle = swG;
  swCtx.fillRect(0, 0, 256, 256);
  const shockwaveMap = new THREE.CanvasTexture(swC);
  shockwaveMap.colorSpace = THREE.SRGBColorSpace;

  // 4. ALPHA-SAFE JAGGED CRIMSON ENERGY BLAST RING (256x256)
  const sw2C = makeCanvas(256, 256);
  const sw2Ctx = sw2C.getContext("2d")!;
  sw2Ctx.translate(128, 128);
  for (let i = 0; i < 48; i++) {
    const a0 = (i / 48) * Math.PI * 2;
    const a1 = ((i + 0.72) / 48) * Math.PI * 2;
    const rIn = 84 + random(`sr-in-${i}`) * 14;
    const rOut = 114 + random(`sr-out-${i}`) * 12;
    sw2Ctx.fillStyle = i % 3 === 0 ? "rgba(255, 107, 0, 0.9)" : "rgba(217, 4, 41, 0.92)";
    sw2Ctx.beginPath();
    sw2Ctx.arc(0, 0, rOut, a0, a1);
    sw2Ctx.arc(0, 0, rIn, a1, a0, true);
    sw2Ctx.closePath();
    sw2Ctx.fill();
  }
  const shockwaveCrimsonMap = new THREE.CanvasTexture(sw2C);
  shockwaveCrimsonMap.colorSpace = THREE.SRGBColorSpace;

  // 5. TAPERED SPEED STREAK ALPHA TEXTURE (128x32)
  const stC = makeCanvas(128, 32);
  const stCtx = stC.getContext("2d")!;
  const stG = stCtx.createLinearGradient(0, 0, 128, 0);
  stG.addColorStop(0, "rgba(255,255,255,0)");
  stG.addColorStop(0.5, "rgba(255,255,255,0.68)");
  stG.addColorStop(0.88, "rgba(255,255,255,1)");
  stG.addColorStop(1, "rgba(255,255,255,0)");
  stCtx.fillStyle = stG;
  stCtx.beginPath();
  stCtx.moveTo(0, 16);
  stCtx.lineTo(112, 4);
  stCtx.lineTo(128, 16);
  stCtx.lineTo(112, 28);
  stCtx.closePath();
  stCtx.fill();
  const streakMap = new THREE.CanvasTexture(stC);
  streakMap.colorSpace = THREE.SRGBColorSpace;

  cachedSkullBundle = {
    armorColorMap,
    armorBumpMap,
    armorRoughnessMap,
    crackEmissiveMap,
    bladeColorMap,
    bladeBumpMap,
    bladeRoughnessMap,
    bladeEmissiveMap,
    shockwaveMap,
    shockwaveCrimsonMap,
    streakMap,
  };
  return cachedSkullBundle;
};

// High-contrast studio PMREM environment map for machined dark titanium + chrome war-blade + dual Crimson/Orange rims.
export const createSkullStudioEnvMap = (
  renderer: THREE.WebGLRenderer,
): THREE.Texture => {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#0D1018");

  const addPanel = (
    color: string,
    pos: [number, number, number],
    scale: [number, number, number],
    rot: [number, number, number],
    gain = 2.5,
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(gain),
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Sharp overhead & front-left chrome strip softboxes (creates sleek PMGC trophy reflections on dark titanium!)
  addPanel("#FFFFFF", [0, 7.2, 2.2], [11, 2.6, 1], [Math.PI / 2, 0, 0], 3.2);
  addPanel("#DCEEFF", [-5.8, 3.0, 5.8], [3.5, 8.0, 1], [0, 0.58, 0], 2.8);
  addPanel("#FF6B00", [6.8, 1.5, -2.0], [3.8, 9.5, 1], [0, -Math.PI / 2.2, 0], 3.6);
  addPanel("#D90429", [-6.8, -0.8, -2.0], [3.8, 9.5, 1], [0, Math.PI / 2.2, 0], 3.8);
  addPanel("#2B3447", [0, -6.5, 2.0], [12, 8, 1], [-Math.PI / 2, 0, 0], 1.2);

  const rt = pmrem.fromScene(envScene, 0.025);
  pmrem.dispose();
  return rt.texture;
};
