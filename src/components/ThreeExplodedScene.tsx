'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createPCTextures } from '@/lib/three-pc-textures';
import { buildPCAssembly, PCPartId } from '@/lib/three-pc-builder';
import { RotateCcw, Eye, Layers, Box } from 'lucide-react';

interface ThreeExplodedSceneProps {
  /** Scroll progress from 0 (exploded) to 1 (assembled) */
  scrollProgress: number;
}

const CALLOUT_IDS: PCPartId[] = ['gpu', 'cpu', 'ram', 'cooler', 'mobo', 'storage', 'psu'];

type ViewMode = 'scroll' | 'explode' | 'assemble';

const FLOOR_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FLOOR_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uAssemble;
  varying vec3 vWorldPos;
  void main() {
    float dist = length(vWorldPos.xz);
    vec2 grid = abs(fract(vWorldPos.xz * 0.65 - 0.5) - 0.5) / fwidth(vWorldPos.xz * 0.65);
    float line = 1.0 - min(min(grid.x, grid.y), 1.0);

    vec2 subGrid = abs(fract(vWorldPos.xz * 2.6 - 0.5) - 0.5) / fwidth(vWorldPos.xz * 2.6);
    float subLine = 1.0 - min(min(subGrid.x, subGrid.y), 1.0);

    float fade = smoothstep(18.0, 2.5, dist);
    float ring1 = smoothstep(0.06, 0.0, abs(dist - (3.6 + sin(uTime * 0.8) * 0.08)));
    float ring2 = smoothstep(0.05, 0.0, abs(dist - 6.4));
    float scanWave = smoothstep(0.55, 0.0, abs(mod(dist - uTime * 1.65, 11.0) - 5.5)) * 0.24;

    vec3 baseCol = vec3(0.176, 0.506, 1.0);
    vec3 assembledCol = vec3(0.20, 0.83, 0.60);
    vec3 accent = mix(baseCol, assembledCol, uAssemble * 0.28);

    float alpha = (line * 0.26 + subLine * 0.06 + ring1 * 0.42 + ring2 * 0.16 + scanWave) * fade;
    gl_FragColor = vec4(accent, clamp(alpha, 0.0, 0.68));
  }
`;

const PARTICLE_VERTEX = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.y += sin(uTime * 0.55 + aPhase) * 0.22;
    p.x += cos(uTime * 0.35 + aPhase * 1.3) * 0.14;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aScale * uPixelRatio * (52.0 / max(2.0, -mvPosition.z));
    vAlpha = 0.28 + 0.42 * (0.5 + 0.5 * sin(uTime * 1.4 + aPhase * 2.0));
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  uniform sampler2D uSprite;
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec4 tex = texture2D(uSprite, gl_PointCoord);
    gl_FragColor = vec4(uColor * tex.rgb, tex.a * vAlpha);
  }
`;

