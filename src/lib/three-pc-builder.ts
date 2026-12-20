import * as THREE from 'three';
import { PCTextureBundle } from '@/lib/three-pc-textures';

export type PCPartId =
  | 'case'
  | 'mobo'
  | 'cpu'
  | 'ram'
  | 'storage'
  | 'cooler'
  | 'gpu'
  | 'psu'
  | 'glass';

export interface PCPartMeta {
  id: PCPartId;
  code: string;
  label: string;
  spec: string;
  metric: string;
  color: string;
  cameraPos: THREE.Vector3;
  cameraTarget: THREE.Vector3;
  calloutLocal: THREE.Vector3;
}

export interface PCPartHandle {
  meta: PCPartMeta;
  group: THREE.Group;
  assembledPos: THREE.Vector3;
  explodedPos: THREE.Vector3;
  assembledRot: THREE.Euler;
  explodedRot: THREE.Euler;
}

export interface BuiltPCAssembly {
  root: THREE.Group;
  parts: Record<PCPartId, PCPartHandle>;
  partList: PCPartHandle[];
  spinningFans: THREE.Object3D[];
  ramSticks: THREE.Object3D[];
  glassMaterial: THREE.MeshPhysicalMaterial;
  xrayMaterials: Array<{ mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial; origOpacity: number; origTransparent: boolean }>;
  cablePulses: Array<{ curve: THREE.CatmullRomCurve3; mesh: THREE.Mesh; speed: number; phase: number }>;
  cableGroup: THREE.Group;
  emissiveBars: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

function createSpinningFan(
  radius: number,
  depth: number,
  bladeCount: number,
  frameMat: THREE.Material,
  bladeMat: THREE.Material,
  haloMat?: THREE.Material,
  axis: 'x' | 'y' | 'z' = 'z'
): { wrapper: THREE.Group; rotor: THREE.Group } {
  const wrapper = new THREE.Group();

  // Outer frame ring
  const outer = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * 0.11, 10, 28),
    frameMat
  );
  wrapper.add(outer);

  // Subtle glowing halo ring
  if (haloMat) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.91, radius * 0.032, 8, 32),
      haloMat
    );
    halo.position.z = depth * 0.35;
    wrapper.add(halo);
  }

  // Square corner mount ears
  const earGeo = new THREE.BoxGeometry(radius * 0.38, radius * 0.38, depth * 0.75);
  const earPos = radius * 0.84;
  [
    [-earPos, -earPos],
    [earPos, -earPos],
    [-earPos, earPos],
    [earPos, earPos],
  ].forEach(([ex, ey]) => {
    const ear = new THREE.Mesh(earGeo, frameMat);
    ear.position.set(ex, ey, 0);
    wrapper.add(ear);
  });

  // Spinning rotor hub + curved blades
  const rotor = new THREE.Group();
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.27, radius * 0.27, depth * 0.8, 18),
    bladeMat
  );
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  // Metallic center cap
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.12, radius * 0.12, depth * 0.86, 16),
    new THREE.MeshStandardMaterial({
      color: '#4e5a70',
      metalness: 0.9,
      roughness: 0.22,
    })
  );
  cap.rotation.x = Math.PI / 2;
  rotor.add(cap);

  const bladeGeo = new THREE.BoxGeometry(radius * 0.64, radius * 0.22, depth * 0.12);
  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.z = angle;

    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(radius * 0.54, 0, 0);
    blade.rotation.x = 0.42;
    blade.rotation.y = 0.16;
    pivot.add(blade);
    rotor.add(pivot);
  }

  wrapper.add(rotor);

  if (axis === 'x') {
    wrapper.rotation.y = Math.PI / 2;
  } else if (axis === 'y') {
    wrapper.rotation.x = Math.PI / 2;
  }

  return { wrapper, rotor };
}

