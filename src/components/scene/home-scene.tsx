import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import gsap from "gsap";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  SRGBColorSpace,
  TextureLoader,
  type Group,
  type Texture,
} from "three";

import type { ScenePrint } from "@/lib/samples";
import { seeded } from "@/lib/seed";

const INK = "#292923";
const IVORY = "#F4EFE6";
const BEIGE = "#E9DFD1";
const TERRACOTTA = "#C4674A";
const OLIVE = "#66705B";
const BROWN = "#96765C";

interface Props {
  prints: ScenePrint[];
  /** Narrow, portrait screens get a tighter, taller arrangement. */
  compact: boolean;
  entering: boolean;
  paused: boolean;
  onEntered: () => void;
  onOpen: (print: ScenePrint) => void;
  onHover: (print: ScenePrint | null) => void;
  onProgress: (settled: number, total: number) => void;
}

interface Slot {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  height: number;
  speed: number;
  phase: number;
}

/** Spots close to the lens, kept clear of the headline and the lettering in the corners. */
const NEAR_WIDE: [number, number][] = [
  [5.4, 1.4],
  [3.1, -2.9],
  [0.4, -3.7],
  [2.7, 3.4],
  [6.8, -0.9],
];
const NEAR_TALL: [number, number][] = [
  [1.5, 5],
  [-1.9, -4.1],
];

/** A sculptural spiral: a few prints close to the lens at the edges, the rest receding into the haze. */
function arrange(count: number, compact: boolean): Slot[] {
  const rnd = seeded(2026);
  const anchors = compact ? NEAR_TALL : NEAR_WIDE;
  const slots: Slot[] = [];
  for (let i = 0; i < count; i++) {
    const anchor = anchors[i];
    const far = count - anchors.length;
    const t = far > 0 ? Math.max(0, i - anchors.length) / far : 0;
    const angle = i * 2.39996 + rnd() * 0.5;
    const reach = (2.4 + rnd() * 5.8) * (compact ? 0.42 : 1);
    const lift = (1.2 + rnd() * 3) * (compact ? 1.75 : 1);
    slots.push({
      x: anchor ? anchor[0] + (rnd() - 0.5) * 0.5 : Math.cos(angle) * reach,
      y: anchor ? anchor[1] + (rnd() - 0.5) * 0.4 : Math.sin(angle) * lift,
      z: anchor ? 0.8 + rnd() * 1.8 : (compact ? -5 : -3) - t * 12 - rnd() * 1.5,
      rx: (rnd() - 0.5) * 0.3,
      ry: (rnd() - 0.5) * 0.9,
      rz: (rnd() - 0.5) * 0.5,
      height: anchor ? 1.3 + rnd() * 0.45 : 1.7 + rnd() * 1.3,
      speed: 0.25 + rnd() * 0.35,
      phase: rnd() * Math.PI * 2,
    });
  }
  return slots;
}

/** Loads each picture on its own, so one failed image never empties the scene. */
function usePrintTextures(prints: ScenePrint[], onProgress: (settled: number, total: number) => void) {
  const [textures, setTextures] = useState<Record<string, Texture>>({});
  const progress = useRef(onProgress);
  useEffect(() => {
    progress.current = onProgress;
  }, [onProgress]);
  // Reload only when the set of pictures changes, not when their temporary links are renewed.
  const key = prints.map((p) => p.id).join("|");
  const latest = useRef(prints);
  useEffect(() => {
    latest.current = prints;
  }, [prints]);

  useEffect(() => {
    const wanted = latest.current;
    const loader = new TextureLoader();
    loader.setCrossOrigin("anonymous");
    const loaded: Texture[] = [];
    let settled = 0;
    let cancelled = false;
    const total = wanted.length;
    progress.current(0, total);
    const settle = () => {
      settled += 1;
      if (!cancelled) progress.current(settled, total);
    };
    for (const print of wanted) {
      loader.load(
        print.src,
        (texture) => {
          texture.colorSpace = SRGBColorSpace;
          texture.anisotropy = 4;
          loaded.push(texture);
          if (cancelled) {
            texture.dispose();
            return;
          }
          setTextures((current) => ({ ...current, [print.id]: texture }));
          settle();
        },
        undefined,
        settle,
      );
    }
    return () => {
      cancelled = true;
      for (const texture of loaded) texture.dispose();
    };
  }, [key]);

  return textures;
}

