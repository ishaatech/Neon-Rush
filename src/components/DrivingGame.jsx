
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Stars } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import HypercarModel from "./HypercarModel";

const FINISH_DISTANCE = 5000;
const ROAD_WIDTH = 12;
const TURN_START = 600;
const TURN_LENGTH = 65;
const TURN_RADIUS = 42;
const MAX_LATERAL = 4.25;
const MAX_SPEED = 320;
const LANES = [-4, -2, 0, 2, 4];
const NEON = ["#00eaff", "#ff3d9a", "#a879ff", "#ffbd4a", "#45ffb1"];

/* ---------- TRACK ---------- */

function trackAt(s) {
  if (s <= TURN_START) return { x: 0, z: -s, angle: 0 };

  if (s <= TURN_START + TURN_LENGTH) {
    const t = (s - TURN_START) / TURN_LENGTH;
    const angle = (t * Math.PI) / 2;

    return {
      x: TURN_RADIUS * (1 - Math.cos(angle)),
      z: -TURN_START - TURN_RADIUS * Math.sin(angle),
      angle,
    };
  }

  return {
    x: TURN_RADIUS + (s - TURN_START - TURN_LENGTH),
    z: -TURN_START - TURN_RADIUS,
    angle: Math.PI / 2,
  };
}

function trackPosition(s, lateral = 0) {
  const p = trackAt(s);

  return {
    x: p.x + Math.cos(p.angle) * lateral,
    z: p.z + Math.sin(p.angle) * lateral,
    angle: p.angle,
  };
}

/* ---------- ROAD GEOMETRY ---------- */

function makeRibbon(l0, l1, y, step = 2, skip) {
  const pos = [];
  const idx = [];
  let n = 0;

  for (let s = 0; s < FINISH_DISTANCE + 40; s += step) {
    if (skip && skip(s)) continue;

    const a = trackPosition(s, l0);
    const b = trackPosition(s, l1);
    const c = trackPosition(s + step, l0);
    const d = trackPosition(s + step, l1);

    pos.push(a.x, y, a.z, b.x, y, b.z, c.x, y, c.z, d.x, y, d.z);
    idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    n += 4;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------- TEXTURES ---------- */

function makeWindowTexture(palette, seed) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d");

  g.fillStyle = "#0b0f2e";
  g.fillRect(0, 0, 128, 256);

  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 8; x++) {
      g.fillStyle =
        rnd() > 0.35
          ? palette[Math.floor(rnd() * palette.length)]
          : "#151b45";

      g.fillRect(x * 16 + 3, y * 16 + 3, 10, 10);
    }
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSignTexture(color, glyphs) {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 256;
  const g = c.getContext("2d");

  g.fillStyle = "#120230";
  g.fillRect(0, 0, 96, 256);
  g.strokeStyle = color;
  g.lineWidth = 8;
  g.strokeRect(6, 6, 84, 244);
  g.fillStyle = color;
  g.font = "bold 52px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";

  [...glyphs].forEach((ch, i) => g.fillText(ch, 48, 52 + i * 66));

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBillboardTexture(color, text) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 112;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 256, 112);

  grad.addColorStop(0, color);
  grad.addColorStop(1, "#1b0a4a");

  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 112);
  g.strokeStyle = "#ffffff";
  g.lineWidth = 5;
  g.strokeRect(5, 5, 246, 102);
  g.fillStyle = "#ffffff";
  g.font = "bold 44px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 58);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- INSTANCED OBJECTS ---------- */

function Batch({ items, children }) {
  const ref = useRef();

  useEffect(() => {
    if (!ref.current) return;

    const d = new THREE.Object3D();

    items.forEach((it, i) => {
      d.position.set(it.p[0], it.p[1], it.p[2]);
      d.rotation.set(0, it.ry || 0, 0);
      d.scale.set(...(it.sc || [1, 1, 1]));
      d.updateMatrix();
      ref.current.setMatrixAt(i, d.matrix);
    });

    ref.current.instanceMatrix.needsUpdate = true;
  }, [items]);

  return (
    <instancedMesh
      ref={ref}
      args={[null, null, items.length]}
      frustumCulled={false}
    >
      {children}
    </instancedMesh>
  );
}

/* ---------- TRAFFIC CARS ---------- */