export function ThreeExplodedScene({ scrollProgress }: ThreeExplodedSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const pinRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [webglError, setWebglError] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('scroll');
  const [xray, setXray] = useState(false);
  const [focusedPart, setFocusedPart] = useState<PCPartId | null>(null);
  const [partMetaMap, setPartMetaMap] = useState<
    Array<{ id: PCPartId; code: string; label: string; spec: string; metric: string; color: string }>
  >([]);

  // Mutable animation refs so 60fps loop reads latest props/UI without re-mounting WebGL
  const scrollProgRef = useRef(scrollProgress);
  const viewModeRef = useRef<ViewMode>(viewMode);
  const xrayRef = useRef(xray);
  const focusedRef = useRef<PCPartId | null>(focusedPart);

  useEffect(() => {
    scrollProgRef.current = scrollProgress;
  }, [scrollProgress]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    xrayRef.current = xray;
  }, [xray]);

  useEffect(() => {
    focusedRef.current = focusedPart;
  }, [focusedPart]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFocusedPart(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#06070a', 0.042);

    // Studio IBL Reflections via PMREMGenerator + RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      80
    );
    camera.position.set(5.4, 2.2, 9.6);

    // High-contrast Studio Lighting Rig
    const hemi = new THREE.HemisphereLight('#c4dcff', '#0c0f16', 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#f8fbff', 2.4);
    keyLight.position.set(6, 9, 8);
    scene.add(keyLight);

    const cobaltRim = new THREE.DirectionalLight('#2d81ff', 2.8);
    cobaltRim.position.set(-7, 4, -5);
    scene.add(cobaltRim);

    const warmCopperFill = new THREE.PointLight('#ffbb80', 1.35, 16, 1.8);
    warmCopperFill.position.set(3.5, -2.5, 4.5);
    scene.add(warmCopperFill);

    // Dynamic internal chassis core light
    const coreLight = new THREE.PointLight('#4a95ff', 3.4, 10, 1.6);
    coreLight.position.set(0.2, 0.5, 0.6);
    scene.add(coreLight);

    // Procedural Textures + Full 3D PC Assembly
    const textures = createPCTextures();
    const pc = buildPCAssembly(textures);
    scene.add(pc.root);

    setPartMetaMap(
      CALLOUT_IDS.map((id) => {
        const m = pc.parts[id].meta;
        return {
          id: m.id,
          code: m.code,
          label: m.label,
          spec: m.spec,
          metric: m.metric,
          color: m.color,
        };
      })
    );

    // Custom GLSL Blueprint Drafting Floor
    const floorUniforms = {
      uTime: { value: 0 },
      uAssemble: { value: 0 },
    };
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 42),
      new THREE.ShaderMaterial({
        vertexShader: FLOOR_VERTEX,
        fragmentShader: FLOOR_FRAGMENT,
        uniforms: floorUniforms,
        transparent: true,
        depthWrite: false,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3.35;
    scene.add(floor);

    // 3D Concentric Orbital Gyroscope Rings
    const orbitGroup = new THREE.Group();
    const orbitRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(4.45, 0.012, 8, 96),
      new THREE.MeshBasicMaterial({ color: '#2d81ff', transparent: true, opacity: 0.24 })
    );
    orbitRing1.rotation.x = Math.PI / 2.25;
    orbitRing1.rotation.y = 0.2;
    orbitGroup.add(orbitRing1);

    const orbitRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(5.65, 0.008, 8, 128),
      new THREE.MeshBasicMaterial({ color: '#f2f1ee', transparent: true, opacity: 0.12 })
    );
    orbitRing2.rotation.x = Math.PI / 1.85;
    orbitRing2.rotation.z = 0.35;
    orbitGroup.add(orbitRing2);

    const orbitRing3 = new THREE.Mesh(
      new THREE.TorusGeometry(6.5, 0.01, 8, 96),
      new THREE.MeshBasicMaterial({ color: '#74aaff', transparent: true, opacity: 0.1 })
    );
    orbitRing3.rotation.y = Math.PI / 3;
    orbitGroup.add(orbitRing3);

    scene.add(orbitGroup);

    // 520 Atmospheric Depth Motes (Custom GLSL Points)
    const pCount = 520;
    const positions = new Float32Array(pCount * 3);
    const scales = new Float32Array(pCount);
    const phases = new Float32Array(pCount);
    for (let i = 0; i < pCount; i++) {
      const r = 3.6 + Math.random() * 14.5;
      const theta = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 9.5;
      positions[i * 3 + 2] = Math.sin(theta) * r;
      scales[i] = 0.5 + Math.random() * 1.45;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    pGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    const pMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX,
      fragmentShader: PARTICLE_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: dpr },
        uSprite: { value: textures.particleGlow },
        uColor: { value: new THREE.Color('#8cbaff') },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // Interactive Drag-to-Orbit + Pointer Parallax State
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let userYaw = 0;
    let userPitch = 0;
    let targetYaw = 0;
    let targetPitch = 0;
    let pointerX = 0;
    let pointerY = 0;

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      dom.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;

      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        targetYaw += dx * 0.0065;
        targetPitch = Math.max(-0.42, Math.min(0.42, targetPitch + dy * 0.0045));
      }
    };

    const onPointerUp = () => {
      isDragging = false;
      dom.style.cursor = 'grab';
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);

    // Resize Observer
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Smooth animation state
    let currentAssemble = 0;
    const currentCamPos = camera.position.clone();
    const currentTarget = new THREE.Vector3(0, 0, 0);
    const desiredCamPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();
    const tempVec = new THREE.Vector3();
    const clock = new THREE.Clock();
    let rafId = 0;

    let isVisible = true;
    const visObserver = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
      },
      { threshold: 0.01 }
    );
    visObserver.observe(container);

    const easeInOutCubic = (t: number) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!isVisible) return;
      const elapsed = clock.elapsedTime;

      // Determine target assemble ratio (0 = exploded, 1 = assembled)
      const mode = viewModeRef.current;
      const rawTarget =
        mode === 'explode' ? 0 : mode === 'assemble' ? 1 : scrollProgRef.current;
      currentAssemble += (rawTarget - currentAssemble) * Math.min(1, dt * 5.2);
      const eased = easeInOutCubic(currentAssemble);

      // Update uniforms
      floorUniforms.uTime.value = elapsed;
      floorUniforms.uAssemble.value = eased;
      pMat.uniforms.uTime.value = elapsed;

      // Smooth orbit damping + subtle idle drift
      if (!isDragging && !focusedRef.current) {
        targetYaw *= 0.992;
        targetPitch *= 0.992;
      }
      userYaw += (targetYaw - userYaw) * 0.08;
      userPitch += (targetPitch - userPitch) * 0.08;

      // Animate all 9 3D hardware groups between Exploded and Assembled
      for (const part of pc.partList) {
        part.group.position.lerpVectors(part.explodedPos, part.assembledPos, eased);
        part.group.rotation.x = THREE.MathUtils.lerp(part.explodedRot.x, part.assembledRot.x, eased);
        part.group.rotation.y = THREE.MathUtils.lerp(part.explodedRot.y, part.assembledRot.y, eased);
        part.group.rotation.z = THREE.MathUtils.lerp(part.explodedRot.z, part.assembledRot.z, eased);

        // Gentle zero-gravity bobbing when exploded (settles to 0 as assembled!)
        if (eased < 0.98 && part.meta.id !== 'case') {
          const floatAmp = (1 - eased) * 0.085;
          const phase = part.meta.id.charCodeAt(0) * 0.7;
          part.group.position.y += Math.sin(elapsed * 1.35 + phase) * floatAmp;
        }
      }

      // Separate RAM sticks slightly in exploded view
      pc.ramSticks.forEach((stick, idx) => {
        const sep = 0.22 + (1 - eased) * 0.28;
        stick.position.x = (idx - 0.5) * sep;
      });

      // Continuous real spinning fans (GPU, Cooler, Case intake & exhaust, PSU)
      pc.spinningFans.forEach((rotor, idx) => {
        rotor.rotation.z -= dt * (9.5 + (idx % 3) * 1.8);
      });

      // Breathing glow on LED bars
      const pulse = 1.6 + Math.sin(elapsed * 2.2) * 0.45;
      pc.emissiveBars.forEach((m) => (m.emissiveIntensity = pulse));

      // Braided cables & traveling cobalt energy pulses fade in as PC assembles
      pc.cableGroup.visible = eased > 0.35;
      if (pc.cableGroup.visible) {
        pc.cablePulses.forEach((p) => {
          const t = (elapsed * p.speed + p.phase) % 1;
          p.curve.getPointAt(t, p.mesh.position);
          p.mesh.scale.setScalar(0.75 + 0.5 * Math.sin(elapsed * 8 + p.phase * 10));
        });
      }

      // X-Ray Blueprint Mode
      const isXray = xrayRef.current;
      pc.xrayMaterials.forEach((entry) => {
        const targetOp = isXray ? 0.28 : entry.origOpacity;
        entry.mat.transparent = isXray || entry.origTransparent;
        entry.mat.opacity += (targetOp - entry.mat.opacity) * Math.min(1, dt * 8);
      });
      pc.glassMaterial.opacity +=
        ((isXray ? 0.08 : 0.24) - pc.glassMaterial.opacity) * Math.min(1, dt * 8);

      // Slow orbital gyroscope rings rotation
      orbitRing1.rotation.z = elapsed * 0.08;
      orbitRing2.rotation.y = -elapsed * 0.055;
      orbitRing3.rotation.x = elapsed * 0.04;
      particles.rotation.y = elapsed * 0.025;

      // Camera target: either inspect focused part or orbit whole assembly
      const fId = focusedRef.current;
      if (fId) {
        const targetPart = pc.parts[fId];
        desiredTarget.copy(targetPart.group.position);
        const offsetDir = targetPart.meta.cameraPos
          .clone()
          .sub(targetPart.meta.cameraTarget)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), userYaw * 0.5);
        desiredCamPos.copy(desiredTarget).add(offsetDir);
      } else {
        const radius = THREE.MathUtils.lerp(11.6, 8.6, eased);
        const baseYaw = 0.52 + Math.sin(elapsed * 0.22) * 0.14 + userYaw + pointerX * 0.16;
        const basePitch = 0.22 + userPitch - pointerY * 0.08;
        desiredCamPos.set(
          Math.sin(baseYaw) * Math.cos(basePitch) * radius,
          Math.sin(basePitch) * radius + 0.35,
          Math.cos(baseYaw) * Math.cos(basePitch) * radius
        );
        desiredTarget.set(0, THREE.MathUtils.lerp(0.1, -0.05, eased), 0);
      }

      currentCamPos.lerp(desiredCamPos, Math.min(1, dt * 4.2));
      currentTarget.lerp(desiredTarget, Math.min(1, dt * 5.0));
      camera.position.copy(currentCamPos);
      camera.lookAt(currentTarget);

      renderer.render(scene, camera);

      // Project 3D part anchors to 2D DOM callout pins (direct mutation = 60fps, 0 React re-renders)
      const w = container.clientWidth;
      const h = container.clientHeight;
      pc.root.updateMatrixWorld();

      CALLOUT_IDS.forEach((id) => {
        const el = pinRefs.current[id];
        if (!el) return;
        const part = pc.parts[id];
        tempVec.copy(part.meta.calloutLocal);
        part.group.localToWorld(tempVec);
        tempVec.project(camera);

        const offscreen = tempVec.z < -1 || tempVec.z > 1;
        const px = (tempVec.x * 0.5 + 0.5) * w;
        const py = (-tempVec.y * 0.5 + 0.5) * h;

        const isFocused = focusedRef.current === id;
        const hideWhenDense = !isFocused && eased > 0.88 && id !== 'gpu' && id !== 'cpu' && id !== 'ram';
        const show = !offscreen && !hideWhenDense && px > 12 && px < w - 12 && py > 12 && py < h - 12;

        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-12px, -50%)`;
        el.style.opacity = show ? (isFocused ? '1' : '0.88') : '0';
        el.style.pointerEvents = show ? 'auto' : 'none';
      });
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      visObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      pc.dispose();
      textures.dispose();
      pGeo.dispose();
      pMat.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#06070a]">
        <img
          src="/images/hero-pc-rig.jpg"
          alt="RakitPC.id Custom Rig"
          className="max-h-[420px] object-contain opacity-90"
        />
      </div>
    );
  }

  const activePartData = focusedPart
    ? partMetaMap.find((p) => p.id === focusedPart)
    : null;

  return (
    <div className="relative h-full w-full select-none">
      {/* Three.js WebGL Mount */}
      <div
        ref={mountRef}
        data-cursor="DRAG 3D"
        className="absolute inset-0 h-full w-full touch-none"
      />

      {/* Real-time 3D Projected Part Callout Pins */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10 hidden sm:block">
        {partMetaMap.map((p) => {
          const isActive = focusedPart === p.id;
          return (
            <button
              key={p.id}
              ref={(el) => {
                pinRefs.current[p.id] = el;
              }}
              type="button"
              onClick={() => setFocusedPart(isActive ? null : p.id)}
              data-cursor="INSPECT"
              style={{ opacity: 0 }}
              className={`absolute left-0 top-0 flex items-center gap-2 transition-opacity duration-200 cursor-pointer group ${
                isActive ? 'z-30' : 'z-10'
              }`}
            >
              <span
                className={`relative flex h-5 w-5 shrink-0 items-center justify-center rounded-full border bg-[#06070A]/85 backdrop-blur-sm transition-transform group-hover:scale-125 ${
                  isActive ? 'border-[#2D81FF] scale-125' : 'border-white/35'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: isActive ? '#2D81FF' : p.color }}
                />
              </span>
              <span
                className={`whitespace-nowrap border px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] backdrop-blur-md transition-colors ${
                  isActive
                    ? 'border-[#2D81FF] bg-[#0B162B]/95 text-white'
                    : 'border-white/[0.14] bg-[#06070A]/80 text-[#F2F1EE]/85 group-hover:border-[#2D81FF]/70'
                }`}
              >
                <span className="text-[#74AAFF] mr-1.5">{p.code.split(' / ')[0]}</span>
                {p.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Focused Part Spec Inspector Card */}
      {activePartData && (
        <div className="absolute right-4 bottom-20 z-30 w-64 sm:w-72 border border-[#2D81FF]/60 bg-[#080C15]/92 p-4 backdrop-blur-xl shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#74AAFF]">
                {activePartData.code}
              </div>
              <h3 className="font-archivo text-base font-bold text-white mt-0.5">
                {activePartData.label}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setFocusedPart(null)}
              className="border border-white/15 px-2 py-0.5 font-mono text-[10px] text-[#F2F1EE]/70 hover:border-[#2D81FF] hover:text-white cursor-pointer"
            >
              ESC
            </button>
          </div>
          <p className="mt-2 text-xs text-[#F2F1EE]/70">{activePartData.spec}</p>
          <div className="mt-3 flex items-center justify-between border-t border-white/[0.08] pt-2 font-mono text-[10px]">
            <span className="text-[#F2F1EE]/45">TELEMETRY</span>
            <span className="font-bold text-emerald-400">{activePartData.metric}</span>
          </div>
        </div>
      )}

      {/* Bottom Interactive 3D HUD Control Bar */}
      <div className="absolute inset-x-0 bottom-4 z-30 flex flex-wrap items-center justify-center gap-2 px-4 pointer-events-none">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 border border-white/[0.14] bg-[#07090F]/85 p-1 backdrop-blur-xl shadow-2xl">
          <button
            type="button"
            onClick={() => {
              setViewMode('scroll');
              setFocusedPart(null);
            }}
            className={`px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer ${
              viewMode === 'scroll'
                ? 'bg-[#2D81FF] text-white'
                : 'text-[#F2F1EE]/65 hover:text-white'
            }`}
          >
            Auto Scroll
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('explode');
              setFocusedPart(null);
            }}
            className={`inline-flex items-center gap-1 px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer ${
              viewMode === 'explode'
                ? 'bg-[#F2F1EE] text-[#08090C]'
                : 'text-[#F2F1EE]/65 hover:text-white'
            }`}
          >
            <Layers className="h-3 w-3" />
            Explode
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('assemble');
              setFocusedPart(null);
            }}
            className={`inline-flex items-center gap-1 px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer ${
              viewMode === 'assemble'
                ? 'bg-[#F2F1EE] text-[#08090C]'
                : 'text-[#F2F1EE]/65 hover:text-white'
            }`}
          >
            <Box className="h-3 w-3" />
            Assemble
          </button>

          <span className="mx-1 h-4 w-px bg-white/[0.14]" />

          <button
            type="button"
            onClick={() => setXray(!xray)}
            className={`inline-flex items-center gap-1 px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer ${
              xray
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'text-[#F2F1EE]/65 hover:text-white'
            }`}
          >
            <Eye className="h-3 w-3" />
            X-Ray
          </button>

          {focusedPart && (
            <button
              type="button"
              onClick={() => setFocusedPart(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#74AAFF] hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset View
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
