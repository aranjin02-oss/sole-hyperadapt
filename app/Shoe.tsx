"use client";
import type { Fit, Cut, Product } from "./types";

import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";

const { clamp, smoothstep } = THREE.MathUtils;
import { footCm } from "./sizing";
import { profile, sideCanvas } from "./sideCanvas";

type Shape = ReturnType<typeof profile>;
type ModelParts = {
  geometry: THREE.BufferGeometry;
  texture: THREE.CanvasTexture;
  shape: Shape;
  palette?: string[];
  id: number;
  fit?: Fit;
};
type Drag = {
  x: number;
  y: number;
  yaw: number;
  pitch: number;
  active: boolean;
  resume: number;
};
type ShoeProps = {
  src: string;
  alt: string;
  palette?: string[];
  id?: number;
  speed?: number;
};
type ModelProps = Pick<ShoeProps, "src" | "palette" | "speed"> & {
  id: number;
} & (
    | { worn: true; fit: Fit; control?: never }
    | { worn?: false; control: React.RefObject<Drag>; fit?: never }
  );
function paint(shape: Shape, palette: string[] | undefined, id: number) {
  const canvas = sideCanvas(shape, palette, id, true);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Sweep rounded cross sections around the long axis, recessing the collar.
function last({ section, w, h }: Shape, id: number) {
  const points: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const segments = 240,
    sides = 80;
  const power = (x: number, p: number) => Math.sign(x) * Math.abs(x) ** p;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const { x, upper, lower, width } = section(t);
    for (let j = 0; j < sides; j++) {
      const angle = (j * Math.PI * 2) / sides;
      const v = power(Math.sin(angle), 0.68);
      const z =
        power(Math.cos(angle), v > 0 ? 0.76 : 0.43) *
        (1 - 0.18 * Math.max(0, v));
      const y = lower + ((upper - lower) * (v + 1)) / 2;
      const neck = id === 5 ? 0.65 : 0.796;
      const d = ((t - neck) / 0.115) ** 2 + (z / 0.57) ** 2;
      const opening = v > 0.5 ? 1 - smoothstep(d, 0.61, 1) : 0;
      const shade = 1 - 0.92 * opening;
      points.push(x, y - opening * 0.24, z * width);
      colors.push(shade, shade, shade);
      uv.push((x + 1) / 2, 0.5 + (y * w) / (2 * h));
      if (i < segments) {
        const a = i * sides + j,
          b = i * sides + ((j + 1) % sides);
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }
  const mesh = new THREE.BufferGeometry();
  for (const [key, array, count] of [
    ["position", points, 3],
    ["uv", uv, 2],
    ["color", colors, 3],
  ] as const)
    mesh.setAttribute(key, new THREE.Float32BufferAttribute(array, count));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

function Upper({ geometry, texture, shape, palette, id, fit }: ModelParts) {
  return (
    <>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          transparent={!!fit?.inside}
          opacity={fit?.inside ? 0.26 : 1}
          depthWrite={!fit?.inside}
          map={texture}
          vertexColors
          roughness={0.81}
          side={THREE.DoubleSide}
        />
      </mesh>
      {!fit?.inside &&
        id !== 5 &&
        Array.from({ length: 6 }, (_, i) => {
          const { x, upper, width } = shape.section(0.29 + i * 0.049);
          return (
            <mesh
              key={i}
              position={[x, upper - 0.009, 0]}
              rotation={[Math.PI / 2, 0, 0.09 * (i % 2 ? 1 : -1)]}
            >
              <capsuleGeometry args={[0.011, width * 0.72, 4, 10]} />
              <meshStandardMaterial
                color={
                  palette?.[1] || (id === 2 || id === 4 ? "#27242c" : "#e3e3eb")
                }
              />
            </mesh>
          );
        })}
    </>
  );
}

function Model({
  src,
  control,
  palette,
  id,
  fit,
  speed = 0.4,
  worn,
}: ModelProps) {
  const ref = useRef<THREE.Group>(null);
  const image = useLoader(THREE.TextureLoader, src).image;
  const shape = useMemo(() => profile(image), [image]);
  const geometry = useMemo(() => last(shape, id), [shape, id]);
  const texture = useMemo(
    () => paint(shape, palette, id),
    [shape, palette, id],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  useFrame(({ clock, viewport }, dt) => {
    if (worn || !ref.current) return;
    const obj = ref.current,
      c = control.current;
    if (!c.active && performance.now() > c.resume)
      c.yaw += Math.min(dt, 0.05) * speed;
    obj.rotation.y = c.yaw;
    obj.rotation.x = THREE.MathUtils.damp(obj.rotation.x, c.pitch, 10, dt);
    const scale = Math.min(viewport.width * 0.44, viewport.height * 0.59);
    obj.scale.setScalar(scale);
    obj.position.y = speed
      ? scale * 0.034 * Math.sin(clock.elapsedTime * 1.6)
      : 0;
  });
  if (worn)
    return <Pair fit={fit} {...{ geometry, texture, shape, palette, id }} />;
  return (
    <group ref={ref}>
      <Upper {...{ geometry, texture, shape, palette, id }} />
    </group>
  );
}

export default function Shoe({ src, alt, palette, id = 5, speed }: ShoeProps) {
  const control = useRef<Drag>({
    x: 0,
    y: 0,
    yaw: 0,
    pitch: 0.16,
    active: false,
    resume: 0,
  });
  function move(e: React.PointerEvent<HTMLDivElement>) {
    const c = control.current;
    if (!c.active) return;
    const box = e.currentTarget.getBoundingClientRect();
    c.yaw += ((e.clientX - c.x) * 2 * Math.PI) / box.width;
    c.pitch = clamp(c.pitch + ((e.clientY - c.y) * 3) / box.height, -0.8, 0.96);
    c.x = e.clientX;
    c.y = e.clientY;
  }
  return (
    <div
      role="img"
      aria-label={alt}
      className="relative h-full w-full touch-pan-y cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        Object.assign(control.current, {
          active: true,
          x: e.clientX,
          y: e.clientY,
        });
      }}
      onPointerMove={move}
      onLostPointerCapture={() => {
        control.current.active = false;
        control.current.resume = performance.now() + 1800;
      }}
    >
      <Canvas
        camera={{ position: [0, 0, 6], fov: 32 }}
        dpr={[1, 2]}
        gl={{ antialias: true }}
        fallback={<img src={src} alt={alt} />}
      >
        <ambientLight intensity={2.35} />
        <directionalLight position={[-3, 4, 6]} intensity={1.15} />
        <Model
          key={src}
          speed={speed}
          src={src}
          control={control}
          palette={palette}
          id={id}
        />
      </Canvas>
    </div>
  );
}

