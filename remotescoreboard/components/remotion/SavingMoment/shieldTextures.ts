import * as THREE from "three";
import { random } from "remotion";
import { SHIELD_WORLD_HEIGHT } from "./constants";

export interface ShieldUvBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
}

export interface ShieldAssets {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
  gunmetalBumpMap: THREE.CanvasTexture;
  shape: THREE.Shape;
  worldWidth: number;
  worldHeight: number;
  uvBounds: ShieldUvBounds;
}

export interface WallTextureSet {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const TEX_SIZE = 512;
const TEX_PAD = 24;
const CONTOUR_GRID = 128;

const shieldAssetCache = new Map<string, Promise<ShieldAssets>>();
const shieldResolvedCache = new Map<string, ShieldAssets>();
let wallTextureCache: WallTextureSet | null = null;
let dustTextureCache: THREE.CanvasTexture | null = null;
let shockwaveTextureCache: THREE.CanvasTexture | null = null;
let streakTextureCache: THREE.CanvasTexture | null = null;

const createOffscreenCanvas = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const loadHtmlImage = (url: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
};

// Dilate edge RGB values into transparent neighbor pixels to prevent dark/white halos on bevel seams.
const dilateTransparentEdges = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  passes: number,
): Uint8ClampedArray => {
  let current = new Uint8ClampedArray(data);
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  for (let pass = 0; pass < passes; pass++) {
    const next = new Uint8ClampedArray(current);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        if (current[idx + 3] >= 200) {
          continue;
        }
        let r = 0;
        let g = 0;
        let b = 0;
        let count = 0;
        for (const [dx, dy] of dirs) {
          const nIdx = ((y + dy) * width + (x + dx)) * 4;
          if (current[nIdx + 3] >= 200) {
            r += current[nIdx];
            g += current[nIdx + 1];
            b += current[nIdx + 2];
            count++;
          }
        }
        if (count > 0) {
          next[idx] = Math.round(r / count);
          next[idx + 1] = Math.round(g / count);
          next[idx + 2] = Math.round(b / count);
          next[idx + 3] = 255;
        }
      }
    }
    current = next;
  }

  return current;
};

// Ramer-Douglas-Peucker simplification to keep extruded silhouette crisp without jagged stair-stepping.
const simplifyClosedPolygon = (
  points: Array<[number, number]>,
  epsilon: number,
): Array<[number, number]> => {
  if (points.length < 6) {
    return points;
  }

  const sqDistToSeg = (
    p: [number, number],
    a: [number, number],
    b: [number, number],
  ): number => {
    let x = a[0];
    let y = a[1];
    let dx = b[0] - x;
    let dy = b[1] - y;
    if (dx !== 0 || dy !== 0) {
      const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) {
        x = b[0];
        y = b[1];
      } else if (t > 0) {
        x += dx * t;
        y += dy * t;
      }
    }
    dx = p[0] - x;
    dy = p[1] - y;
    return dx * dx + dy * dy;
  };

  const rdp = (
    pts: Array<[number, number]>,
    sqEps: number,
  ): Array<[number, number]> => {
    let maxDist = 0;
    let index = 0;
    const end = pts.length - 1;
    for (let i = 1; i < end; i++) {
      const d = sqDistToSeg(pts[i], pts[0], pts[end]);
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }
    if (maxDist > sqEps) {
      const left = rdp(pts.slice(0, index + 1), sqEps);
      const right = rdp(pts.slice(index), sqEps);
      return [...left.slice(0, -1), ...right];
    }
    return [pts[0], pts[end]];
  };

  const mid = Math.floor(points.length / 2);
  const sqEps = epsilon * epsilon;
  const firstHalf = rdp(points.slice(0, mid + 1), sqEps);
  const secondHalf = rdp([...points.slice(mid), points[0]], sqEps);
  return [...firstHalf.slice(0, -1), ...secondHalf.slice(0, -1)];
};

