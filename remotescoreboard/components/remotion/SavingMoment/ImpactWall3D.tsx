import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Easing, interpolate, random } from "remotion";
import {
  BASH_COLORS,
  BASH_TIMING,
  WALL_DEPTH,
  WALL_HEIGHT,
  WALL_REST_POS,
  WALL_REST_ROT,
  WALL_WIDTH,
  getDeterministicShake,
} from "./constants";
import { getConcreteWallTextures } from "./shieldTextures";

interface ImpactWall3DProps {
  frame: number;
  fps: number;
  accentPrimary: string;
  accentSecondary: string;
}

interface ShardSpec {
  id: number;
  geometry: THREE.BufferGeometry;
  centroidX: number;
  centroidY: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  gravity: number;
  fadeStartFrame: number;
  fadeEndFrame: number;
}

const COLS = 4;
const ROWS = 4;

// Builds 16 interlocking beveled polygon shards from a shared jittered grid so the barrier is seamless before f22.
const buildWallShards = (): ShardSpec[] => {
  const cellW = WALL_WIDTH / COLS;
  const cellH = WALL_HEIGHT / ROWS;
  const halfW = WALL_WIDTH / 2;
  const halfH = WALL_HEIGHT / 2;

  const grid: Array<Array<[number, number]>> = [];
  for (let r = 0; r <= ROWS; r++) {
    const rowPts: Array<[number, number]> = [];
    for (let c = 0; c <= COLS; c++) {
      let x = -halfW + c * cellW;
      let y = halfH - r * cellH;
      const isInteriorX = c > 0 && c < COLS;
      const isInteriorY = r > 0 && r < ROWS;
      if (isInteriorX) {
        x += (random(`wgrid-x-${c}-${r}`) - 0.5) * cellW * 0.44;
      }
      if (isInteriorY) {
        y += (random(`wgrid-y-${c}-${r}`) - 0.5) * cellH * 0.44;
      }
      rowPts.push([x, y]);
    }
    grid.push(rowPts);
  }

  const shards: ShardSpec[] = [];
  const impactCenterX = -0.22;
  const impactCenterY = 0.04;
  let id = 0;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tl = grid[r][c];
      const tr = grid[r][c + 1];
      const br = grid[r + 1][c + 1];
      const bl = grid[r + 1][c];

      // Chamfer the outer corners of the barrier for an angular esports tactical barricade silhouette.
      const poly: Array<[number, number]> = [];
      const cornerCut = 0.24;
      if (r === 0 && c === 0) {
        poly.push([tl[0] + cornerCut, tl[1]], tr, br, bl, [tl[0], tl[1] - cornerCut]);
      } else if (r === 0 && c === COLS - 1) {
        poly.push(tl, [tr[0] - cornerCut, tr[1]], [tr[0], tr[1] - cornerCut], br, bl);
      } else if (r === ROWS - 1 && c === COLS - 1) {
        poly.push(tl, tr, [br[0], br[1] + cornerCut], [br[0] - cornerCut, br[1]], bl);
      } else if (r === ROWS - 1 && c === 0) {
        poly.push(tl, tr, br, [bl[0] + cornerCut, bl[1]], [bl[0], bl[1] + cornerCut]);
      } else {
        poly.push(tl, tr, br, bl);
      }

      let cx = 0;
      let cy = 0;
      for (const [px, py] of poly) {
        cx += px;
        cy += py;
      }
      cx /= poly.length;
      cy /= poly.length;

      // Ensure counter-clockwise winding in local coordinates around centroid.
      const localPts: Array<[number, number]> = poly.map(([px, py]) => [
        px - cx,
        py - cy,
      ]);
      let area = 0;
      for (let i = 0; i < localPts.length; i++) {
        const [x1, y1] = localPts[i];
        const [x2, y2] = localPts[(i + 1) % localPts.length];
        area += x1 * y2 - x2 * y1;
      }
      if (area < 0) {
        localPts.reverse();
      }

      const shape = new THREE.Shape();
      shape.moveTo(localPts[0][0], localPts[0][1]);
      for (let i = 1; i < localPts.length; i++) {
        shape.lineTo(localPts[i][0], localPts[i][1]);
      }
      shape.closePath();

      const bevelThickness = 0.02;
      const depth = WALL_DEPTH - bevelThickness * 2;
      const raw = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness,
        bevelSize: 0.012,
        bevelSegments: 2,
      });
      raw.translate(0, 0, -depth / 2);
      raw.computeVertexNormals();

      // Re-project seamless wall-space UVs onto front/back faces and split face vs fracture-edge groups.
      const posAttr = raw.getAttribute("position");
      const normAttr = raw.getAttribute("normal");
      const facePos: number[] = [];
      const faceNorm: number[] = [];
      const faceUv: number[] = [];
      const sidePos: number[] = [];
      const sideNorm: number[] = [];
      const sideUv: number[] = [];

      for (let i = 0; i < posAttr.count; i += 3) {
        const avgAbsNz =
          (Math.abs(normAttr.getZ(i)) +
            Math.abs(normAttr.getZ(i + 1)) +
            Math.abs(normAttr.getZ(i + 2))) /
          3;
        const isCap = avgAbsNz > 0.72;

        for (let k = 0; k < 3; k++) {
          const idx = i + k;
          const lx = posAttr.getX(idx);
          const ly = posAttr.getY(idx);
          const lz = posAttr.getZ(idx);
          const nx = normAttr.getX(idx);
          const ny = normAttr.getY(idx);
          const nz = normAttr.getZ(idx);

          if (isCap) {
            facePos.push(lx, ly, lz);
            faceNorm.push(nx, ny, nz);
            const u = (lx + cx + halfW) / WALL_WIDTH;
            const v = (ly + cy + halfH) / WALL_HEIGHT;
            faceUv.push(Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v)));
          } else {
            sidePos.push(lx, ly, lz);
            sideNorm.push(nx, ny, nz);
            sideUv.push((lx + lz) * 1.4, ly * 1.4);
          }
        }
      }
      raw.dispose();

      const geom = new THREE.BufferGeometry();
      geom.setAttribute(
        "position",
        new THREE.Float32BufferAttribute([...facePos, ...sidePos], 3),
      );
      geom.setAttribute(
        "normal",
        new THREE.Float32BufferAttribute([...faceNorm, ...sideNorm], 3),
      );
      geom.setAttribute(
        "uv",
        new THREE.Float32BufferAttribute([...faceUv, ...sideUv], 2),
      );
      const faceCount = facePos.length / 3;
      const sideCount = sidePos.length / 3;
      geom.clearGroups();
      geom.addGroup(0, faceCount, 0);
      geom.addGroup(faceCount, sideCount, 1);
      geom.computeBoundingSphere();

      // Radial shatter impulse strongest near the central collision epicenter.
      const dx = cx - impactCenterX;
      const dy = cy - impactCenterY;
      const dist = Math.max(0.25, Math.hypot(dx, dy));
      const nx = dx / dist;
      const ny = dy / dist;
      const centerBoost = interpolate(dist, [0.25, 2.2], [1.65, 0.75], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

      const vx =
        nx * (4.4 + random(`svx-${id}`) * 3.8) * centerBoost +
        (random(`svx2-${id}`) - 0.35) * 1.8;
      const vy =
        ny * (3.2 + random(`svy-${id}`) * 3.2) * centerBoost +
        1.1 +
        random(`svy2-${id}`) * 1.9;
      const vz =
        (3.8 + random(`svz-${id}`) * 6.2) * centerBoost +
        (dist < 1.1 ? 2.4 : 0.4);

      shards.push({
        id,
        geometry: geom,
        centroidX: cx,
        centroidY: cy,
        vx,
        vy,
        vz,
        spinX: (random(`srx-${id}`) - 0.5) * 16,
        spinY: (random(`sry-${id}`) - 0.5) * 18,
        spinZ: (random(`srz-${id}`) - 0.5) * 14,
        gravity: 9.5 + random(`sg-${id}`) * 4.5,
        fadeStartFrame: 30 + Math.floor(random(`sfs-${id}`) * 4),
        fadeEndFrame: 37 + Math.floor(random(`sfe-${id}`) * 4),
      });
      id++;
    }
  }

  return shards;
};