import { OrbitControls } from "@react-three/drei";

// Radii along the ankle, sock cuff and tapered denim leg.
const sock = [
  [0.161, -0.19],
  [0.166, -0.04],
  [0.168, 0.09],
  [0.16, 0.2],
  [0.16, 0.29],
  [0.178, 0.47],
  [0.193, 0.61],
  [0.202, 0.63],
  [0.201, 0.7],
  [0.194, 0.712],
  [0.174, 0.71],
];
// Wide straight denim with a double-stitched hem just above the shoe collar.
const jeans = [
  [0.31, 0.075],
  [0.391, 0.075],
  [0.391, 0.117],
  [0.386, 0.13],
  [0.383, 0.205],
  [0.403, 0.27],
  [0.388, 0.32],
  [0.374, 0.37],
  [0.39, 0.46],
  [0.394, 0.53],
  [0.381, 0.66],
  [0.38, 1.05],
  [0.386, 1.54],
  [0.383, 1.92],
  [0.387, 2.3],
  [0.398, 2.68],
  [0.405, 3.1],
].map(([radius, height]) => [radius * 1.25, height]);
const pants = {
  jeans,
  wide: [
    [0.22, 0.16],
    [0.344, 0.16],
    [0.352, 0.22],
    [0.351, 0.3],
    [0.368, 0.38],
    [0.346, 0.48],
    [0.361, 0.6],
    [0.356, 1.3],
    [0.365, 2.1],
    [0.392, 3.1],
  ],
  joggers: [
    [0.164, 0.38],
    [0.204, 0.38],
    [0.214, 0.54],
    [0.275, 0.59],
    [0.291, 0.67],
    [0.27, 0.76],
    [0.292, 0.95],
    [0.33, 1.38],
    [0.304, 1.81],
    [0.338, 2.22],
    [0.362, 2.61],
    [0.386, 3.1],
  ],
  shorts: [
    [0.258, 1.92],
    [0.372, 1.92],
    [0.374, 2],
    [0.364, 2.23],
    [0.383, 2.65],
    [0.389, 3.1],
  ],
};
const shin = [
  [0.168, 0.63],
  [0.19, 0.87],
  [0.223, 1.04],
  [0.252, 1.25],
  [0.258, 1.38],
  [0.236, 1.62],
  [0.226, 1.78],
  [0.254, 1.98],
  [0.266, 2.15],
];
function Fabric({
  rings,
  denim = false,
  color = "#f5eee3",
}: {
  rings: number[][];
  denim?: boolean;
  color?: string;
}) {
  const cloth = useMemo(() => {
    const points = (
      denim
        ? [...rings, [rings === jeans ? rings[rings.length - 1][0] : 0.38, 5]]
        : rings
    ).map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(points, 192);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        y = p.getY(i),
        a = Math.atan2(z, x);
      const folds = denim
        ? 0.016 * Math.cos(a * 9 + y * 4) + 0.014 * Math.sin(5 * a - y * 7)
        : 0.012 * Math.cos(a * 48);
      const isJean = rings === jeans;
      const drape = isJean
        ? smoothstep(y, 0.13, 0.28) * (1 - smoothstep(y, 0.5, 0.84))
        : 0;
      const ripple = folds * (isJean ? smoothstep(y, 0.13, 0.32) : 1);
      const radius = 1 + ripple + drape * 0.028 * Math.cos(4 * a + 9 * y);
      p.setXYZ(
        i,
        x * radius * (denim ? 1.03 : 1.1),
        y + drape * 0.046 * Math.sin(2 * a + 6 * y),
        z * radius,
      );
    }
    g.computeVertexNormals();
    return g;
  }, [rings, denim]);
  return (
    <mesh geometry={cloth}>
      <meshStandardMaterial
        color={color}
        side={THREE.DoubleSide}
        roughness={0.93}
      />
    </mesh>
  );
}