function RacingCar({ color }) {
  return (
    <group>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.9, 3.4]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.45}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <group scale={0.68}>
        <mesh position={[0, 0.58, 0]}>
          <boxGeometry args={[1.5, 0.48, 2.8]} />
          <meshStandardMaterial color={color} metalness={0.8} roughness={0.2} />
        </mesh>

        <mesh position={[0, 0.79, -0.9]}>
          <boxGeometry args={[1.35, 0.12, 0.85]} />
          <meshStandardMaterial color={color} metalness={0.7} />
        </mesh>

        <mesh position={[0, 0.98, 0.12]}>
          <boxGeometry args={[1.16, 0.48, 1.38]} />
          <meshStandardMaterial color="#101b2b" metalness={0.6} roughness={0.12} />
        </mesh>

        <mesh position={[0, 1.02, -0.59]}>
          <boxGeometry args={[1.05, 0.29, 0.04]} />
          <meshBasicMaterial color="#55dfff" />
        </mesh>

        <mesh position={[0, 1.02, 0.83]}>
          <boxGeometry args={[1.05, 0.28, 0.04]} />
          <meshBasicMaterial color="#173d60" />
        </mesh>

        {[-0.5, 0.5].map((x) => (
          <mesh key={`front-${x}`} position={[x, 0.66, -1.42]}>
            <boxGeometry args={[0.3, 0.12, 0.04]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        ))}

        {[-0.5, 0.5].map((x) => (
          <mesh key={`rear-${x}`} position={[x, 0.65, 1.42]}>
            <boxGeometry args={[0.42, 0.13, 0.04]} />
            <meshBasicMaterial color="#ff1744" toneMapped={false} />
          </mesh>
        ))}

        {[-1, 1].map((x) =>
          [-0.9, 0.9].map((z) => (
            <group key={`${x}-${z}`} position={[x * 0.75, 0.36, z]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.32, 0.32, 0.18, 20]} />
                <meshStandardMaterial color="#050609" roughness={0.9} />
              </mesh>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.17, 0.17, 0.19, 16]} />
                <meshStandardMaterial color="#b5c7da" metalness={0.9} roughness={0.2} />
              </mesh>
            </group>
          ))
        )}

        <mesh position={[0, 1.03, 1.18]}>
          <boxGeometry args={[1.7, 0.07, 0.2]} />
          <meshStandardMaterial color="#080b12" metalness={0.8} />
        </mesh>
      </group>
    </group>
  );
}

/* ---------- CITY BUILDINGS ---------- */

const BUILD_W = 8;
const BUILD_D = 20;