function Print({
  print,
  slot,
  texture,
  onOpen,
  onHover,
}: {
  print: ScenePrint;
  slot: Slot;
  texture: Texture | undefined;
  onOpen: (print: ScenePrint) => void;
  onHover: (print: ScenePrint | null) => void;
}) {
  const group = useRef<Group>(null);
  const hovered = useRef(false);
  const lift = useRef(0);
  const width = slot.height * print.aspect;
  const border = 0.07;
  const foot = slot.height * 0.14;

  useFrame((state, delta) => {
    const node = group.current;
    if (!node) return;
    const step = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    lift.current += ((hovered.current ? 1 : 0) - lift.current) * Math.min(1, step * 6);
    const h = lift.current;
    const depth = 1 / (1 + Math.abs(slot.z) * 0.12);
    node.position.set(
      slot.x + Math.sin(t * slot.speed + slot.phase) * 0.14 - state.pointer.x * 0.35 * depth,
      slot.y + Math.cos(t * slot.speed * 0.8 + slot.phase) * 0.18 - state.pointer.y * 0.2 * depth,
      slot.z + h * 1.3,
    );
    node.rotation.set(
      slot.rx * (1 - h) + Math.sin(t * 0.3 + slot.phase) * 0.03,
      slot.ry * (1 - h) + Math.cos(t * 0.22 + slot.phase) * 0.05,
      slot.rz * (1 - h * 0.8),
    );
    node.scale.setScalar(1 + h * 0.14);
  });

  const over = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    hovered.current = true;
    onHover(print);
    document.body.style.cursor = "pointer";
  };
  const out = () => {
    hovered.current = false;
    onHover(null);
    document.body.style.cursor = "";
  };

  return (
    <group
      ref={group}
      onPointerOver={over}
      onPointerOut={out}
      onClick={(event) => {
        event.stopPropagation();
        onOpen(print);
      }}
    >
      <mesh position={[0, -foot / 2, 0]}>
        <planeGeometry args={[width + border * 2, slot.height + border * 2 + foot]} />
        <meshStandardMaterial color={IVORY} roughness={0.95} side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0, 0.012]}>
        <planeGeometry args={[width, slot.height]} />
        {texture ? (
          <meshBasicMaterial key="picture" map={texture} toneMapped={false} />
        ) : (
          <meshBasicMaterial key="blank" color={BEIGE} toneMapped={false} />
        )}
      </mesh>
    </group>
  );
}

interface TextLine {
  text: string;
  italic?: boolean;
  color?: string;
}