function Leg({
  cut,
  fabric,
  side,
}: {
  cut: Cut;
  fabric: string;
  side: number;
}) {
  const rings = pants[cut];
  const seamColor =
    cut === "jeans" ? "#c39867" : new THREE.Color(fabric).multiplyScalar(0.62);

  return (
    <>
      <Fabric rings={sock} />
      {[0.52, 0.56, 0.675].map((y) => (
        <mesh key={y} position={[0, y, 0]} scale={[1.1, 1, 1]}>
          <cylinderGeometry
            args={[
              y > 0.65 ? 0.207 : 0.19 + (y - 0.52) * 0.11,
              y > 0.65 ? 0.207 : 0.19 + (y - 0.52) * 0.11,
              0.016,
              64,
            ]}
          />
          <meshStandardMaterial color={y > 0.65 ? "#e5dece" : "#482332"} />
        </mesh>
      ))}
      <Fabric rings={shin} color="#bf825d" />
      <Fabric rings={rings} denim color={fabric} />
      {[1, 2].map((index) => {
        const [radius, height] = rings[index];
        return (
          <mesh
            key={index}
            position={[0, height + 0.006, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[1.035, 1, 1]}
          >
            <torusGeometry
              args={[
                radius * (cut === "jeans" ? 1.002 : 1.012),
                cut === "jeans" ? 0.0035 : 0.005,
                6,
                80,
              ]}
            />
            <meshStandardMaterial color={seamColor} />
          </mesh>
        );
      })}
      {cut === "joggers" &&
        [-0.045, 0.045].map((offset) => (
          <mesh key={offset}>
            <tubeGeometry
              args={[
                new THREE.CatmullRomCurve3(
                  rings
                    .slice(3)
                    .map(([r, y]) => new THREE.Vector3(offset, y, side * r)),
                ),
                60,
                0.013,
                8,
                false,
              ]}
            />
            <meshStandardMaterial color="#f8efd9" />
          </mesh>
        ))}
    </>
  );
}

// Cross sections from the toe box through the arch to the heel.
function Foot({ side, ankleHeight }: { side: number; ankleHeight: number }) {
  const mesh = useMemo(() => {
    const rings = [
      [0, 0.06, 0.1, 0.01],
      [0.018, 0.027, 0.15, 0.115],
      [0.07, 0.008, 0.195, 0.235],
      [0.17, 0, 0.228, 0.278],
      [0.28, 0, 0.25, 0.293],
      [0.42, 0.016, 0.295, 0.261],
      [0.56, 0.045, 0.392, 0.209],
      [0.68, 0.033, 0.477, 0.187],
      [0.79, 0.006, ankleHeight, 0.182],
      [0.86, 0, ankleHeight, 0.178],
      [0.94, 0.012, 0.365, 0.154],
      [0.986, 0.06, 0.265, 0.087],
      [1, 0.13, 0.16, 0.01],
    ];
    const points: number[] = [],
      indices: number[] = [],
      count = 48;
    rings.forEach(([t, low, high, width], i) => {
      for (let j = 0; j < count; j++) {
        const a = (j * 2 * Math.PI) / count;
        const rise = (1 + Math.sin(a)) * 0.5;
        const arch = Math.exp(-(((t - 0.55) / 0.16) ** 2));
        const inner = (1 - side * Math.cos(a)) * 0.5;
        points.push(
          t,
          low + (high - low) * rise + 0.056 * inner * arch * (1 - rise),
          width * Math.cos(a) - side * 0.05 * (1 - t) ** 3,
        );
        if (i) {
          const k = i * count + j,
            next = i * count + ((j + 1) % count);
          indices.push(k - count, k, next - count, next - count, k, next);
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }, [side, ankleHeight]);
  return (
    <mesh geometry={mesh}>
      <meshStandardMaterial
        color="#f8d5a2"
        roughness={0.86}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function Pair(props: ModelParts & { fit: Fit }) {
  const { shape, id } = props;
  const ankle = shape.section(id === 5 ? 0.65 : 0.796);
  const tilt = id === 5 ? -0.205 : 0;
  const base = Math.min(
    ...Array.from({ length: 101 }, (_, i) => {
      const { x, lower } = shape.section(i / 100);
      return x * Math.sin(tilt) + lower * Math.cos(tilt);
    }),
  );
  const x = ankle.x * Math.cos(tilt) - ankle.upper * Math.sin(tilt);
  const y = ankle.x * Math.sin(tilt) + ankle.upper * Math.cos(tilt) - base;
  const { length, size, inside } = props.fit;
  const reference = footCm(41);
  const shoeScale = footCm(size) / reference;
  const footScale = length / reference;
  const shoeWidth = Math.sqrt(shoeScale);
  const footWidth = Math.sqrt(footScale);
  const toe = shape.section(0);
  const toeX = toe.x * Math.cos(tilt) - toe.lower * Math.sin(tilt);
  const reach = (x - toeX) * 0.94 * footScale;
  const height = y * shoeWidth;
  const shift = x * (1 - shoeScale);
  const stance = props.fit.cut === "jeans" ? 0.61 : 0.52;
  return (
    <group position={[0, -0.83, 0]}>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[-side * 0.26, 0, side * stance]}
          rotation={[0, side * 0.12, 0]}
        >
          <group
            position={[shift, 0, 0]}
            scale={[shoeScale, shoeWidth, shoeWidth]}
          >
            <group position={[0, -base, 0]} rotation={[0, 0, tilt]}>
              <Upper {...props} />
            </group>
          </group>
          <group position={[x, height, 0]} scale={[footWidth, 1, footWidth]}>
            <Leg cut={props.fit.cut} fabric={props.fit.fabric} side={side} />
          </group>
          {inside && (
            <group
              position={[x - reach, 0.113 * shoeWidth, 0]}
              scale={[reach + 0.24 * footScale, footWidth, footWidth]}
            >
              <Foot side={side} ankleHeight={height / footWidth} />
            </group>
          )}
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[shift, 0, 0]}
            scale={[1.23 * shoeScale, 0.49 * shoeWidth, 1]}
          >
            <circleGeometry args={[1, 64]} />
            <shaderMaterial
              transparent
              depthWrite={false}
              vertexShader="varying vec2 v; void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
              fragmentShader="varying vec2 v; void main(){gl_FragColor=vec4(.14,.09,.06,.45*(1.-smoothstep(.25,1.,length(v))));}"
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function WornShoes({
  source,
  palette,
  spin,
  angle,
  fit,
}: {
  source: Product;
  palette?: string[];
  spin: boolean;
  angle: number;
  fit: Fit;
}) {
  const orbit = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  useEffect(() => {
    if (orbit.current) orbit.current.setAzimuthalAngle((angle * Math.PI) / 180);
  }, [angle]);
  return (
    <Canvas
      camera={{ position: [0, 1.45, 6.3], fov: 36 }}
      dpr={[1, 2]}
      gl={{ antialias: true }}
    >
      <hemisphereLight intensity={1.9} color="#fffaff" groundColor="#e4d0bd" />
      <directionalLight position={[-4, 6, 4]} intensity={1.8} />
      <directionalLight position={[2, 3, -5]} intensity={1.1} />
      <Model
        src={"/" + source.image + ".webp"}
        id={source.id}
        palette={palette}
        fit={fit}
        worn
      />
      <OrbitControls
        target={[0, 0.52, 0]}
        ref={orbit}
        enableDamping={false}
        autoRotate={spin}
        autoRotateSpeed={1.9}
        enablePan={false}
        minPolarAngle={0.65}
        maxPolarAngle={1.53}
        minDistance={3.6}
        maxDistance={7.4}
      />
    </Canvas>
  );
}