// Moore-Neighbor outer alpha contour trace directly from the straightened shield mask.
const extractShieldContourShape = (
  straightCanvas: HTMLCanvasElement,
  worldWidth: number,
  worldHeight: number,
  drawMinX: number,
  drawMaxX: number,
  drawMinY: number,
  drawMaxY: number,
): THREE.Shape => {
  const gridCanvas = createOffscreenCanvas(CONTOUR_GRID, CONTOUR_GRID);
  const gCtx = gridCanvas.getContext("2d");
  if (!gCtx) {
    return buildFallbackShieldShape(worldWidth, worldHeight);
  }

  gCtx.clearRect(0, 0, CONTOUR_GRID, CONTOUR_GRID);
  gCtx.drawImage(straightCanvas, 0, 0, CONTOUR_GRID, CONTOUR_GRID);
  const imgData = gCtx.getImageData(0, 0, CONTOUR_GRID, CONTOUR_GRID).data;

  const isSolid = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= CONTOUR_GRID || y >= CONTOUR_GRID) {
      return false;
    }
    return imgData[(y * CONTOUR_GRID + x) * 4 + 3] >= 120;
  };

  let startX = -1;
  let startY = -1;
  outer: for (let y = 1; y < CONTOUR_GRID - 1; y++) {
    for (let x = 1; x < CONTOUR_GRID - 1; x++) {
      if (isSolid(x, y)) {
        startX = x;
        startY = y;
        break outer;
      }
    }
  }

  if (startX < 0) {
    return buildFallbackShieldShape(worldWidth, worldHeight);
  }

  // Clockwise 8-neighbor offsets starting from West (entry direction from empty left pixel).
  const neighbors: ReadonlyArray<[number, number]> = [
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
  ];

  const boundary: Array<[number, number]> = [];
  let cx = startX;
  let cy = startY;
  let backDir = 0;
  const maxSteps = CONTOUR_GRID * CONTOUR_GRID * 2;

  for (let step = 0; step < maxSteps; step++) {
    boundary.push([cx + 0.5, cy + 0.5]);
    let found = false;
    for (let offset = 1; offset <= 8; offset++) {
      const dir = (backDir + offset) % 8;
      const nx = cx + neighbors[dir][0];
      const ny = cy + neighbors[dir][1];
      if (isSolid(nx, ny)) {
        cx = nx;
        cy = ny;
        backDir = (dir + 4) % 8;
        found = true;
        break;
      }
    }
    if (!found || (cx === startX && cy === startY && step > 8)) {
      break;
    }
  }

  if (boundary.length < 12) {
    return buildFallbackShieldShape(worldWidth, worldHeight);
  }

  const simplified = simplifyClosedPolygon(boundary, 1.05);
  const scaleToTex = TEX_SIZE / CONTOUR_GRID;
  const drawW = Math.max(1, drawMaxX - drawMinX);
  const drawH = Math.max(1, drawMaxY - drawMinY);

  // Convert canvas coordinates (Y down) into centered Three.js shape coordinates (Y up).
  const worldPts: Array<[number, number]> = simplified.map(([gx, gy]) => {
    const tx = gx * scaleToTex;
    const ty = gy * scaleToTex;
    const nx = (tx - drawMinX) / drawW - 0.5;
    const ny = 0.5 - (ty - drawMinY) / drawH;
    return [nx * worldWidth, ny * worldHeight];
  });

  // Ensure counter-clockwise winding for outward-facing front cap normals in ExtrudeGeometry.
  let signedArea = 0;
  for (let i = 0; i < worldPts.length; i++) {
    const [x1, y1] = worldPts[i];
    const [x2, y2] = worldPts[(i + 1) % worldPts.length];
    signedArea += x1 * y2 - x2 * y1;
  }
  if (signedArea < 0) {
    worldPts.reverse();
  }

  const shape = new THREE.Shape();
  shape.moveTo(worldPts[0][0], worldPts[0][1]);
  for (let i = 1; i < worldPts.length; i++) {
    shape.lineTo(worldPts[i][0], worldPts[i][1]);
  }
  shape.closePath();
  return shape;
};

const buildFallbackShieldShape = (w: number, h: number): THREE.Shape => {
  const hw = w / 2;
  const hh = h / 2;
  const c = Math.min(w, h) * 0.14;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, hh);
  shape.lineTo(hw - c, hh);
  shape.lineTo(hw, hh - c);
  shape.lineTo(hw, -hh + c);
  shape.lineTo(hw - c, -hh);
  shape.lineTo(-hw + c, -hh);
  shape.lineTo(-hw, -hh + c);
  shape.lineTo(-hw, hh - c);
  shape.closePath();
  return shape;
};