/** Draws the headline into a texture so it can sit inside the scene, between the photographs. */
function drawHeadline(compact: boolean): CanvasTexture {
  const lines: TextLine[] = compact
    ? [
        { text: "Some" },
        { text: "moments" },
        { text: "deserve" },
        { text: "to stay" },
        { text: "forever.", italic: true, color: TERRACOTTA },
      ]
    : [
        { text: "Some moments" },
        { text: "deserve to stay" },
        { text: "forever.", italic: true, color: TERRACOTTA },
      ];
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = compact ? 2300 : 1180;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const family = '"Playfair Display", Georgia, serif';
    const fontOf = (line: TextLine, size: number) => `${line.italic ? "italic " : ""}400 ${size}px ${family}`;
    let size = compact ? 430 : 300;
    for (const line of lines) {
      ctx.font = fontOf(line, size);
      const width = ctx.measureText(line.text).width;
      if (width > canvas.width * 0.96) size = Math.floor((size * canvas.width * 0.96) / width);
    }
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "rgba(244,239,230,0.72)";
    ctx.font = '500 46px "DM Mono", ui-monospace, monospace';
    ctx.letterSpacing = "14px";
    ctx.fillText("THE 2026 ARCHIVE", 8, 70);
    ctx.letterSpacing = "0px";
    // A soft pool of darkness under the letters keeps them readable over bright prints.
    for (const halo of [3, 2, 1, 0]) {
      let y = 150 + size * 0.82;
      ctx.shadowColor = halo ? "rgba(20,20,17,0.9)" : "transparent";
      ctx.shadowBlur = halo * 34;
      for (const line of lines) {
        ctx.font = fontOf(line, size);
        ctx.fillStyle = line.color ?? IVORY;
        ctx.fillText(line.text, 0, y);
        y += size * 0.98;
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function Headline({ compact }: { compact: boolean }) {
  const [texture, setTexture] = useState<CanvasTexture | null>(null);
  const aspect = useThree((state) => state.viewport.aspect);
  const group = useRef<Group>(null);

  useEffect(() => {
    let made: CanvasTexture | null = null;
    let cancelled = false;
    const fonts = [
      '400 100px "Playfair Display"',
      'italic 400 100px "Playfair Display"',
      '500 40px "DM Mono"',
    ];
    const draw = () => {
      if (cancelled) return;
      made = drawHeadline(compact);
      setTexture(made);
    };
    Promise.all(fonts.map((font) => document.fonts.load(font))).then(draw, draw);
    return () => {
      cancelled = true;
      made?.dispose();
    };
  }, [compact]);

  useFrame((state) => {
    const node = group.current;
    if (!node) return;
    const t = state.clock.elapsedTime;
    node.position.y = (compact ? 0.4 : 0.25) + Math.sin(t * 0.3) * 0.06;
    node.rotation.y = (compact ? 0 : 0.1) + state.pointer.x * 0.05;
    node.rotation.x = -state.pointer.y * 0.03;
  });

  if (!texture) return null;
  const ratio = compact ? 2300 / 2048 : 1180 / 2048;
  const width = compact ? Math.min(5.6, 9.4 * aspect) : Math.min(7.6, 5.2 * aspect);
  return (
    <group ref={group} position={[compact ? 0 : -1.5, 0.25, 0]}>
      <mesh renderOrder={10}>
        <planeGeometry args={[width, width * ratio]} />
        <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function drawNote(text: string, hand: boolean, paper: string, ink: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = hand ? 256 : 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = hand ? '600 78px "Caveat", cursive' : '500 44px "DM Mono", monospace';
    if (!hand) ctx.letterSpacing = "8px";
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 4);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const NOTES = [
  { text: "keep this one!", hand: true },
  { text: "14 MAR 2026", hand: false },
  { text: "4pm chai, always", hand: true },
  { text: "02 AUG 2026", hand: false },
  { text: "friday, obviously", hand: true },
  { text: "31 DEC 2026", hand: false },
  { text: "who took this?", hand: true },
];

function Drifter({ slot, children }: { slot: Slot; children: React.ReactNode }) {
  const group = useRef<Group>(null);
  useFrame((state) => {
    const node = group.current;
    if (!node) return;
    const t = state.clock.elapsedTime;
    node.position.set(
      slot.x + Math.sin(t * slot.speed + slot.phase) * 0.3 - state.pointer.x * 0.25,
      slot.y + Math.cos(t * slot.speed + slot.phase) * 0.35 - state.pointer.y * 0.15,
      slot.z,
    );
    node.rotation.set(slot.rx + t * slot.speed * 0.25, slot.ry + t * slot.speed * 0.18, slot.rz);
  });
  return <group ref={group}>{children}</group>;
}

/** Date labels, handwritten notes and torn scraps of paper drifting between the prints. */
function Ephemera({ compact }: { compact: boolean }) {
  const [notes, setNotes] = useState<CanvasTexture[]>([]);
  useEffect(() => {
    let made: CanvasTexture[] = [];
    let cancelled = false;
    const draw = () => {
      if (cancelled) return;
      made = NOTES.map((note, index) =>
        drawNote(note.text, note.hand, index % 2 === 0 ? BEIGE : IVORY, note.hand ? "#5b4636" : INK),
      );
      setNotes(made);
    };
    Promise.all([
      document.fonts.load('600 60px "Caveat"'),
      document.fonts.load('500 40px "DM Mono"'),
    ]).then(draw, draw);
    return () => {
      cancelled = true;
      for (const texture of made) texture.dispose();
    };
  }, []);

  const slots = useMemo(() => {
    const rnd = seeded(77);
    const spread = compact ? 0.45 : 1;
    return Array.from({ length: NOTES.length + 16 }, (_, i) => ({
      x: (rnd() - 0.5) * 15 * spread,
      y: (rnd() - 0.5) * (compact ? 11 : 7),
      z: 2.5 - rnd() * 12,
      rx: rnd() * 3,
      ry: rnd() * 3,
      rz: (rnd() - 0.5) * 1.2,
      height: 0.12 + rnd() * 0.22,
      speed: 0.12 + rnd() * 0.25,
      phase: rnd() * 6 + i,
    }));
  }, [compact]);

  const scraps = [IVORY, BEIGE, BROWN, OLIVE, BEIGE, TERRACOTTA, IVORY, BEIGE];

  return (
    <>
      {slots.map((slot, index) => {
        const note = NOTES[index];
        const texture = notes[index];
        if (note) {
          if (!texture) return null;
          const calm = { ...slot, rx: 0, ry: slot.ry * 0.1, speed: slot.speed * 0.4, z: 1.5 - index * 1.3 };
          return (
            <NoteCard key={index} slot={calm} texture={texture} hand={note.hand} />
          );
        }
        return (
          <Drifter key={index} slot={slot}>
            <mesh scale={[slot.height * (1 + (index % 3) * 0.6), slot.height, 1]}>
              <planeGeometry args={[1, 1]} />
              <meshStandardMaterial
                color={scraps[index % scraps.length] ?? IVORY}
                roughness={1}
                side={DoubleSide}
              />
            </mesh>
          </Drifter>
        );
      })}
    </>
  );
}

function NoteCard({ slot, texture, hand }: { slot: Slot; texture: CanvasTexture; hand: boolean }) {
  const group = useRef<Group>(null);
  useFrame((state) => {
    const node = group.current;
    if (!node) return;
    const t = state.clock.elapsedTime;
    node.position.set(
      slot.x + Math.sin(t * slot.speed + slot.phase) * 0.2 - state.pointer.x * 0.3,
      slot.y + Math.cos(t * slot.speed + slot.phase) * 0.25 - state.pointer.y * 0.18,
      slot.z,
    );
    node.rotation.set(0, Math.sin(t * 0.2 + slot.phase) * 0.25, slot.rz * 0.5);
  });
  const width = hand ? 1.15 : 0.95;
  return (
    <group ref={group}>
      <mesh>
        <planeGeometry args={[width, hand ? width / 2 : width / 4]} />
        <meshBasicMaterial map={texture} side={DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Dust() {
  const geometry = useMemo(() => {
    const rnd = seeded(9);
    const positions = new Float32Array(320 * 3);
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] = (rnd() - 0.5) * 22;
      positions[i + 1] = (rnd() - 0.5) * 12;
      positions[i + 2] = 5 - rnd() * 20;
    }
    const made = new BufferGeometry();
    made.setAttribute("position", new BufferAttribute(positions, 3));
    return made;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const group = useRef<Group>(null);
  useFrame((state) => {
    if (group.current) group.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.05) * 0.12;
  });
  return (
    <group ref={group}>
      <points geometry={geometry}>
        <pointsMaterial color={BROWN} size={0.035} sizeAttenuation transparent opacity={0.7} depthWrite={false} />
      </points>
    </group>
  );
}

/** Eases the camera toward the pointer, and flies it through the photographs on entry. */
function CameraRig({ compact, entering, onEntered }: { compact: boolean; entering: boolean; onEntered: () => void }) {
  const flight = useRef({ value: 0 });
  const done = useRef(onEntered);
  useEffect(() => {
    done.current = onEntered;
  }, [onEntered]);

  useEffect(() => {
    if (!entering) return;
    const tween = gsap.to(flight.current, {
      value: 1,
      duration: 2.4,
      ease: "power2.inOut",
      onComplete: () => done.current(),
    });
    return () => {
      tween.kill();
    };
  }, [entering]);

  useFrame((state, delta) => {
    const step = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const p = flight.current.value;
    const home = compact ? 13.5 : 10;
    const camera = state.camera;
    const targetX = (state.pointer.x * 0.9 + Math.sin(t * 0.16) * 0.3) * (1 - p);
    const targetY = (state.pointer.y * 0.5 + Math.cos(t * 0.13) * 0.15) * (1 - p);
    camera.position.x += (targetX - camera.position.x) * Math.min(1, step * 2.2);
    camera.position.y += (targetY - camera.position.y) * Math.min(1, step * 2.2);
    camera.position.z = home + (-9 - home) * p;
    camera.lookAt(0, 0, -3 - p * 14);
  });
  return null;
}

/** The home page's world: photographs, notes and the headline, floating in a dark, hazy room. */
export default function HomeScene({
  prints,
  compact,
  entering,
  paused,
  onEntered,
  onOpen,
  onHover,
  onProgress,
}: Props) {
  const [dpr, setDpr] = useState(1.5);
  const slots = useMemo(() => arrange(prints.length, compact), [prints.length, compact]);
  const textures = usePrintTextures(prints, onProgress);

  return (
    <Canvas
      flat
      dpr={[1, dpr]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [0, 0, compact ? 13.5 : 10], fov: 42, near: 0.1, far: 60 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={[INK]} />
      <fog attach="fog" args={[INK, compact ? 11 : 10, compact ? 34 : 36]} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[4, 6, 8]} intensity={1.6} color="#ffe9d2" />
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      <CameraRig compact={compact} entering={entering} onEntered={onEntered} />
      <Headline compact={compact} />
      {prints.map((print, index) => {
        const slot = slots[index];
        return slot ? (
          <Print
            key={print.id}
            print={print}
            slot={slot}
            texture={textures[print.id]}
            onOpen={onOpen}
            onHover={onHover}
          />
        ) : null;
      })}
      <Ephemera compact={compact} />
      <Dust />
    </Canvas>
  );
}