export function buildPCAssembly(tex: PCTextureBundle): BuiltPCAssembly {
  const root = new THREE.Group();
  const spinningFans: THREE.Object3D[] = [];
  const ramSticks: THREE.Object3D[] = [];
  const emissiveBars: THREE.MeshStandardMaterial[] = [];
  const xrayMaterials: BuiltPCAssembly['xrayMaterials'] = [];

  const registerMat = <T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>(m: T): T => {
    xrayMaterials.push({
      mat: m,
      origOpacity: m.opacity,
      origTransparent: m.transparent,
    });
    return m;
  };

  // Shared PBR Hardware Materials
  const matteCaseMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: '#11151d',
      map: tex.brushedMetal,
      bumpMap: tex.brushedBump,
      bumpScale: 0.012,
      metalness: 0.72,
      roughness: 0.42,
    })
  );

  const darkTrimMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: '#0a0d12',
      metalness: 0.55,
      roughness: 0.55,
    })
  );

  const meshMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: '#1d2432',
      map: tex.meshPerforated,
      metalness: 0.65,
      roughness: 0.48,
    })
  );

  const anodizedAlMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: '#202633',
      map: tex.brushedMetal,
      bumpMap: tex.brushedBump,
      bumpScale: 0.015,
      metalness: 0.85,
      roughness: 0.28,
    })
  );

  const brightSteelMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: '#8e98aa',
      metalness: 0.92,
      roughness: 0.2,
    })
  );

  const copperMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: '#c47b52',
      metalness: 0.95,
      roughness: 0.24,
    })
  );

  const goldPinMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: '#dfb354',
      metalness: 0.96,
      roughness: 0.22,
    })
  );

  const fanBladeMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: '#171c26',
      metalness: 0.35,
      roughness: 0.46,
    })
  );

  const cobaltGlowMat = new THREE.MeshStandardMaterial({
    color: '#74aaff',
    emissive: new THREE.Color('#2d81ff'),
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });
  emissiveBars.push(cobaltGlowMat);

  const iceWhiteGlowMat = new THREE.MeshStandardMaterial({
    color: '#e6f0ff',
    emissive: new THREE.Color('#4a95ff'),
    emissiveIntensity: 1.7,
    roughness: 0.18,
    metalness: 0.05,
  });
  emissiveBars.push(iceWhiteGlowMat);

  const emeraldPcbMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: '#0e2c26',
      metalness: 0.25,
      roughness: 0.52,
    })
  );

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: '#9fc5ff',
    metalness: 0.08,
    roughness: 0.06,
    transmission: 0.72,
    thickness: 0.12,
    transparent: true,
    opacity: 0.26,
    ior: 1.5,
    reflectivity: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
  });

  // =========================================================================
  // 1. CASE CHASSIS (ATX Mid-Tower)
  // =========================================================================
  const caseGroup = new THREE.Group();
  const cW = 4.6;
  const cH = 4.7;
  const cD = 2.2;
  const wallT = 0.09;

  // Back motherboard tray wall (at Z = -cD/2)
  const backTray = new THREE.Mesh(new THREE.BoxGeometry(cW, cH, wallT), matteCaseMat);
  backTray.position.set(0, 0, -cD / 2);
  caseGroup.add(backTray);

  // Bottom deck
  const bottomWall = new THREE.Mesh(new THREE.BoxGeometry(cW, wallT, cD), matteCaseMat);
  bottomWall.position.set(0, -cH / 2, 0);
  caseGroup.add(bottomWall);

  // Top perforated panel
  const topWall = new THREE.Mesh(new THREE.BoxGeometry(cW, wallT, cD), matteCaseMat);
  topWall.position.set(0, cH / 2, 0);
  caseGroup.add(topWall);
  const topMesh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.04, 1.5), meshMat);
  topMesh.position.set(-0.2, cH / 2 + 0.045, 0);
  caseGroup.add(topMesh);

  // Rear vertical wall (-X)
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, cH, cD), matteCaseMat);
  rearWall.position.set(-cW / 2, 0, 0);
  caseGroup.add(rearWall);

  // Front perforated airflow bezel (+X)
  const frontTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, cD), darkTrimMat);
  frontTop.position.set(cW / 2, cH / 2 - 0.16, 0);
  caseGroup.add(frontTop);
  const frontBot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, cD), darkTrimMat);
  frontBot.position.set(cW / 2, -cH / 2 + 0.16, 0);
  caseGroup.add(frontBot);
  const frontMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, cH - 0.65, cD - 0.25), meshMat);
  frontMesh.position.set(cW / 2 + 0.04, 0, 0);
  caseGroup.add(frontMesh);

  // Front accent cobalt hairline strip
  const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, cH - 0.8, 0.03), cobaltGlowMat);
  frontStrip.position.set(cW / 2 + 0.1, 0, cD / 2 - 0.08);
  caseGroup.add(frontStrip);

  // PSU Shroud inside bottom chamber
  const psuShroudTop = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.07, cD - 0.08), darkTrimMat);
  psuShroudTop.position.set(-0.55, -1.28, 0);
  caseGroup.add(psuShroudTop);
  const psuShroudFront = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.07, cD - 0.08), darkTrimMat);
  psuShroudFront.position.set(1.16, -1.8, 0);
  caseGroup.add(psuShroudFront);

  // Rubber cable grommets on motherboard tray
  [1.0, 0.1, -0.75].forEach((gy) => {
    const grommet = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.58, 0.04), darkTrimMat);
    grommet.position.set(0.82, gy, -cD / 2 + 0.06);
    caseGroup.add(grommet);
  });

  // 4 Machined Case Feet
  const footGeo = new THREE.CylinderGeometry(0.22, 0.25, 0.18, 20);
  [
    [-1.85, -0.78],
    [1.85, -0.78],
    [-1.85, 0.78],
    [1.85, 0.78],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(footGeo, darkTrimMat);
    foot.position.set(fx, -cH / 2 - 0.12, fz);
    caseGroup.add(foot);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.225, 0.015, 8, 24),
      brightSteelMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(fx, -cH / 2 - 0.14, fz);
    caseGroup.add(ring);
  });

  // 3 Front Intake Spinning 120mm Fans
  [-1.28, 0, 1.28].forEach((fy) => {
    const f = createSpinningFan(0.56, 0.18, 7, darkTrimMat, fanBladeMat, cobaltGlowMat, 'x');
    f.wrapper.position.set(cW / 2 - 0.18, fy, 0);
    caseGroup.add(f.wrapper);
    spinningFans.push(f.rotor);
  });

  // 1 Rear Exhaust Spinning 120mm Fan
  const rearFan = createSpinningFan(0.52, 0.18, 7, darkTrimMat, fanBladeMat, cobaltGlowMat, 'x');
  rearFan.wrapper.position.set(-cW / 2 + 0.18, 0.95, -0.05);
  caseGroup.add(rearFan.wrapper);
  spinningFans.push(rearFan.rotor);

  // Subtle corner edge highlight wireframe for drafting blueprint feel
  const caseWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(cW + 0.04, cH + 0.04, cD + 0.04)),
    new THREE.LineBasicMaterial({ color: '#2d81ff', transparent: true, opacity: 0.14 })
  );
  caseGroup.add(caseWire);

  // =========================================================================
  // 2. TEMPERED GLASS SIDE PANEL
  // =========================================================================
  const glassGroup = new THREE.Group();
  const glassPane = new THREE.Mesh(new THREE.BoxGeometry(cW - 0.08, cH - 0.08, 0.04), glassMaterial);
  glassGroup.add(glassPane);
  // Crisp smoked bezel border
  const bezelT = new THREE.Mesh(new THREE.BoxGeometry(cW - 0.02, 0.12, 0.05), darkTrimMat);
  bezelT.position.y = cH / 2 - 0.08;
  const bezelB = bezelT.clone();
  bezelB.position.y = -cH / 2 + 0.08;
  const bezelL = new THREE.Mesh(new THREE.BoxGeometry(0.12, cH - 0.02, 0.05), darkTrimMat);
  bezelL.position.x = -cW / 2 + 0.08;
  const bezelR = bezelL.clone();
  bezelR.position.x = cW / 2 - 0.08;
  glassGroup.add(bezelT, bezelB, bezelL, bezelR);
  // Glowing thin cobalt outline edge
  const glassEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(cW, cH, 0.045)),
    new THREE.LineBasicMaterial({ color: '#74aaff', transparent: true, opacity: 0.35 })
  );
  glassGroup.add(glassEdge);

  // =========================================================================
  // 3. ATX MOTHERBOARD
  // =========================================================================
  const moboGroup = new THREE.Group();
  const mW = 2.45;
  const mH = 3.05;
  const moboPcbMat = registerMat(
    new THREE.MeshStandardMaterial({
      map: tex.moboMap,
      bumpMap: tex.moboBump,
      bumpScale: 0.02,
      metalness: 0.3,
      roughness: 0.56,
    })
  );
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(mW, mH, 0.06), moboPcbMat);
  moboGroup.add(pcb);

  // Rear I/O Armor Shroud with glowing accent line
  const ioArmor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.38, 0.38), anodizedAlMat);
  ioArmor.position.set(-mW / 2 + 0.3, 0.72, 0.21);
  moboGroup.add(ioArmor);
  const ioGlow = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.9, 0.02), cobaltGlowMat);
  ioGlow.position.set(-mW / 2 + 0.32, 0.72, 0.41);
  moboGroup.add(ioGlow);

  // Top VRM heatsink
  const topVrm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.24), anodizedAlMat);
  topVrm.position.set(-0.22, 1.28, 0.14);
  moboGroup.add(topVrm);

  // AM5 CPU Socket retention frame
  const socketBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.08), darkTrimMat);
  socketBase.position.set(-0.18, 0.72, 0.05);
  moboGroup.add(socketBase);
  const socketRing = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.04), brightSteelMat);
  socketRing.position.set(-0.18, 0.72, 0.04);
  moboGroup.add(socketRing);

  // 4 DDR5 DIMM Slots
  for (let i = 0; i < 4; i++) {
    const dimm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.12), darkTrimMat);
    dimm.position.set(0.52 + i * 0.12, 0.72, 0.08);
    moboGroup.add(dimm);
  }

  // Armored PCIe x16 Slots
  [0, -0.58].forEach((py, idx) => {
    const pcie = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.1, 0.12),
      idx === 0 ? brightSteelMat : darkTrimMat
    );
    pcie.position.set(-0.42, py - 0.15, 0.08);
    moboGroup.add(pcie);
  });

  // Chipset Heatsink Block
  const chipset = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.15), anodizedAlMat);
  chipset.position.set(0.62, -0.88, 0.09);
  moboGroup.add(chipset);
  const chipsetLine = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.025, 0.02), cobaltGlowMat);
  chipsetLine.position.set(0.62, -0.68, 0.17);
  moboGroup.add(chipsetLine);

  // 24-pin ATX header + cylindrical capacitors
  const atxHeader = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), darkTrimMat);
  atxHeader.position.set(1.08, 0.35, 0.09);
  moboGroup.add(atxHeader);
  const capGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.11, 10);
  for (let i = 0; i < 6; i++) {
    const cap = new THREE.Mesh(capGeo, brightSteelMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(-0.62 + i * 0.11, 1.09, 0.07);
    moboGroup.add(cap);
  }

  // =========================================================================
  // 4. CPU PROCESSOR
  // =========================================================================
  const cpuGroup = new THREE.Group();
  const cpuSub = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.045), emeraldPcbMat);
  cpuGroup.add(cpuSub);
  const cpuPad = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.01), goldPinMat);
  cpuPad.position.z = -0.026;
  cpuGroup.add(cpuPad);
  const ihsMat = registerMat(
    new THREE.MeshStandardMaterial({
      map: tex.cpuIhsMap,
      metalness: 0.92,
      roughness: 0.22,
    })
  );
  const cpuIhs = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.05), ihsMat);
  cpuIhs.position.z = 0.042;
  cpuGroup.add(cpuIhs);

  // =========================================================================
  // 5. DDR5 RAM (4 Sticks with glowing ice-blue lightbars)
  // =========================================================================
  const ramGroup = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    const stick = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.12, 0.36), anodizedAlMat);
    stick.add(body);
    const goldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.06, 0.04), goldPinMat);
    goldEdge.position.set(0, 0, -0.18);
    stick.add(goldEdge);
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.062, 1.08, 0.06), iceWhiteGlowMat);
    lightBar.position.set(0, 0, 0.19);
    stick.add(lightBar);
    stick.position.set(i * 0.24 - 0.12, 0, 0);
    ramGroup.add(stick);
    ramSticks.push(stick);
  }

  // =========================================================================
  // 6. NVMe M.2 SSD
  // =========================================================================
  const ssdGroup = new THREE.Group();
  const ssdPcb = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.03), darkTrimMat);
  ssdGroup.add(ssdPcb);
  const ssdHeat = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.23, 0.07), anodizedAlMat);
  ssdHeat.position.z = 0.045;
  ssdGroup.add(ssdHeat);
  const ssdLabelMat = registerMat(
    new THREE.MeshStandardMaterial({
      map: tex.ssdLabelMap,
      metalness: 0.4,
      roughness: 0.35,
    })
  );
  const ssdTop = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.2, 0.008), ssdLabelMat);
  ssdTop.position.z = 0.084;
  ssdGroup.add(ssdTop);
  const ssdPins = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.21, 0.03), goldPinMat);
  ssdPins.position.set(-0.48, 0, 0);
  ssdGroup.add(ssdPins);

  // =========================================================================
  // 7. DUAL-TOWER AIR CPU COOLER (22 fins × 2 towers + 6 copper heatpipes + 2 fans)
  // =========================================================================
  const coolerGroup = new THREE.Group();
  // Copper coldplate base
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.1), copperMat);
  basePlate.position.z = -0.58;
  coolerGroup.add(basePlate);

  // Twin fin stacks using thin crisp aluminum plates
  const finGeo = new THREE.BoxGeometry(0.36, 1.05, 0.015);
  [-0.29, 0.29].forEach((tx) => {
    for (let i = 0; i < 16; i++) {
      const fin = new THREE.Mesh(finGeo, i === 15 ? darkTrimMat : brightSteelMat);
      fin.position.set(tx, 0, -0.3 + i * 0.058);
      coolerGroup.add(fin);
    }
    // Top anodized cap plate
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.07, 0.04), anodizedAlMat);
    cap.position.set(tx, 0, 0.62);
    coolerGroup.add(cap);
  });

  // 6 Curved Copper Heatpipes (TubeGeometry!)
  [-0.32, -0.16, 0, 0.16, 0.32].forEach((hy, idx) => {
    const sign = idx % 2 === 0 ? 1 : -1;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.29, hy, 0.67),
      new THREE.Vector3(-0.29, hy, -0.32),
      new THREE.Vector3(-0.1, hy * 0.6, -0.56),
      new THREE.Vector3(0.1, hy * 0.6, -0.56),
      new THREE.Vector3(0.29, hy * sign * 0.9, -0.32),
      new THREE.Vector3(0.29, hy, 0.67),
    ]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.028, 8, false), copperMat);
    coolerGroup.add(pipe);
  });

  // 2 Spinning Stealth 120mm Fans (center + front)
  const cFan1 = createSpinningFan(0.5, 0.14, 9, darkTrimMat, fanBladeMat, undefined, 'x');
  cFan1.wrapper.position.set(0, 0, 0.14);
  coolerGroup.add(cFan1.wrapper);
  spinningFans.push(cFan1.rotor);

  const cFan2 = createSpinningFan(0.5, 0.14, 9, darkTrimMat, fanBladeMat, cobaltGlowMat, 'x');
  cFan2.wrapper.position.set(0.59, 0, 0.14);
  coolerGroup.add(cFan2.wrapper);
  spinningFans.push(cFan2.rotor);

  // =========================================================================
  // 8. TRIPLE-FAN FLAGSHIP GPU (312mm equivalent)
  // =========================================================================
  const gpuGroup = new THREE.Group();
  const gLen = 2.95;
  const gDepth = 1.08;
  const gThick = 0.48;

  // Main shroud body
  const gpuShroud = new THREE.Mesh(
    new THREE.BoxGeometry(gLen, gThick, gDepth),
    anodizedAlMat
  );
  gpuGroup.add(gpuShroud);

  // Exposed internal heatsink fin rail
  const gpuHeatsink = new THREE.Mesh(
    new THREE.BoxGeometry(gLen - 0.18, gThick * 0.56, gDepth - 0.08),
    brightSteelMat
  );
  gpuHeatsink.position.y = 0.04;
  gpuGroup.add(gpuHeatsink);

  // Machined backplate with canvas texture on +Y
  const bpMat = registerMat(
    new THREE.MeshStandardMaterial({
      map: tex.gpuBackplateMap,
      metalness: 0.78,
      roughness: 0.32,
    })
  );
  const backplate = new THREE.Mesh(new THREE.BoxGeometry(gLen, 0.03, gDepth), bpMat);
  backplate.position.y = gThick / 2 + 0.015;
  gpuGroup.add(backplate);

  // Cobalt LED accent bar facing viewer (+Z)
  const gpuLed = new THREE.Mesh(new THREE.BoxGeometry(gLen - 0.4, 0.04, 0.025), cobaltGlowMat);
  gpuLed.position.set(0.05, 0.14, gDepth / 2 + 0.012);
  gpuGroup.add(gpuLed);

  // Metal PCIe I/O Bracket on left (-X)
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.05, gThick + 0.32, gDepth + 0.04), brightSteelMat);
  bracket.position.set(-gLen / 2 - 0.025, 0.06, 0);
  gpuGroup.add(bracket);

  // Gold PCIe x16 edge connector on rear (-Z)
  const pcieEdge = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.035, 0.14), goldPinMat);
  pcieEdge.position.set(-0.62, 0.16, -gDepth / 2 - 0.06);
  gpuGroup.add(pcieEdge);

  // 12VHPWR power socket on front (+Z)
  const pwrHeader = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.1), darkTrimMat);
  pwrHeader.position.set(0.6, 0.14, gDepth / 2 + 0.02);
  gpuGroup.add(pwrHeader);

  // 3 Spinning Axial Fans on underside (-Y) so clearly visible during Exploded tilt!
  [-0.92, 0, 0.92].forEach((fx) => {
    const gf = createSpinningFan(0.42, 0.1, 9, darkTrimMat, fanBladeMat, undefined, 'y');
    gf.wrapper.position.set(fx, -gThick / 2 - 0.02, 0);
    gpuGroup.add(gf.wrapper);
    spinningFans.push(gf.rotor);
  });

  // =========================================================================
  // 9. MODULAR POWER SUPPLY (PSU 750W 80+ Gold)
  // =========================================================================
  const psuGroup = new THREE.Group();
  const psuW = 1.48;
  const psuH = 0.88;
  const psuD = 1.38;
  const psuBox = new THREE.Mesh(new THREE.BoxGeometry(psuW, psuH, psuD), darkTrimMat);
  psuGroup.add(psuBox);

  const psuBadgeMat = registerMat(
    new THREE.MeshStandardMaterial({
      map: tex.psuBadgeMap,
      metalness: 0.35,
      roughness: 0.4,
    })
  );
  const psuSticker = new THREE.Mesh(new THREE.PlaneGeometry(psuW - 0.12, psuH - 0.14), psuBadgeMat);
  psuSticker.position.set(0, 0, psuD / 2 + 0.006);
  psuGroup.add(psuSticker);

  // Top spinning cooling fan
  const psuFan = createSpinningFan(0.54, 0.08, 7, darkTrimMat, fanBladeMat, undefined, 'y');
  psuFan.wrapper.position.set(0, psuH / 2 + 0.015, 0);
  psuGroup.add(psuFan.wrapper);
  spinningFans.push(psuFan.rotor);

  // Modular sockets on +X face
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const sock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.16), matteCaseMat);
      sock.position.set(psuW / 2 + 0.02, -0.15 + r * 0.28, -0.38 + c * 0.24);
      psuGroup.add(sock);
    }
  }

  // =========================================================================
  // 10. BRAIDED CABLES & ANIMATED ENERGY PULSES
  // =========================================================================
  const cableGroup = new THREE.Group();
  const cableMat = new THREE.MeshStandardMaterial({
    color: '#1b212e',
    metalness: 0.3,
    roughness: 0.72,
  });

  const cableCurves = [
    // 24-pin ATX (tray grommet -> mobo right edge)
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.84, 0.35, -0.96),
      new THREE.Vector3(0.86, 0.35, -0.58),
      new THREE.Vector3(0.52, 0.35, -0.54),
      new THREE.Vector3(0.4, 0.35, -0.78),
    ]),
    // 12VHPWR GPU power (PSU shroud -> GPU front socket)
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.35, -1.25, 0.12),
      new THREE.Vector3(0.32, -0.92, 0.44),
      new THREE.Vector3(0.18, -0.56, 0.42),
      new THREE.Vector3(0.12, -0.32, 0.18),
    ]),
    // EPS 8-pin CPU power
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.15, 2.05, -0.94),
      new THREE.Vector3(-1.15, 1.82, -0.72),
      new THREE.Vector3(-1.02, 1.48, -0.82),
    ]),
  ];

  const cablePulses: BuiltPCAssembly['cablePulses'] = [];
  const pulseGeo = new THREE.SphereGeometry(0.055, 10, 10);
  cableCurves.forEach((curve, i) => {
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, i === 0 ? 0.065 : 0.045, 8, false),
      cableMat
    );
    cableGroup.add(tube);

    const pulseMat = new THREE.MeshBasicMaterial({
      color: i === 1 ? '#2d81ff' : '#74aaff',
      transparent: true,
      opacity: 0.95,
    });
    const pulse = new THREE.Mesh(pulseGeo, pulseMat);
    cableGroup.add(pulse);
    cablePulses.push({ curve, mesh: pulse, speed: 0.38 + i * 0.09, phase: i * 0.33 });
  });

  // =========================================================================
  // ASSEMBLE & DEFINE EXACT ASSEMBLED vs EXPLODED TRANSFORMS
  // =========================================================================
  const makeHandle = (
    meta: PCPartMeta,
    group: THREE.Group,
    assembledPos: [number, number, number],
    explodedPos: [number, number, number],
    assembledRot: [number, number, number] = [0, 0, 0],
    explodedRot: [number, number, number] = [0, 0, 0]
  ): PCPartHandle => {
    const handle: PCPartHandle = {
      meta,
      group,
      assembledPos: new THREE.Vector3(...assembledPos),
      explodedPos: new THREE.Vector3(...explodedPos),
      assembledRot: new THREE.Euler(...assembledRot),
      explodedRot: new THREE.Euler(...explodedRot),
    };
    group.position.copy(handle.explodedPos);
    group.rotation.copy(handle.explodedRot);
    root.add(group);
    return handle;
  };

  const parts: Record<PCPartId, PCPartHandle> = {
    case: makeHandle(
      {
        id: 'case',
        code: '00 / CHASSIS',
        label: 'ATX Mid-Tower',
        spec: 'Max GPU 360mm • 4×120mm Fans',
        metric: 'AIRFLOW MESH',
        color: '#94a3b8',
        cameraPos: new THREE.Vector3(5.6, 1.9, 8.8),
        cameraTarget: new THREE.Vector3(0, 0, 0),
        calloutLocal: new THREE.Vector3(2.2, 2.25, 0.8),
      },
      caseGroup,
      [0, 0, 0],
      [-0.45, -0.05, -2.05],
      [0, 0, 0],
      [0, -0.05, 0]
    ),
    mobo: makeHandle(
      {
        id: 'mobo',
        code: '05 / MOBO',
        label: 'B650 ATX Pro',
        spec: 'AM5 • DDR5 4-DIMM • PCIe 5.0',
        metric: '4× DIMM / 3× M.2',
        color: '#74aaff',
        cameraPos: new THREE.Vector3(1.8, 1.1, 4.8),
        cameraTarget: new THREE.Vector3(-0.6, 0.35, -0.1),
        calloutLocal: new THREE.Vector3(-1.1, 1.45, 0.25),
      },
      moboGroup,
      [-0.65, 0.36, -0.92],
      [-0.75, 0.45, -0.18],
      [0, 0, 0],
      [0, 0.04, 0]
    ),
    cpu: makeHandle(
      {
        id: 'cpu',
        code: '02 / CPU',
        label: 'Ryzen X3D Pro',
        spec: 'Socket AM5 • 5.4GHz Boost • 120W',
        metric: '8C / 16T',
        color: '#34d399',
        cameraPos: new THREE.Vector3(0.4, 1.85, 3.6),
        cameraTarget: new THREE.Vector3(-0.85, 1.25, 1.2),
        calloutLocal: new THREE.Vector3(0.28, 0.32, 0.05),
      },
      cpuGroup,
      [-0.83, 1.08, -0.85],
      [-0.95, 1.18, 1.25],
      [0, 0, 0],
      [-0.14, 0.22, -0.05]
    ),
    ram: makeHandle(
      {
        id: 'ram',
        code: '03 / RAM',
        label: 'DDR5-6000 32GB',
        spec: 'Dual Channel • CL30 • Aluminum',
        metric: '2×16GB KIT',
        color: '#74aaff',
        cameraPos: new THREE.Vector3(2.8, 1.75, 4.2),
        cameraTarget: new THREE.Vector3(0.95, 1.18, 1.35),
        calloutLocal: new THREE.Vector3(0.18, 0.62, 0.12),
      },
      ramGroup,
      [-0.08, 1.08, -0.71],
      [1.15, 1.22, 1.48],
      [0, 0, 0],
      [-0.08, -0.26, 0.04]
    ),
    storage: makeHandle(
      {
        id: 'storage',
        code: '06 / NVME',
        label: 'Gen5 M.2 2TB',
        spec: '14,200 MB/s Read • Heatsink',
        metric: 'PCIE 5.0 x4',
        color: '#38bdf8',
        cameraPos: new THREE.Vector3(0.9, 0.25, 4.0),
        cameraTarget: new THREE.Vector3(-0.65, 0.2, 1.25),
        calloutLocal: new THREE.Vector3(0.45, 0.12, 0.08),
      },
      ssdGroup,
      [-0.82, 0.44, -0.84],
      [-0.5, 0.18, 1.55],
      [0, 0, 0],
      [-0.2, 0.18, -0.06]
    ),
    cooler: makeHandle(
      {
        id: 'cooler',
        code: '04 / COOLER',
        label: 'Dual-Tower Air',
        spec: 'Height 155mm • 6 Heatpipes • 250W',
        metric: '155 / 170MM',
        color: '#f59e0b',
        cameraPos: new THREE.Vector3(1.6, 3.25, 5.1),
        cameraTarget: new THREE.Vector3(-0.85, 2.35, 2.1),
        calloutLocal: new THREE.Vector3(0.55, 0.56, 0.35),
      },
      coolerGroup,
      [-0.83, 1.08, -0.22],
      [-0.85, 2.65, 2.2],
      [0, 0, 0],
      [0.24, -0.32, 0.08]
    ),
    gpu: makeHandle(
      {
        id: 'gpu',
        code: '01 / GPU',
        label: 'RTX 4070 SUPER',
        spec: 'Length 312mm • 16GB • Tri-Axial',
        metric: '312 / 360MM',
        color: '#2d81ff',
        cameraPos: new THREE.Vector3(2.2, -0.65, 5.8),
        cameraTarget: new THREE.Vector3(-0.25, -0.95, 2.55),
        calloutLocal: new THREE.Vector3(1.45, 0.25, 0.45),
      },
      gpuGroup,
      [-0.65, -0.38, -0.36],
      [-0.35, -1.05, 2.85],
      [0, 0, 0],
      [0.34, 0.24, -0.05]
    ),
    psu: makeHandle(
      {
        id: 'psu',
        code: '07 / PSU',
        label: '750W 80+ Gold',
        spec: 'ATX 3.0 • Full Modular • +50% Margin',
        metric: '379 / 750W',
        color: '#eab308',
        cameraPos: new THREE.Vector3(-0.2, -1.65, 4.9),
        cameraTarget: new THREE.Vector3(-1.4, -2.55, 0.65),
        calloutLocal: new THREE.Vector3(-0.68, 0.42, 0.68),
      },
      psuGroup,
      [-1.38, -1.8, -0.04],
      [-2.15, -2.35, 1.35],
      [0, 0, 0],
      [0.08, 0.34, -0.04]
    ),
    glass: makeHandle(
      {
        id: 'glass',
        code: '08 / GLASS',
        label: 'Tempered Glass',
        spec: '4mm Smoked Tint • Tool-Less Frame',
        metric: 'CLEAR VIEW',
        color: '#93c5fd',
        cameraPos: new THREE.Vector3(5.8, 1.4, 7.6),
        cameraTarget: new THREE.Vector3(1.2, 0.1, 2.2),
        calloutLocal: new THREE.Vector3(2.2, 1.9, 0),
      },
      glassGroup,
      [0, 0, cD / 2 + 0.04],
      [2.85, 0.15, 3.25],
      [0, 0, 0],
      [0, 0.34, 0]
    ),
  };

  root.add(cableGroup);

  const partList = Object.values(parts);

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    root,
    parts,
    partList,
    spinningFans,
    ramSticks,
    glassMaterial,
    xrayMaterials,
    cablePulses,
    cableGroup,
    emissiveBars,
    dispose,
  };
}