const createGunmetalEdgeBumpTexture = (): THREE.CanvasTexture => {
  const canvas = createOffscreenCanvas(256, 256);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const v = Math.round(108 + random(`gm-streak-${y}`) * 46);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 256, 2);
    }
    for (let i = 0; i < 65; i++) {
      const x = random(`gm-sx-${i}`) * 256;
      const y = random(`gm-sy-${i}`) * 256;
      const len = 18 + random(`gm-sl-${i}`) * 70;
      const v = random(`gm-sv-${i}`) > 0.5 ? 195 : 55;
      ctx.strokeStyle = `rgba(${v},${v},${v},0.45)`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (random(`gm-sd-${i}`) - 0.5) * 6);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
};

export const getCachedShieldAssets = (
  srcUrl: string,
  tiltFixDeg: number,
): ShieldAssets | null => {
  return shieldResolvedCache.get(`${srcUrl}|${tiltFixDeg}`) ?? null;
};

export const loadShieldAssets = (
  srcUrl: string,
  tiltFixDeg: number,
): Promise<ShieldAssets> => {
  const key = `${srcUrl}|${tiltFixDeg}`;
  const cached = shieldAssetCache.get(key);
  if (cached) {
    return cached;
  }

  const promise = (async (): Promise<ShieldAssets> => {
    const img = await loadHtmlImage(srcUrl);

    // Step 1: Rotate source PNG onto an expanded scratch canvas to normalize diagonal tilt.
    const diag = Math.ceil(Math.hypot(img.naturalWidth, img.naturalHeight)) + 16;
    const rotCanvas = createOffscreenCanvas(diag, diag);
    const rotCtx = rotCanvas.getContext("2d");
    if (!rotCtx) {
      throw new Error("Could not initialize 2D canvas context for shield rotation.");
    }
    rotCtx.clearRect(0, 0, diag, diag);
    rotCtx.save();
    rotCtx.translate(diag / 2, diag / 2);
    rotCtx.rotate((tiltFixDeg * Math.PI) / 180);
    rotCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    rotCtx.restore();

    // Step 2: Detect tight opaque bounding box of the straightened shield.
    const rotPixels = rotCtx.getImageData(0, 0, diag, diag).data;
    let minX = diag;
    let maxX = 0;
    let minY = diag;
    let maxY = 0;
    for (let y = 0; y < diag; y++) {
      for (let x = 0; x < diag; x++) {
        if (rotPixels[(y * diag + x) * 4 + 3] > 22) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) {
      minX = 0;
      minY = 0;
      maxX = diag - 1;
      maxY = diag - 1;
    }

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const aspect = cropW / cropH;
    const maxDraw = TEX_SIZE - TEX_PAD * 2;
    const drawW = aspect >= 1 ? maxDraw : maxDraw * aspect;
    const drawH = aspect >= 1 ? maxDraw / aspect : maxDraw;
    const drawX = (TEX_SIZE - drawW) / 2;
    const drawY = (TEX_SIZE - drawH) / 2;

    // Step 3: Draw tightly centered straightened shield into normalized 512x512 canvas.
    const straightCanvas = createOffscreenCanvas(TEX_SIZE, TEX_SIZE);
    const sCtx = straightCanvas.getContext("2d");
    if (!sCtx) {
      throw new Error("Could not initialize straightened shield canvas.");
    }
    sCtx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);
    sCtx.drawImage(
      rotCanvas,
      minX,
      minY,
      cropW,
      cropH,
      drawX,
      drawY,
      drawW,
      drawH,
    );

    const rawData = sCtx.getImageData(0, 0, TEX_SIZE, TEX_SIZE).data;

    // Step 4: Build edge-dilated color albedo texture (clean bevel seams with zero dark halo).
    const colorCanvas = createOffscreenCanvas(TEX_SIZE, TEX_SIZE);
    const colorCtx = colorCanvas.getContext("2d")!;
    const dilatedColor = dilateTransparentEdges(rawData, TEX_SIZE, TEX_SIZE, 6);
    colorCtx.putImageData(
      new ImageData(new Uint8ClampedArray(dilatedColor), TEX_SIZE, TEX_SIZE),
      0,
      0,
    );

    // Step 5: Generate procedural Bump, Roughness, and Metalness maps directly from pixel luminance + edge gradient.
    const bumpCanvas = createOffscreenCanvas(TEX_SIZE, TEX_SIZE);
    const roughCanvas = createOffscreenCanvas(TEX_SIZE, TEX_SIZE);
    const metalCanvas = createOffscreenCanvas(TEX_SIZE, TEX_SIZE);

    const bumpData = new Uint8ClampedArray(TEX_SIZE * TEX_SIZE * 4);
    const roughData = new Uint8ClampedArray(TEX_SIZE * TEX_SIZE * 4);
    const metalData = new Uint8ClampedArray(TEX_SIZE * TEX_SIZE * 4);

    const lumGrid = new Float32Array(TEX_SIZE * TEX_SIZE);
    for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
      const p = i * 4;
      lumGrid[i] =
        (dilatedColor[p] * 0.299 +
          dilatedColor[p + 1] * 0.587 +
          dilatedColor[p + 2] * 0.114) /
        255;
    }

    for (let y = 0; y < TEX_SIZE; y++) {
      for (let x = 0; x < TEX_SIZE; x++) {
        const i = y * TEX_SIZE + x;
        const p = i * 4;
        const lum = lumGrid[i];

        // Local high-pass gradient accentuates bolt edges and razor claw gashes.
        const lx = x > 0 ? lumGrid[i - 1] : lum;
        const rx = x < TEX_SIZE - 1 ? lumGrid[i + 1] : lum;
        const ty = y > 0 ? lumGrid[i - TEX_SIZE] : lum;
        const by = y < TEX_SIZE - 1 ? lumGrid[i + TEX_SIZE] : lum;
        const avgNeighbor = (lx + rx + ty + by) * 0.25;
        const highPass = (lum - avgNeighbor) * 1.8;

        // Fine deterministic brushed steel micro-grain (avoids periodic sine-wave weave).
        const hashA =
          Math.sin(y * 12.9898 + Math.floor(x / 18) * 78.233) * 43758.5453;
        const brushGrain = ((hashA - Math.floor(hashA)) - 0.5) * 0.016;

        // Bump: deep scratches and dark recesses sink low; bright steel plates & bolt heads stand raised.
        let bumpVal: number;
        if (lum < 0.28) {
          bumpVal = 0.06 + lum * 0.72 + highPass * 0.65;
        } else {
          bumpVal = 0.38 + (lum - 0.28) * 0.82 + highPass * 0.85 + brushGrain;
        }
        const bByte = Math.max(0, Math.min(255, Math.round(bumpVal * 255)));
        bumpData[p] = bByte;
        bumpData[p + 1] = bByte;
        bumpData[p + 2] = bByte;
        bumpData[p + 3] = 255;

        // Roughness: dark scratches & matte black center strap are rough (doff ~0.82-0.92); bright plates shiny (~0.20-0.34).
        let roughVal: number;
        if (lum < 0.24) {
          roughVal = 0.85 + (0.24 - lum) * 0.38;
        } else if (lum < 0.52) {
          roughVal = 0.85 - ((lum - 0.24) / 0.28) * 0.46;
        } else {
          roughVal = 0.38 - ((lum - 0.52) / 0.48) * 0.17 + brushGrain * 1.4;
        }
        const rByte = Math.max(45, Math.min(242, Math.round(roughVal * 255)));
        roughData[p] = rByte;
        roughData[p + 1] = rByte;
        roughData[p + 2] = rByte;
        roughData[p + 3] = 255;

        // Metalness: bright steel plates & rivets highly metallic (~0.84-0.94); dark belt/grime more matte (~0.36-0.52).
        const metalVal =
          lum < 0.26
            ? 0.38 + lum * 0.55
            : 0.58 + Math.min(1, (lum - 0.26) / 0.55) * 0.34;
        const mByte = Math.max(85, Math.min(242, Math.round(metalVal * 255)));
        metalData[p] = mByte;
        metalData[p + 1] = mByte;
        metalData[p + 2] = mByte;
        metalData[p + 3] = 255;
      }
    }

    bumpCanvas
      .getContext("2d")!
      .putImageData(new ImageData(bumpData, TEX_SIZE, TEX_SIZE), 0, 0);
    roughCanvas
      .getContext("2d")!
      .putImageData(new ImageData(roughData, TEX_SIZE, TEX_SIZE), 0, 0);
    metalCanvas
      .getContext("2d")!
      .putImageData(new ImageData(metalData, TEX_SIZE, TEX_SIZE), 0, 0);

    const colorMap = new THREE.CanvasTexture(colorCanvas);
    colorMap.colorSpace = THREE.SRGBColorSpace;
    colorMap.anisotropy = 8;
    colorMap.needsUpdate = true;

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.anisotropy = 8;
    bumpMap.needsUpdate = true;

    const roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.anisotropy = 8;
    roughnessMap.needsUpdate = true;

    const metalnessMap = new THREE.CanvasTexture(metalCanvas);
    metalnessMap.anisotropy = 8;
    metalnessMap.needsUpdate = true;

    const worldHeight = SHIELD_WORLD_HEIGHT;
    const worldWidth = SHIELD_WORLD_HEIGHT * aspect;
    const shape = extractShieldContourShape(
      straightCanvas,
      worldWidth,
      worldHeight,
      drawX,
      drawX + drawW,
      drawY,
      drawY + drawH,
    );

    const uvBounds: ShieldUvBounds = {
      minX: -worldWidth / 2,
      maxX: worldWidth / 2,
      minY: -worldHeight / 2,
      maxY: worldHeight / 2,
      uMin: drawX / TEX_SIZE,
      uMax: (drawX + drawW) / TEX_SIZE,
      vMin: 1 - (drawY + drawH) / TEX_SIZE,
      vMax: 1 - drawY / TEX_SIZE,
    };

    const resolved: ShieldAssets = {
      colorMap,
      bumpMap,
      roughnessMap,
      metalnessMap,
      gunmetalBumpMap: createGunmetalEdgeBumpTexture(),
      shape,
      worldWidth,
      worldHeight,
      uvBounds,
    };
    shieldResolvedCache.set(key, resolved);
    return resolved;
  })();

  shieldAssetCache.set(key, promise);
  return promise;
};

