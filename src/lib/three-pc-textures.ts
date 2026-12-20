import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.anisotropy = 8;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface PCTextureBundle {
  moboMap: THREE.CanvasTexture;
  moboBump: THREE.CanvasTexture;
  brushedMetal: THREE.CanvasTexture;
  brushedBump: THREE.CanvasTexture;
  cpuIhsMap: THREE.CanvasTexture;
  gpuBackplateMap: THREE.CanvasTexture;
  ssdLabelMap: THREE.CanvasTexture;
  psuBadgeMap: THREE.CanvasTexture;
  meshPerforated: THREE.CanvasTexture;
  particleGlow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createPCTextures(): PCTextureBundle {
  // 1. Motherboard PCB Diffuse + Bump (512x640)
  const [mCanvas, mCtx] = createCanvas(512, 640);
  const [mbCanvas, mbCtx] = createCanvas(512, 640);

  mCtx.fillStyle = '#0d1016';
  mCtx.fillRect(0, 0, 512, 640);
  mbCtx.fillStyle = '#404040';
  mbCtx.fillRect(0, 0, 512, 640);

  // Subtle matte weave
  mCtx.strokeStyle = 'rgba(255,255,255,0.018)';
  mCtx.lineWidth = 1;
  for (let i = 0; i < 640; i += 8) {
    mCtx.beginPath();
    mCtx.moveTo(0, i);
    mCtx.lineTo(512, i);
    mCtx.stroke();
  }

  // PCB Signal Traces (cobalt-tinted silver)
  const drawTrace = (points: Array<[number, number]>, color = 'rgba(116,170,255,0.22)', lw = 1.5) => {
    mCtx.strokeStyle = color;
    mCtx.lineWidth = lw;
    mCtx.beginPath();
    points.forEach(([x, y], idx) => (idx === 0 ? mCtx.moveTo(x, y) : mCtx.lineTo(x, y)));
    mCtx.stroke();

    mbCtx.strokeStyle = '#9a9a9a';
    mbCtx.lineWidth = lw;
    mbCtx.beginPath();
    points.forEach(([x, y], idx) => (idx === 0 ? mbCtx.moveTo(x, y) : mbCtx.lineTo(x, y)));
    mbCtx.stroke();
  };

  // CPU <-> RAM bus traces
  for (let i = 0; i < 10; i++) {
    const y = 140 + i * 11;
    drawTrace([[250, y], [295, y], [312, y - 10], [355, y - 10]], 'rgba(148,185,245,0.18)', 1.2);
  }

  // CPU <-> PCIe x16 bus traces
  for (let i = 0; i < 12; i++) {
    const x = 155 + i * 9;
    drawTrace([[x, 265], [x, 340], [x - 14, 355], [x - 14, 415]], 'rgba(148,185,245,0.16)', 1.2);
  }

  // Audio isolation trace glowing cobalt on bottom left
  drawTrace([[48, 430], [72, 455], [72, 575], [98, 600]], 'rgba(45,129,255,0.75)', 2.2);

  // Diagonal architectural silkscreen lines
  mCtx.strokeStyle = 'rgba(242,241,238,0.14)';
  mCtx.lineWidth = 1.5;
  mCtx.strokeRect(18, 18, 476, 604);
  for (let i = 0; i < 6; i++) {
    mCtx.beginPath();
    mCtx.moveTo(320 + i * 18, 560);
    mCtx.lineTo(355 + i * 18, 610);
    mCtx.stroke();
  }

  // Mounting hole rings
  const mountPts: Array<[number, number]> = [
    [28, 28], [256, 28], [484, 28],
    [28, 320], [256, 320], [484, 320],
    [28, 612], [256, 612], [484, 612],
  ];
  mountPts.forEach(([x, y]) => {
    mCtx.beginPath();
    mCtx.arc(x, y, 7, 0, Math.PI * 2);
    mCtx.strokeStyle = 'rgba(218,188,125,0.65)';
    mCtx.lineWidth = 2;
    mCtx.stroke();
  });

  // Silkscreen branding
  mCtx.fillStyle = 'rgba(242,241,238,0.55)';
  mCtx.font = 'bold 18px monospace';
  mCtx.fillText('RAKITPC.ID', 340, 520);
  mCtx.fillStyle = 'rgba(116,170,255,0.8)';
  mCtx.font = 'bold 12px monospace';
  mCtx.fillText('B650 PRO • DDR5 • PCIE 5.0', 300, 540);
  mCtx.fillStyle = 'rgba(242,241,238,0.28)';
  mCtx.font = '10px monospace';
  mCtx.fillText('M.2_1 GEN5 x4', 110, 318);
  mCtx.fillText('DIMM A1 A2 B1 B2', 330, 88);

  const moboMap = finalizeTexture(mCanvas);
  const moboBump = finalizeTexture(mbCanvas, THREE.NoColorSpace);

  // 2. Brushed Anodized Aluminum (256x256)
  const [alCanvas, alCtx] = createCanvas(256, 256);
  const [albCanvas, albCtx] = createCanvas(256, 256);
  alCtx.fillStyle = '#1b1f28';
  alCtx.fillRect(0, 0, 256, 256);
  albCtx.fillStyle = '#808080';
  albCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const shade = 24 + Math.floor(Math.random() * 14);
    const alpha = 0.25 + Math.random() * 0.22;
    alCtx.fillStyle = `rgba(${shade + 8}, ${shade + 12}, ${shade + 20}, ${alpha})`;
    alCtx.fillRect(0, y, 256, 1);

    const bShade = 110 + Math.floor(Math.random() * 35);
    albCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
    albCtx.fillRect(0, y, 256, 1);
  }
  const brushedMetal = finalizeTexture(alCanvas, THREE.SRGBColorSpace, 2, 2);
  const brushedBump = finalizeTexture(albCanvas, THREE.NoColorSpace, 2, 2);

  // 3. CPU IHS Nickel-Silver Heatspreader (256x256)
  const [cpuCanvas, cpuCtx] = createCanvas(256, 256);
  const cpuGrad = cpuCtx.createLinearGradient(0, 0, 256, 256);
  cpuGrad.addColorStop(0, '#cfd5de');
  cpuGrad.addColorStop(0.5, '#a7b0bd');
  cpuGrad.addColorStop(1, '#dce2ea');
  cpuCtx.fillStyle = cpuGrad;
  cpuCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i++) {
    cpuCtx.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`;
    cpuCtx.fillRect(0, i, 256, 1);
  }
  // Laser etching
  cpuCtx.fillStyle = 'rgba(20, 26, 36, 0.72)';
  cpuCtx.font = 'bold 20px monospace';
  cpuCtx.textAlign = 'center';
  cpuCtx.fillText('RAKITPC', 128, 96);
  cpuCtx.font = 'bold 28px monospace';
  cpuCtx.fillText('X3D PRO', 128, 130);
  cpuCtx.font = '12px monospace';
  cpuCtx.fillStyle = 'rgba(20, 26, 36, 0.55)';
  cpuCtx.fillText('AM5 • 1718-PIN • 5.4GHz', 128, 160);
  cpuCtx.fillText('DESIGNED IN ID', 128, 198);
  // Corner alignment dot
  cpuCtx.fillStyle = '#c89b3c';
  cpuCtx.beginPath();
  cpuCtx.moveTo(22, 234);
  cpuCtx.lineTo(44, 234);
  cpuCtx.lineTo(22, 212);
  cpuCtx.closePath();
  cpuCtx.fill();
  const cpuIhsMap = finalizeTexture(cpuCanvas);

  // 4. GPU Backplate (512x256)
  const [gpCanvas, gpCtx] = createCanvas(512, 256);
  gpCtx.fillStyle = '#151922';
  gpCtx.fillRect(0, 0, 512, 256);
  // Racing bevel lines
  gpCtx.strokeStyle = 'rgba(242,241,238,0.12)';
  gpCtx.lineWidth = 2;
  gpCtx.strokeRect(14, 14, 484, 228);
  // Flow-through vent slits on right side
  gpCtx.fillStyle = '#07090d';
  for (let i = 0; i < 6; i++) {
    gpCtx.fillRect(350 + i * 22, 38, 11, 180);
  }
  gpCtx.strokeStyle = '#2d81ff';
  gpCtx.lineWidth = 3;
  gpCtx.beginPath();
  gpCtx.moveTo(24, 220);
  gpCtx.lineTo(310, 220);
  gpCtx.stroke();
  gpCtx.fillStyle = 'rgba(242,241,238,0.68)';
  gpCtx.font = 'bold 26px sans-serif';
  gpCtx.fillText('RTX STUDIO', 34, 128);
  gpCtx.fillStyle = '#74aaff';
  gpCtx.font = '13px monospace';
  gpCtx.fillText('TRI-AXIAL • 16GB GDDR6X • 312MM', 34, 154);
  const gpuBackplateMap = finalizeTexture(gpCanvas);

  // 5. NVMe SSD Label (256x64)
  const [sCanvas, sCtx] = createCanvas(256, 64);
  sCtx.fillStyle = '#10141c';
  sCtx.fillRect(0, 0, 256, 64);
  sCtx.fillStyle = '#2d81ff';
  sCtx.fillRect(0, 0, 8, 64);
  sCtx.fillStyle = '#f2f1ee';
  sCtx.font = 'bold 16px monospace';
  sCtx.fillText('NVME GEN5 2TB', 20, 28);
  sCtx.fillStyle = '#74aaff';
  sCtx.font = '11px monospace';
  sCtx.fillText('14,200 MB/s READ • M.2 2280', 20, 48);
  const ssdLabelMap = finalizeTexture(sCanvas);

  // 6. PSU Side Badge (256x128)
  const [pCanvas, pCtx] = createCanvas(256, 128);
  pCtx.fillStyle = '#11141b';
  pCtx.fillRect(0, 0, 256, 128);
  pCtx.strokeStyle = 'rgba(242,241,238,0.16)';
  pCtx.lineWidth = 2;
  pCtx.strokeRect(10, 10, 236, 108);
  pCtx.fillStyle = '#f2f1ee';
  pCtx.font = 'bold 34px monospace';
  pCtx.fillText('750W', 22, 62);
  pCtx.fillStyle = '#eab308';
  pCtx.fillRect(142, 32, 84, 28);
  pCtx.fillStyle = '#11141b';
  pCtx.font = 'bold 13px monospace';
  pCtx.fillText('80+ GOLD', 152, 51);
  pCtx.fillStyle = '#74aaff';
  pCtx.font = '12px monospace';
  pCtx.fillText('ATX 3.0 • FULL MODULAR', 22, 92);
  const psuBadgeMap = finalizeTexture(pCanvas);

  // 7. Perforated Mesh Texture for Case Front/Top (256x256)
  const [msCanvas, msCtx] = createCanvas(256, 256);
  msCtx.fillStyle = '#161b24';
  msCtx.fillRect(0, 0, 256, 256);
  msCtx.fillStyle = '#050608';
  for (let y = 8; y < 256; y += 14) {
    const offset = ((y - 8) / 14) % 2 === 0 ? 0 : 7;
    for (let x = 8 + offset; x < 256; x += 14) {
      msCtx.beginPath();
      msCtx.arc(x, y, 4.2, 0, Math.PI * 2);
      msCtx.fill();
    }
  }
  const meshPerforated = finalizeTexture(msCanvas, THREE.SRGBColorSpace, 2, 3);

  // 8. Soft Radial Particle Glow (64x64)
  const [ptCanvas, ptCtx] = createCanvas(64, 64);
  const ptGrad = ptCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  ptGrad.addColorStop(0, 'rgba(255,255,255,1)');
  ptGrad.addColorStop(0.28, 'rgba(116,170,255,0.85)');
  ptGrad.addColorStop(0.65, 'rgba(45,129,255,0.22)');
  ptGrad.addColorStop(1, 'rgba(45,129,255,0)');
  ptCtx.fillStyle = ptGrad;
  ptCtx.fillRect(0, 0, 64, 64);
  const particleGlow = finalizeTexture(ptCanvas);

  const all = [
    moboMap,
    moboBump,
    brushedMetal,
    brushedBump,
    cpuIhsMap,
    gpuBackplateMap,
    ssdLabelMap,
    psuBadgeMap,
    meshPerforated,
    particleGlow,
  ];

  return {
    moboMap,
    moboBump,
    brushedMetal,
    brushedBump,
    cpuIhsMap,
    gpuBackplateMap,
    ssdLabelMap,
    psuBadgeMap,
    meshPerforated,
    particleGlow,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}