export const ImpactWall3D: React.FC<ImpactWall3DProps> = ({
  frame,
  fps,
  accentPrimary,
  accentSecondary,
}) => {
  const shards = useMemo(() => buildWallShards(), []);
  const wallTextures = useMemo(() => getConcreteWallTextures(), []);

  useEffect(() => {
    return () => {
      shards.forEach((s) => s.geometry.dispose());
    };
  }, [shards]);

  if (frame > 42) {
    return null;
  }

  // Phase A lock-in (f0-7): barrier snaps briskly into front-right tactical slot.
  const lockProgress = interpolate(frame, [0, 7], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const lockOffsetY = interpolate(lockProgress, [0, 1], [-0.45, 0]);
  const lockScale = interpolate(lockProgress, [0, 1], [0.84, 1]);
  const entryOpacity = interpolate(frame, [0, 4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Phase C hit-stop tremor (f19-22): high-frequency deterministic vibration right before fracture.
  const hitShake =
    frame >= BASH_TIMING.hitStopStart && frame < BASH_TIMING.shatterStart
      ? getDeterministicShake(frame, BASH_TIMING.hitStopStart, 3, 0.08, "wall-hit")
      : { x: 0, y: 0, rot: 0 };

  // Hot orange-crimson crack glow peaking during hit-stop (f19-23) then cooling as shards scatter.
  const fractureGlow = interpolate(
    frame,
    [18, 19, 22, 27],
    [0, 1.8, 1.35, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  // Subtle gap expansion during hit-stop (f19-22) previews the exact fracture web right before launch.
  const preCrackSpread = interpolate(frame, [19, 21.5], [0, 0.032], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const shatterTime =
    frame >= BASH_TIMING.shatterStart
      ? (frame - BASH_TIMING.shatterStart) / fps
      : 0;

  return (
    <group
      position={[
        WALL_REST_POS[0] + hitShake.x,
        WALL_REST_POS[1] + lockOffsetY + hitShake.y,
        WALL_REST_POS[2],
      ]}
      rotation={[
        WALL_REST_ROT[0],
        WALL_REST_ROT[1],
        WALL_REST_ROT[2] + hitShake.rot,
      ]}
      scale={[lockScale, lockScale, lockScale]}
    >
      {shards.map((shard) => {
        const shardFade = interpolate(
          frame,
          [shard.fadeStartFrame, shard.fadeEndFrame],
          [1, 0],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.in(Easing.quad),
          },
        );
        const opacity = entryOpacity * shardFade;
        if (opacity <= 0.01) {
          return null;
        }

        const shardScale = interpolate(
          frame,
          [shard.fadeStartFrame - 1, shard.fadeEndFrame],
          [1, 0.12],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          },
        );

        const px =
          shard.centroidX * (1 + preCrackSpread) + shard.vx * shatterTime;
        const py =
          shard.centroidY * (1 + preCrackSpread) +
          shard.vy * shatterTime -
          0.5 * shard.gravity * shatterTime * shatterTime;
        const pz = shard.vz * shatterTime;

        const rx = shard.spinX * shatterTime;
        const ry = shard.spinY * shatterTime;
        const rz = shard.spinZ * shatterTime;
        const isTransparent = opacity < 0.99;

        return (
          <mesh
            key={shard.id}
            geometry={shard.geometry}
            position={[px, py, pz]}
            rotation={[rx, ry, rz]}
            scale={[shardScale, shardScale, shardScale]}
          >
            {/* Group 0: weathered tactical concrete front/back faces (no red surface wash) */}
            <meshStandardMaterial
              attach="material-0"
              map={wallTextures.colorMap}
              bumpMap={wallTextures.bumpMap}
              bumpScale={0.045}
              roughnessMap={wallTextures.roughnessMap}
              roughness={0.88}
              metalness={0.24}
              emissive={accentPrimary}
              emissiveIntensity={0}
              transparent={isTransparent}
              opacity={opacity}
              depthWrite={!isTransparent}
            />
            {/* Group 1: dark fractured core bevels glowing hot orange-gold inside crack seams on impact */}
            <meshStandardMaterial
              attach="material-1"
              color={BASH_COLORS.obsidian}
              roughness={0.58}
              metalness={0.55}
              emissive={accentSecondary}
              emissiveIntensity={fractureGlow * 1.15}
              transparent={isTransparent}
              opacity={opacity}
              depthWrite={!isTransparent}
            />
          </mesh>
        );
      })}
    </group>
  );
};