function Building({ item, windowTex, signTex, boardTex }) {
  const { side, height: h, neon } = item;
  const face = BUILD_W / 2 + 0.03;

  return (
    <group position={item.position} rotation={[0, -item.angle, 0]}>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[BUILD_W, h, BUILD_D]} />
        <meshStandardMaterial color={item.color} metalness={0.4} roughness={0.55} />
      </mesh>

      <mesh
        position={[-side * face, h / 2, 0]}
        rotation={[0, -side * (Math.PI / 2), 0]}
      >
        <planeGeometry args={[BUILD_D - 1, h]} />
        <meshBasicMaterial map={windowTex} toneMapped={false} />
      </mesh>

      <mesh position={[-side * (face + 0.02), 0.45, 0]}>
        <boxGeometry args={[0.12, 0.3, BUILD_D - 1]} />
        <meshBasicMaterial color={neon} toneMapped={false} />
      </mesh>

      <mesh position={[0, h + 0.1, 0]}>
        <boxGeometry args={[BUILD_W + 0.2, 0.2, BUILD_D + 0.2]} />
        <meshBasicMaterial color={neon} toneMapped={false} />
      </mesh>

      {boardTex && (
        <mesh
          position={[-side * (face + 1.2), h - 5, 0]}
          rotation={[0, -side * (Math.PI / 2), 0]}
        >
          <planeGeometry args={[14, 6.2]} />
          <meshBasicMaterial map={boardTex} toneMapped={false} />
        </mesh>
      )}

      {signTex && !boardTex && (
        <mesh
          position={[-side * (face + 0.7), Math.min(h - 4, 9), item.signZ]}
          rotation={[0, -side * (Math.PI / 2), 0]}
        >
          <planeGeometry args={[2.4, 6.4]} />
          <meshBasicMaterial map={signTex} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

/* ---------- SCENERY ---------- */

function Scenery() {
  const barriersR = useMemo(() => {
    const out = [];
    for (let s = 0; s < FINISH_DISTANCE; s += 5) {
      const p = trackPosition(s, 6.5);
      out.push({ p: [p.x, 0.45, p.z], ry: -p.angle });
    }
    return out;
  }, []);

  const barriersL = useMemo(() => {
    const out = [];
    for (let s = 0; s < FINISH_DISTANCE; s += 5) {
      const p = trackPosition(s, -6.5);
      out.push({ p: [p.x, 0.45, p.z], ry: -p.angle });
    }
    return out;
  }, []);

  const lamps = useMemo(() => {
    const poles = [];
    const arms = [];
    const heads = [];
    const pools = [];

    for (let s = 20; s < FINISH_DISTANCE; s += 32) {
      [-1, 1].forEach((side) => {
        const pole = trackPosition(s, side * 7.6);
        const arm = trackPosition(s, side * 6);
        const head = trackPosition(s, side * 4.4);

        poles.push({ p: [pole.x, 4.7, pole.z], ry: -pole.angle });
        arms.push({ p: [arm.x, 9.3, arm.z], ry: -arm.angle });
        heads.push({ p: [head.x, 9.15, head.z], ry: -head.angle });
        pools.push({ p: [head.x, 0.06, head.z] });
      });
    }

    return { poles, arms, heads, pools };
  }, []);

  const poolGeo = useMemo(
    () => new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2),
    []
  );

  const poolTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);

    grad.addColorStop(0, "rgba(255,255,255,0.9)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.35)");
    grad.addColorStop(1, "rgba(255,255,255,0)");

    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  const palms = useMemo(() => {
    const out = [];
    for (let s = 30; s < FINISH_DISTANCE; s += 55) {
      const side = (s / 55) % 2 < 1 ? -1 : 1;
      const p = trackPosition(s, side * 10);
      out.push({ p: [p.x, 3, p.z] });
    }
    return out;
  }, []);

  const crowns = useMemo(
    () => palms.map((q) => ({ p: [q.p[0], 6.3, q.p[2]], sc: [3.2, 0.7, 3.2] })),
    [palms]
  );

  const gates = useMemo(() => {
    const out = [];
    for (let s = 300; s < FINISH_DISTANCE - 100; s += 350) {
      const p = trackAt(s);
      out.push({ s, p, color: NEON[(s / 350) % NEON.length | 0] });
    }
    return out;
  }, []);

  return (
    <>
      <Batch items={barriersR}>
        <boxGeometry args={[0.5, 0.9, 4.6]} />
        <meshBasicMaterial color="#ffcf4a" toneMapped={false} />
      </Batch>

      <Batch items={barriersL}>
        <boxGeometry args={[0.5, 0.9, 4.6]} />
        <meshBasicMaterial color="#ff2c9c" toneMapped={false} />
      </Batch>

      <Batch items={lamps.poles}>
        <boxGeometry args={[0.2, 9.4, 0.2]} />
        <meshStandardMaterial color="#0c1022" metalness={0.8} />
      </Batch>

      <Batch items={lamps.arms}>
        <boxGeometry args={[3.2, 0.16, 0.16]} />
        <meshStandardMaterial color="#0c1022" metalness={0.8} />
      </Batch>

      <Batch items={lamps.heads}>
        <boxGeometry args={[1.2, 0.18, 0.5]} />
        <meshBasicMaterial color="#fff1c8" toneMapped={false} />
      </Batch>

      <Batch items={lamps.pools}>
        <primitive object={poolGeo} attach="geometry" />
        <meshBasicMaterial
          map={poolTex}
          color="#ffd9a0"
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </Batch>

      <Batch items={palms}>
        <cylinderGeometry args={[0.22, 0.34, 6, 6]} />
        <meshStandardMaterial color="#2a1a3a" />
      </Batch>

      <Batch items={crowns}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#159a86" emissive="#0a4a60" />
      </Batch>

      {gates.map((g) => (
        <group
          key={g.s}
          position={[g.p.x, 0, g.p.z]}
          rotation={[0, -g.p.angle, 0]}
        >
          <mesh>
            <torusGeometry args={[6.3, 0.16, 8, 48, Math.PI]} />
            <meshBasicMaterial color={g.color} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* ---------- RAIN ---------- */

function Rain({ count = 800 }) {
  const ref = useRef();
  const { camera } = useThree();

  const data = useMemo(() => {
    const pos = new Float32Array(count * 6);

    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 50;
      const y = Math.random() * 30;
      const z = (Math.random() - 0.5) * 60;
      pos.set([x, y, z, x, y + 1.1, z + 0.12], i * 6);
    }

    return pos;
  }, [count]);

  useFrame((_, delta) => {
    const l = ref.current;
    if (!l) return;

    const dt = Math.min(delta, 0.04);
    const attr = l.geometry.attributes.position;
    const arr = attr.array;

    for (let i = 0; i < count; i++) {
      const k = i * 6;
      let y = arr[k + 1] - 45 * dt;
      if (y < 0) y += 30;
      arr[k + 1] = y;
      arr[k + 4] = y + 1.1;
    }

    attr.needsUpdate = true;
    l.position.set(camera.position.x, 0, camera.position.z);
  });

  return (
    <lineSegments ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#bcd8ff" transparent opacity={0.22} />
    </lineSegments>
  );
}

/* ---------- SPARKS ---------- */

function Sparks({ speed }) {
  const ref = useRef();
  const N = 90;

  const st = useMemo(
    () => ({
      pos: new Float32Array(N * 3).fill(0),
      vel: new Float32Array(N * 3),
      life: new Float32Array(N),
    }),
    []
  );

  useFrame((_, delta) => {
    if (!ref.current) return;

    const d = Math.min(delta, 0.04);
    const active = speed > 40;

    for (let i = 0; i < N; i++) {
      const k = i * 3;
      let l = st.life[i] - d;

      if (l <= 0) {
        if (!active) {
          st.pos[k + 1] = -100;
          st.life[i] = 0;
          continue;
        }

        l = 0.25 + Math.random() * 0.35;
        const side = Math.random() < 0.5 ? -1 : 1;

        st.pos[k] = side * (0.9 + Math.random() * 0.2);
        st.pos[k + 1] = 0.4;
        st.pos[k + 2] = 3;

        st.vel[k] = (Math.random() - 0.5) * 4;
        st.vel[k + 1] = 1 + Math.random() * 4;
        st.vel[k + 2] = 14 + Math.random() * 14 + speed * 0.08;
      } else {
        st.pos[k] += st.vel[k] * d;
        st.pos[k + 1] = Math.max(0.05, st.pos[k + 1] + st.vel[k + 1] * d);
        st.vel[k + 1] -= 18 * d;
        st.pos[k + 2] += st.vel[k + 2] * d;
      }

      st.life[i] = l;
    }

    ref.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[st.pos, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#ffa733"
        size={0.12}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  );
}

/* ---------- WORLD ---------- */

function World({
  controls,
  speed,
  paused,
  gameOver,
  won,
  onCrash,
  onWin,
  onDistance,
  resetKey,
  cameraMode,
  equippedCar,
}) {
  const player = useRef();
  const traffic = useRef([]);
  const distanceRef = useRef(0);
  const collisionHandled = useRef(false);
  const reportTimer = useRef(0);
  const camLateral = useRef(0);
  const chaseLookTarget = useRef(new THREE.Vector3(0, 1, -20));
  const { camera } = useThree();

  const trafficData = useMemo(
    () => [
      { s: 42, lane: -2, color: "#ff1f5a" },
      { s: 95, lane: 2, color: "#e7edf6" },
      { s: 155, lane: 0, color: "#1e8cff" },
      { s: 215, lane: -4, color: "#ffbd4a" },
      { s: 275, lane: 4, color: "#a879ff" },
    ],
    []
  );

  const geo = useMemo(
    () => ({
      ground: makeRibbon(-90, 90, -0.04, 8),
      asphalt: makeRibbon(-6, 6, 0, 2),
      yellowL: makeRibbon(-5.25, -5.1, 0.02, 2),
      yellowR: makeRibbon(5.1, 5.25, 0.02, 2),
      cyanL: makeRibbon(-5.95, -5.8, 0.03, 2),
      cyanR: makeRibbon(5.8, 5.95, 0.03, 2),
      dash1: makeRibbon(-1.32, -1.18, 0.02, 2, (s) => s % 12 >= 6),
      dash2: makeRibbon(1.18, 1.32, 0.02, 2, (s) => s % 12 >= 6),
      glowL: makeRibbon(-5.8, -2.6, 0.015, 4),
      glowR: makeRibbon(2.6, 5.8, 0.015, 4),
      wires: [
        [-1, 5, "#ff3d9a"],
        [-1, 10, "#00eaff"],
        [-1, 15, "#ff3d9a"],
        [1, 5, "#00eaff"],
        [1, 10, "#ff3d9a"],
        [1, 15, "#00eaff"],
      ].map(([side, y, c]) => ({
        c,
        g:
          side < 0
            ? makeRibbon(-11.95, -11.8, y, 4)
            : makeRibbon(11.8, 11.95, y, 4),
      })),
    }),
    []
  );

  const textures = useMemo(() => {
    const pal = [
      ["#ffcf69", "#00eaff", "#ff3d9a"],
      ["#ff3d9a", "#a879ff", "#ffcf69"],
      ["#00eaff", "#45ffb1", "#ffffff"],
    ];

    return {
      windows: pal.map((p, i) => makeWindowTexture(p, 1234 + i * 977)),
      boards: [
        makeBillboardTexture("#ff3d9a", "NEON RUSH"),
        makeBillboardTexture("#00bfff", "NEON CITY"),
      ],
      signs: [
        makeSignTexture("#ff3d9a", "ネオン"),
        makeSignTexture("#42efff", "夜街"),
        makeSignTexture("#bdff4a", "速度"),
        makeSignTexture("#a879ff", "雷神"),
      ],
    };
  }, []);

  const buildings = useMemo(() => {
    const result = [];
    const colors = ["#17234a", "#242044", "#153c4c", "#3a1d46", "#192d3d"];

    for (let s = 12; s < FINISH_DISTANCE; s += 24) {
      [-1, 1].forEach((side, index) => {
        const k = Math.floor(s / 24);
        const height = 18 + ((s * 3 + index * 5) % 40);
        const offset = ROAD_WIDTH / 2 + BUILD_W / 2 + 6;
        const p = trackPosition(s, side * offset);

        result.push({
          id: `${s}-${side}`,
          position: [p.x, 0, p.z],
          angle: p.angle,
          side,
          height,
          color: colors[(k + index) % 5],
          neon: NEON[(k + index) % NEON.length],
          win: (k + index) % 3,
          sign: (k + index * 2) % 2 === 0 ? (k + index) % 4 : -1,
          signZ: ((k % 3) - 1) * 5,
          board: k % 5 === 0 ? (k / 5) % 2 : -1,
        });
      });
    }

    return result;
  }, []);

  useEffect(() => {
    distanceRef.current = 0;
    collisionHandled.current = false;
    reportTimer.current = 0;

    traffic.current.forEach((car, i) => {
      if (!car) return;
      car.userData.progress = trafficData[i].s;
      car.userData.lane = trafficData[i].lane;
    });

    camLateral.current = 0;
    chaseLookTarget.current.set(0, 1, -20);

    if (player.current) {
      player.current.position.set(0, 0, 0);
      player.current.rotation.set(0, 0, 0);
    }

    camera.position.set(0, 2.8, 8);
    camera.lookAt(0, 1, -20);
  }, [resetKey, trafficData, camera]);

  useFrame((_, delta) => {
    if (paused || gameOver || won) return;

    const dt = Math.min(delta, 0.04);

    distanceRef.current += (speed / 3.6) * dt * 1.7;

    if (distanceRef.current >= FINISH_DISTANCE) {
      distanceRef.current = FINISH_DISTANCE;
      onDistance(FINISH_DISTANCE);
      onWin();
      return;
    }

    if (controls.current.left) controls.current.lateral -= dt * 5;
    if (controls.current.right) controls.current.lateral += dt * 5;

    controls.current.lateral = THREE.MathUtils.clamp(
      controls.current.lateral,
      -MAX_LATERAL,
      MAX_LATERAL
    );

    const lateral = controls.current.lateral;
    const progress = distanceRef.current;
    const playerPoint = trackPosition(progress, lateral);

    if (player.current) {
      player.current.position.set(playerPoint.x, 0, playerPoint.z);
      player.current.rotation.y = -playerPoint.angle;

      player.current.rotation.z = THREE.MathUtils.damp(
        player.current.rotation.z,
        controls.current.left ? 0.045 : controls.current.right ? -0.045 : 0,
        5,
        dt
      );
    }

    traffic.current.forEach((car, i) => {
      if (!car) return;

      if (car.userData.progress === undefined) {
        car.userData.progress = trafficData[i].s;
        car.userData.lane = trafficData[i].lane;
      }

      let gap = car.userData.progress - progress;

      if (gap < -8) {
        car.userData.progress = progress + 85 + i * 28;
        car.userData.lane = LANES[Math.floor(Math.random() * LANES.length)];
        gap = car.userData.progress - progress;
      }

      const point = trackPosition(car.userData.progress, car.userData.lane);

      car.position.set(point.x, 0, point.z);
      car.rotation.y = -point.angle;

      if (
        !collisionHandled.current &&
        Math.abs(gap) < 3.1 &&
        Math.abs(car.userData.lane - lateral) < 1.35
      ) {
        collisionHandled.current = true;
        onCrash(Math.floor(progress));
      }
    });

    camLateral.current = THREE.MathUtils.damp(
      camLateral.current,
      lateral,
      8,
      dt
    );

    const carCameraPoint = (localX, localY, localZ) => ({
      x:
        playerPoint.x +
        Math.cos(playerPoint.angle) * localX -
        Math.sin(playerPoint.angle) * localZ,
      y: localY,
      z:
        playerPoint.z +
        Math.sin(playerPoint.angle) * localX +
        Math.cos(playerPoint.angle) * localZ,
    });

    let cameraPosition;
    let cameraTarget;

    /* ---------- HOOD CAMERA ---------- */

    if (cameraMode === "hood") {
      cameraPosition = carCameraPoint(0, 1.12, -1.9);
      cameraTarget = carCameraPoint(0, 1.0, -55);

      camera.position.set(
        cameraPosition.x,
        cameraPosition.y,
        cameraPosition.z
      );

      camera.lookAt(
        cameraTarget.x,
        cameraTarget.y,
        cameraTarget.z
      );
    }

    /* ---------- LOW CAMERA ---------- */

    else if (cameraMode === "low") {
      cameraPosition = carCameraPoint(0, 0.85, 6.5);
      cameraTarget = carCameraPoint(0, 0.7, -30);

      const desiredPosition = new THREE.Vector3(
        cameraPosition.x,
        cameraPosition.y,
        cameraPosition.z
      );

      camera.position.lerp(
        desiredPosition,
        1 - Math.exp(-8 * dt)
      );

      camera.lookAt(
        cameraTarget.x,
        cameraTarget.y,
        cameraTarget.z
      );
    }

    /* ---------- CHASE CAMERA ---------- */

    else {
      // Follow behind the player in the player's current direction.
      cameraPosition = carCameraPoint(
        -camLateral.current * 0.12,
        5.2,
        12
      );

      // Keep the camera looking ahead of the car.
      cameraTarget = carCameraPoint(
        0,
        1.15,
        -13
      );

      const desiredPosition = new THREE.Vector3(
        cameraPosition.x,
        cameraPosition.y,
        cameraPosition.z
      );

      const desiredTarget = new THREE.Vector3(
        cameraTarget.x,
        cameraTarget.y,
        cameraTarget.z
      );

      camera.position.lerp(
        desiredPosition,
        1 - Math.exp(-8 * dt)
      );

      chaseLookTarget.current.lerp(
        desiredTarget,
        1 - Math.exp(-9 * dt)
      );

      camera.lookAt(chaseLookTarget.current);
    }

    camera.fov = THREE.MathUtils.damp(
      camera.fov,
      62 + (speed / MAX_SPEED) * 20,
      3,
      dt
    );

    camera.updateProjectionMatrix();

    reportTimer.current += dt;

    if (reportTimer.current > 0.12) {
      onDistance(Math.floor(progress));
      reportTimer.current = 0;
    }
  });

  const finish = trackAt(FINISH_DISTANCE);

  return (
    <>
      <color attach="background" args={["#14083f"]} />
      <fog attach="fog" args={["#2b0f66", 60, 250]} />

      <ambientLight intensity={0.9} color="#7a6cff" />
      <hemisphereLight args={["#6fd8ff", "#3a0f50", 1.1]} />
      <directionalLight position={[-20, 30, 10]} intensity={1.6} color="#ff6fc0" />

      <Environment preset="night" />
      <Stars radius={200} depth={60} count={1800} factor={4} fade />

      <mesh geometry={geo.ground}>
        <meshStandardMaterial color="#120a33" roughness={0.5} metalness={0.3} />
      </mesh>

      <mesh geometry={geo.asphalt}>
        <meshStandardMaterial color="#12163a" roughness={0.16} metalness={0.85} />
      </mesh>

      {[geo.yellowL, geo.yellowR].map((g, i) => (
        <mesh key={`y${i}`} geometry={g}>
          <meshBasicMaterial color="#ffc93c" toneMapped={false} />
        </mesh>
      ))}

      {[geo.cyanL, geo.cyanR].map((g, i) => (
        <mesh key={`c${i}`} geometry={g}>
          <meshBasicMaterial color="#07adbc" toneMapped={false} />
        </mesh>
      ))}

      {[geo.dash1, geo.dash2].map((g, i) => (
        <mesh key={`d${i}`} geometry={g}>
          <meshBasicMaterial color="#6cff4a" />
        </mesh>
      ))}

      <mesh geometry={geo.glowL}>
        <meshBasicMaterial
          color="#ff3d9a"
          transparent
          opacity={0.12}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <mesh geometry={geo.glowR}>
        <meshBasicMaterial
          color="#00eaff"
          transparent
          opacity={0.12}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {geo.wires.map((w, i) => (
        <mesh key={`w${i}`} geometry={w.g}>
          <meshBasicMaterial color={w.c} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ))}

      {buildings.map((item) => (
        <Building
          key={item.id}
          item={item}
          windowTex={textures.windows[item.win]}
          signTex={item.sign >= 0 ? textures.signs[item.sign] : null}
          boardTex={item.board >= 0 ? textures.boards[item.board] : null}
        />
      ))}

      <Scenery />
      <Rain />

      {trafficData.map((car, i) => (
        <group
          key={`traffic-${i}`}
          ref={(el) => {
            traffic.current[i] = el;

            if (el && el.userData.progress === undefined) {
              el.userData.progress = car.s;
              el.userData.lane = car.lane;
            }
          }}
        >
          <RacingCar color={car.color} />
        </group>
      ))}

      <group ref={player} position={[0, 0, 0]} scale={0.48}>
        <HypercarModel key={equippedCar} carId={equippedCar} />
        <Sparks speed={speed} />
      </group>

      <group
        position={[finish.x, 0.08, finish.z]}
        rotation={[0, -finish.angle, 0]}
      >
        <mesh>
          <boxGeometry args={[ROAD_WIDTH, 0.08, 1.3]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>

        <mesh position={[0, 3, 0]}>
          <boxGeometry args={[ROAD_WIDTH, 0.35, 0.3]} />
          <meshBasicMaterial color="#ff2c9c" toneMapped={false} />
        </mesh>
      </group>

      <EffectComposer multisampling={0}>
        <Bloom intensity={1.2} luminanceThreshold={0.4} luminanceSmoothing={0.2} mipmapBlur />
        <Vignette offset={0.3} darkness={0.7} />
      </EffectComposer>
    </>
  );
}

/* ---------- SPEEDOMETER ---------- */

function Speedo({ speed }) {
  const R = 80;
  const C = 2 * Math.PI * R;
  const sweep = 0.75 * C;
  const frac = Math.min(1, speed / MAX_SPEED);
  const gear = speed < 2 ? "N" : Math.min(6, 1 + Math.floor(speed / 55));

  const ticks = Array.from({ length: 9 }, (_, i) => {
    const a = ((135 + i * 33.75) * Math.PI) / 180;

    return {
      x1: 100 + Math.cos(a) * 66,
      y1: 100 + Math.sin(a) * 66,
      x2: 100 + Math.cos(a) * 58,
      y2: 100 + Math.sin(a) * 58,
      i,
    };
  });

  return (
    <div className="speedo" aria-label={`Speed ${Math.round(speed)} kilometres per hour`}>
      <svg viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="96" className="speedo-face" />

        <circle
          cx="100"
          cy="100"
          r={R}
          className="speedo-track"
          strokeDasharray={`${sweep} ${C}`}
          transform="rotate(135 100 100)"
        />

        <circle
          cx="100"
          cy="100"
          r={R}
          className="speedo-arc"
          strokeDasharray={`${frac * sweep} ${C}`}
          transform="rotate(135 100 100)"
        />

        <circle
          cx="100"
          cy="100"
          r={R}
          className="speedo-red"
          strokeDasharray={`${0.1 * sweep} ${C}`}
          strokeDashoffset={-0.9 * sweep}
          transform="rotate(135 100 100)"
        />

        {ticks.map((t) => (
          <line
            key={t.i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            className="speedo-tick"
          />
        ))}

        <text x="100" y="82" className="speedo-gear">{gear}</text>
        <text x="100" y="104" className="speedo-flags">ABS ESP TCS</text>
        <text x="100" y="140" className="speedo-num">{Math.round(speed)}</text>
        <text x="100" y="158" className="speedo-unit">km/h</text>
      </svg>
    </div>
  );
}

/* ---------- MAIN GAME ---------- */

export default function DrivingGame({
  coins = 0,
  onCoinsEarned = () => {},
  equippedCar = "elitra",
}) {
  const controls = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    lateral: 0,
  });

  const hornTimer = useRef(null);
  const rewardedMilestones = useRef(0);

  const [speed, setSpeed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [won, setWon] = useState(false);
  const [distance, setDistance] = useState(0);
  const [hornMessage, setHornMessage] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [cameraMode, setCameraMode] = useState("chase");

  const cameraModes = [
    { id: "chase", label: "CHASE", key: "1" },
    { id: "hood", label: "HOOD", key: "2" },
    { id: "low", label: "LOW", key: "3" },
  ];

  function handleDistance(value) {
    const safeDistance = Math.max(0, Math.floor(value));
    setDistance(safeDistance);

    const milestone = Math.floor(safeDistance / 10);
    const coinsToAward = milestone - rewardedMilestones.current;

    if (coinsToAward > 0) {
      rewardedMilestones.current = milestone;
      onCoinsEarned(coinsToAward);
    }
  }

  const coinProgress = (distance % 10) * 10;
  const kmToNextCoin = 10 - (distance % 10);

  function honk() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const audio = new Ctx();
      const osc1 = audio.createOscillator();
      const osc2 = audio.createOscillator();
      const gain = audio.createGain();

      osc1.type = "square";
      osc2.type = "sawtooth";
      osc1.frequency.value = 420;
      osc2.frequency.value = 320;

      gain.gain.setValueAtTime(0.15, audio.currentTime);
      gain.gain.setValueAtTime(0.15, audio.currentTime + 0.8);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 1.1);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(audio.destination);

      osc1.start();
      osc2.start();
      osc1.stop(audio.currentTime + 1.1);
      osc2.stop(audio.currentTime + 1.1);

      osc1.onended = () => audio.close();
    } catch {
      // Audio is optional.
    }

    setHornMessage(true);
    clearTimeout(hornTimer.current);
    hornTimer.current = setTimeout(() => setHornMessage(false), 1200);
  }

  function restartGame() {
    const c = controls.current;
    c.left = false;
    c.right = false;
    c.up = false;
    c.down = false;
    c.lateral = 0;

    rewardedMilestones.current = 0;
    setSpeed(0);
    setDistance(0);
    setPaused(false);
    setGameOver(false);
    setWon(false);
    setCameraMode("chase");
    setResetKey((v) => v + 1);
  }

  useEffect(() => {
    const id = setInterval(() => {
      if (paused || gameOver || won) return;

      const c = controls.current;

      setSpeed((v) =>
        c.up
          ? Math.min(MAX_SPEED, v + 3)
          : c.down
          ? Math.max(0, v - 8)
          : Math.max(0, v - 0.25)
      );
    }, 50);

    return () => clearInterval(id);
  }, [paused, gameOver, won]);

  useEffect(() => {
    const down = (e) => {
      const key = e.key.toLowerCase();

      if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) {
        e.preventDefault();
      }

      if (gameOver || won) return;

      if (key === "a" || key === "arrowleft") controls.current.left = true;
      if (key === "d" || key === "arrowright") controls.current.right = true;
      if (key === "w" || key === "arrowup") controls.current.up = true;
      if (key === "s" || key === "arrowdown") controls.current.down = true;

      if (key === "h" && !e.repeat) honk();
      if (key === " " && !e.repeat) setPaused((v) => !v);

      if (key === "1") setCameraMode("chase");
      if (key === "2") setCameraMode("hood");
      if (key === "3") setCameraMode("low");
    };

    const up = (e) => {
      const key = e.key.toLowerCase();

      if (key === "a" || key === "arrowleft") controls.current.left = false;
      if (key === "d" || key === "arrowright") controls.current.right = false;
      if (key === "w" || key === "arrowup") controls.current.up = false;
      if (key === "s" || key === "arrowdown") controls.current.down = false;
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);

    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      clearTimeout(hornTimer.current);
    };
  }, [gameOver, won]);

  const streak = Math.min(1, Math.max(0, (speed - 90) / 200));

  return (
    <section className="driving-game" id="play">
      <div className="section-heading">
        <p>NEON RUSH / NIGHT CITY GRAND PRIX</p>
        <h2>OWN THE STREETS.</h2>
      </div>

      <div className="game-hud">
        <div className="hud-speed">
          <span className="hud-distance">
            {distance.toLocaleString()} / {FINISH_DISTANCE.toLocaleString()} KM
          </span>
        </div>

        <button onClick={() => setPaused((v) => !v)} disabled={gameOver || won}>
          {paused ? "RESUME" : "PAUSE"}
        </button>
      </div>

      <div className="game-canvas">
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 2.8, 8], fov: 62, near: 0.1, far: 400 }}
          gl={{
            antialias: false,
            toneMapping: THREE.ACESFilmicToneMapping,
          }}
        >
          <World
            controls={controls}
            speed={speed}
            paused={paused}
            gameOver={gameOver}
            won={won}
            onCrash={(value) => {
              handleDistance(value);
              setGameOver(true);
            }}
            onWin={() => {
              handleDistance(FINISH_DISTANCE);
              setWon(true);
            }}
            onDistance={handleDistance}
            resetKey={resetKey}
            cameraMode={cameraMode}
            equippedCar={equippedCar}
          />
        </Canvas>

        {/* CAMERA BUTTONS */}
        <div
          style={{
            position: "absolute",
            top: "18px",
            left: "18px",
            zIndex: 12,
            display: "flex",
            flexWrap: "wrap",
            gap: "7px",
            maxWidth: "min(440px, calc(100% - 36px))",
          }}
        >
          {cameraModes.map((mode) => (
            <button
              key={mode.id}
              onClick={() => setCameraMode(mode.id)}
              style={{
                padding: "10px 13px",
                borderRadius: "9px",
                border:
                  cameraMode === mode.id
                    ? "1px solid #00eaff"
                    : "1px solid rgba(255,255,255,0.25)",
                background:
                  cameraMode === mode.id
                    ? "rgba(0,234,255,0.2)"
                    : "rgba(8,10,28,0.85)",
                color: cameraMode === mode.id ? "#00eaff" : "#ffffff",
                fontSize: "10px",
                fontWeight: 900,
                letterSpacing: "1px",
                cursor: "pointer",
              }}
            >
              {mode.label} [{mode.key}]
            </button>
          ))}
        </div>

        {/* COINS */}
        <div
          className="coin-hud"
          style={{
            position: "absolute",
            top: "18px",
            right: "18px",
            zIndex: 10,
            width: "min(280px, calc(100% - 36px))",
            padding: "15px 17px",
            borderRadius: "15px",
            background: "rgba(8, 10, 28, 0.88)",
            border: "1px solid rgba(255, 190, 55, 0.55)",
            boxShadow: "0 0 22px rgba(255, 190, 55, 0.16)",
            backdropFilter: "blur(12px)",
            color: "#fff",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "12px",
            }}
          >
            <span
              style={{
                color: "#ffc94a",
                fontSize: "12px",
                fontWeight: 800,
                letterSpacing: "2px",
              }}
            >
              ◈ YOUR COINS
            </span>

            <strong style={{ color: "#ffd15c", fontSize: "23px", fontWeight: 900 }}>
              {coins.toLocaleString()}
            </strong>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "10px",
              letterSpacing: "1px",
              color: "#b9c0d8",
              marginBottom: "8px",
            }}
          >
            <span>DISTANCE REWARD</span>
            <span style={{ color: "#ffd15c" }}>+1 COIN / 10 KM</span>
          </div>

          <div
            style={{
              height: "9px",
              background: "rgba(255,255,255,0.13)",
              borderRadius: "20px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${coinProgress}%`,
                height: "100%",
                borderRadius: "20px",
                background: "linear-gradient(90deg, #ff9d24, #ffe16b)",
                boxShadow: "0 0 12px #ffc34a",
                transition: "width 0.25s linear",
              }}
            />
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: "9px",
              fontSize: "11px",
              color: "#c6cbe0",
            }}
          >
            <span>{distance % 10} / 10 KM</span>
            <span style={{ color: "#ffd15c" }}>
              {kmToNextCoin} KM TO NEXT COIN
            </span>
          </div>
        </div>

        <div className="speed-lines" style={{ opacity: streak }} />

        <Speedo speed={speed} />

        <button className="game-horn" onClick={honk} disabled={gameOver || won}>
          HORN
          <small>PRESS H</small>
        </button>

        {hornMessage && <div className="horn-flash">BEEP BEEP!</div>}

        {paused && !gameOver && !won && (
          <div className="game-overlay">
            <p>NEON RUSH</p>
            <h2>PAUSED</h2>
            <button onClick={() => setPaused(false)}>RESUME RACE</button>
          </div>
        )}

        {gameOver && (
          <div className="game-overlay">
            <p>RACE TERMINATED</p>
            <h2>GAME OVER</h2>
            <h3>{distance.toLocaleString()} KM</h3>
            <button onClick={restartGame}>TRY AGAIN</button>
          </div>
        )}

        {won && (
          <div className="game-overlay winner-overlay">
            <p>NEON RUSH GRAND PRIX</p>
            <h2>YOU ARE THE WINNER!</h2>
            <h3>{FINISH_DISTANCE.toLocaleString()} KM COMPLETED</h3>
            <p>THE CITY IS YOURS.</p>
            <button onClick={restartGame}>RACE AGAIN</button>
          </div>
        )}
      </div>

      <p className="game-instructions">
        W / ↑ ACCELERATE · S / ↓ BRAKE · A / ← LEFT · D / → RIGHT
        · H HORN · SPACE PAUSE · 1–3 CAMERA ANGLES
      </p>
    </section>
  );
}