// Procedural dark tactical weathered concrete/slate textures for ImpactWall3D.
export const getConcreteWallTextures = (): WallTextureSet => {
  if (wallTextureCache) {
    return wallTextureCache;
  }

  const size = 512;
  const colorCanvas = createOffscreenCanvas(size, size);
  const bumpCanvas = createOffscreenCanvas(size, size);
  const roughCanvas = createOffscreenCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d")!;
  const bCtx = bumpCanvas.getContext("2d")!;
  const rCtx = roughCanvas.getContext("2d")!;

  // Base weathered tactical slate-concrete gradient
  const grad = cCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#2C3240");
  grad.addColorStop(0.5, "#1E232E");
  grad.addColorStop(1, "#12151D");
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#888888";
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "#D2D2D2";
  rCtx.fillRect(0, 0, size, size);

  // Soft organic radial concrete weathering clouds (avoids pixelated rectangular blotches)
  for (let i = 0; i < 95; i++) {
    const cx = random(`wall-ox-${i}`) * size;
    const cy = random(`wall-oy-${i}`) * size;
    const rad = 18 + random(`wall-or-${i}`) * 74;
    const dark = random(`wall-od-${i}`) > 0.44;
    const cloud = cCtx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    cloud.addColorStop(
      0,
      dark ? "rgba(8, 10, 14, 0.22)" : "rgba(150, 165, 195, 0.09)",
    );
    cloud.addColorStop(1, "rgba(0, 0, 0, 0)");
    cCtx.fillStyle = cloud;
    cCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    const bCloud = bCtx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    bCloud.addColorStop(
      0,
      dark ? "rgba(65, 65, 65, 0.24)" : "rgba(195, 195, 195, 0.2)",
    );
    bCloud.addColorStop(1, "rgba(136, 136, 136, 0)");
    bCtx.fillStyle = bCloud;
    bCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  // Fine mineral concrete grain at pixel scale
  const grainImg = cCtx.getImageData(0, 0, size, size);
  const bumpImg = bCtx.getImageData(0, 0, size, size);
  for (let i = 0; i < size * size; i++) {
    const h = Math.sin(i * 12.9898 + (i % size) * 78.233) * 43758.5453;
    const n = (h - Math.floor(h) - 0.5) * 16;
    const p = i * 4;
    grainImg.data[p] = Math.max(0, Math.min(255, grainImg.data[p] + n));
    grainImg.data[p + 1] = Math.max(0, Math.min(255, grainImg.data[p + 1] + n));
    grainImg.data[p + 2] = Math.max(0, Math.min(255, grainImg.data[p + 2] + n));
    const bn = n * 2.2;
    bumpImg.data[p] = Math.max(0, Math.min(255, bumpImg.data[p] + bn));
    bumpImg.data[p + 1] = bumpImg.data[p];
    bumpImg.data[p + 2] = bumpImg.data[p];
  }
  cCtx.putImageData(grainImg, 0, 0);
  bCtx.putImageData(bumpImg, 0, 0);

  // Architectural reinforced panel seams & corner anchor bolts
  for (let row = 1; row < 4; row++) {
    const y = (size / 4) * row;
    cCtx.fillStyle = "rgba(6, 8, 12, 0.62)";
    cCtx.fillRect(0, y - 2, size, 2.5);
    cCtx.fillStyle = "rgba(190, 208, 235, 0.1)";
    cCtx.fillRect(0, y + 1, size, 1.5);

    bCtx.fillStyle = "#1E1E1E";
    bCtx.fillRect(0, y - 2, size, 3);
  }
  cCtx.fillStyle = "rgba(6, 8, 12, 0.5)";
  cCtx.fillRect(size * 0.5 - 1, 34, 2, size - 68);
  bCtx.fillStyle = "#262626";
  bCtx.fillRect(size * 0.5 - 1, 34, 2.5, size - 68);

  // Subtle recessed metallic anchor rivets along panel frame
  const boltCoords: Array<[number, number]> = [
    [34, 52],
    [size - 34, 52],
    [34, size - 52],
    [size - 34, size - 52],
    [34, size * 0.5],
    [size - 34, size * 0.5],
  ];
  for (const [bx, by] of boltCoords) {
    cCtx.fillStyle = "#0C0E14";
    cCtx.beginPath();
    cCtx.arc(bx, by, 7, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.fillStyle = "#4A5468";
    cCtx.beginPath();
    cCtx.arc(bx - 1, by - 1, 4.2, 0, Math.PI * 2);
    cCtx.fill();
    bCtx.fillStyle = "#E5E5E5";
    bCtx.beginPath();
    bCtx.arc(bx, by, 5, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Fine hairline tactical cracks radiating near center impact zone
  for (let c = 0; c < 18; c++) {
    let cx = size * (0.28 + random(`cr-x-${c}`) * 0.44);
    let cy = size * (0.25 + random(`cr-y-${c}`) * 0.5);
    const angle = random(`cr-a-${c}`) * Math.PI * 2;
    const steps = 5 + Math.floor(random(`cr-s-${c}`) * 6);

    cCtx.strokeStyle = "rgba(5, 6, 9, 0.85)";
    cCtx.lineWidth = 1.4 + random(`cr-w-${c}`) * 1.4;
    bCtx.strokeStyle = "#121212";
    bCtx.lineWidth = cCtx.lineWidth + 0.8;

    cCtx.beginPath();
    bCtx.beginPath();
    cCtx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < steps; s++) {
      const a = angle + (random(`cr-j-${c}-${s}`) - 0.5) * 0.9;
      const dist = 12 + random(`cr-d-${c}-${s}`) * 26;
      cx += Math.cos(a) * dist;
      cy += Math.sin(a) * dist;
      cCtx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    cCtx.stroke();
    bCtx.stroke();
  }

  // Subtle tactical hazard trim stripe along top & bottom edges of the barrier
  cCtx.fillStyle = "rgba(217, 4, 41, 0.82)";
  cCtx.fillRect(0, 10, size, 12);
  cCtx.fillStyle = "rgba(255, 107, 0, 0.72)";
  cCtx.fillRect(0, size - 22, size, 10);

  // Diagonal dark warning chevrons cut into the red top bar
  cCtx.fillStyle = "#141720";
  for (let x = -32; x < size + 32; x += 36) {
    cCtx.beginPath();
    cCtx.moveTo(x, 10);
    cCtx.lineTo(x + 14, 10);
    cCtx.lineTo(x + 4, 22);
    cCtx.lineTo(x - 10, 22);
    cCtx.closePath();
    cCtx.fill();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.needsUpdate = true;

  wallTextureCache = { colorMap, bumpMap, roughnessMap };
  return wallTextureCache;
};

// Soft radial dust cloud alpha sprite for deterministic 3D debris puffs.
export const getDustPuffTexture = (): THREE.CanvasTexture => {
  if (dustTextureCache) {
    return dustTextureCache;
  }
  const size = 128;
  const canvas = createOffscreenCanvas(size, size);
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, "rgba(220, 226, 236, 0.82)");
  grad.addColorStop(0.38, "rgba(135, 142, 156, 0.46)");
  grad.addColorStop(0.72, "rgba(65, 70, 82, 0.16)");
  grad.addColorStop(1, "rgba(30, 34, 42, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  dustTextureCache = new THREE.CanvasTexture(canvas);
  dustTextureCache.colorSpace = THREE.SRGBColorSpace;
  dustTextureCache.needsUpdate = true;
  return dustTextureCache;
};

// Razor-thin glowing radial shockwave ring texture with sharp optical falloff.
export const getShockwaveRingTexture = (): THREE.CanvasTexture => {
  if (shockwaveTextureCache) {
    return shockwaveTextureCache;
  }
  const size = 256;
  const canvas = createOffscreenCanvas(size, size);
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 92, 128, 128, 126);
  grad.addColorStop(0, "rgba(255, 107, 0, 0)");
  grad.addColorStop(0.55, "rgba(217, 4, 41, 0.18)");
  grad.addColorStop(0.76, "rgba(255, 107, 0, 0.88)");
  grad.addColorStop(0.84, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.91, "rgba(255, 107, 0, 0.65)");
  grad.addColorStop(1, "rgba(217, 4, 41, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  shockwaveTextureCache = new THREE.CanvasTexture(canvas);
  shockwaveTextureCache.colorSpace = THREE.SRGBColorSpace;
  shockwaveTextureCache.needsUpdate = true;
  return shockwaveTextureCache;
};

// Tapered horizontal speed streak alpha texture (transparent tail -> razor bright leading tip).
export const getTaperedStreakTexture = (): THREE.CanvasTexture => {
  if (streakTextureCache) {
    return streakTextureCache;
  }
  const w = 128;
  const h = 32;
  const canvas = createOffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, "rgba(255, 255, 255, 0)");
  grad.addColorStop(0.45, "rgba(255, 255, 255, 0.55)");
  grad.addColorStop(0.86, "rgba(255, 255, 255, 1)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.lineTo(w * 0.88, h * 0.15);
  ctx.lineTo(w, h * 0.5);
  ctx.lineTo(w * 0.88, h * 0.85);
  ctx.closePath();
  ctx.fill();

  streakTextureCache = new THREE.CanvasTexture(canvas);
  streakTextureCache.colorSpace = THREE.SRGBColorSpace;
  streakTextureCache.needsUpdate = true;
  return streakTextureCache;
};

// Procedural broadcast light-box environment map for realistic steel reflections while keeping scene.background null.
export const createStudioEnvMap = (
  renderer: THREE.WebGLRenderer,
): THREE.Texture => {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#141926");

  const addPanel = (
    color: string,
    pos: [number, number, number],
    scale: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(2.4),
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Overhead cool-steel softbox
  addPanel("#F4F8FF", [0, 7, 1], [10, 4, 1], [Math.PI / 2, 0, 0]);
  // Front-left key reflector strip
  addPanel("#DCEAFF", [-5, 3, 6], [6, 5, 1], [0, 0.55, 0]);
  // Right Signal Orange esports rim strip
  addPanel("#FF6B00", [7, 1, -2], [3.5, 8, 1], [0, -Math.PI / 2.2, 0]);
  // Left Crimson esports rim strip
  addPanel("#D90429", [-7, -0.5, -2], [3.5, 8, 1], [0, Math.PI / 2.2, 0]);
  // Cool steel floor fill
  addPanel("#4B6080", [0, -6, 2], [12, 8, 1], [-Math.PI / 2, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
};
