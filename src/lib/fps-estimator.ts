import {
  BuildSelections,
  ComponentCategory,
  PCComponent,
  TargetResolution,
} from '@/types/pc';

export interface GameFpsEstimate {
  id: string;
  title: string;
  genre: 'Esports' | 'AAA' | 'Open World';
  preset: string;
  fps: number;
  maxBarFps: number;
  tier: 'Competitive' | 'High Refresh' | 'Smooth' | 'Playable';
}

interface GameProfile {
  id: string;
  title: string;
  genre: 'Esports' | 'AAA' | 'Open World';
  preset: string;
  cpuWeight: number;
  gpuWeight: number;
  base1080pMax: number;
  scale1440p: number;
  scale4k: number;
  maxBarFps: number;
}

const GAME_PROFILES: GameProfile[] = [
  {
    id: 'valorant',
    title: 'Valorant',
    genre: 'Esports',
    preset: 'High • Competitive',
    cpuWeight: 0.68,
    gpuWeight: 0.32,
    base1080pMax: 520,
    scale1440p: 0.84,
    scale4k: 0.62,
    maxBarFps: 480,
  },
  {
    id: 'cs2',
    title: 'Counter-Strike 2',
    genre: 'Esports',
    preset: 'High • 16:9',
    cpuWeight: 0.55,
    gpuWeight: 0.45,
    base1080pMax: 410,
    scale1440p: 0.78,
    scale4k: 0.52,
    maxBarFps: 360,
  },
  {
    id: 'apex',
    title: 'Apex Legends',
    genre: 'Esports',
    preset: 'High • Adaptive Off',
    cpuWeight: 0.42,
    gpuWeight: 0.58,
    base1080pMax: 295,
    scale1440p: 0.74,
    scale4k: 0.46,
    maxBarFps: 280,
  },
  {
    id: 'gtav',
    title: 'GTA V Enhanced',
    genre: 'Open World',
    preset: 'Very High',
    cpuWeight: 0.4,
    gpuWeight: 0.6,
    base1080pMax: 210,
    scale1440p: 0.75,
    scale4k: 0.48,
    maxBarFps: 200,
  },
  {
    id: 'cyberpunk',
    title: 'Cyberpunk 2077',
    genre: 'AAA',
    preset: 'Ultra • Raster',
    cpuWeight: 0.28,
    gpuWeight: 0.72,
    base1080pMax: 165,
    scale1440p: 0.71,
    scale4k: 0.43,
    maxBarFps: 160,
  },
  {
    id: 'wukong',
    title: 'Black Myth: Wukong',
    genre: 'AAA',
    preset: 'High • TSR 75%',
    cpuWeight: 0.25,
    gpuWeight: 0.75,
    base1080pMax: 145,
    scale1440p: 0.69,
    scale4k: 0.41,
    maxBarFps: 140,
  },
];

export function estimateGameFps(
  cpu: PCComponent | null | undefined,
  gpu: PCComponent | null | undefined,
  ram: PCComponent | null | undefined,
  resolution: TargetResolution = '1440p Gaming'
): GameFpsEstimate[] {
  if (!cpu && !gpu) return [];

  const cpuScore = cpu ? Math.max(15, Math.min(100, cpu.performance_score)) : 50;
  // If no discrete GPU, check iGPU fallback
  const hasIgpu = Boolean(cpu?.specs.integrated_graphics);
  const gpuScore = gpu
    ? Math.max(15, Math.min(100, gpu.performance_score))
    : hasIgpu
    ? 22
    : 0;

  if (gpuScore === 0) return [];

  // Subtle RAM bonus (DDR5 & >=32GB adds small stability/frame-pacing boost)
  const ramCap = Number(ram?.specs.capacity_gb || 16);
  const isDdr5 = ram?.specs.ddr_type === 'DDR5';
  const ramMultiplier =
    1 + (ramCap >= 32 ? 0.03 : ramCap < 16 ? -0.07 : 0) + (isDdr5 ? 0.03 : 0);

  return GAME_PROFILES.map((game) => {
    // Non-linear power curve so mid-tier GPUs still feel realistic and flagships shine
    const normalizedCpu = Math.pow(cpuScore / 100, 1.18);
    const normalizedGpu = Math.pow(gpuScore / 100, 1.32);

    const combined =
      normalizedCpu * game.cpuWeight + normalizedGpu * game.gpuWeight;

    let resScale = 1;
    if (resolution === '1440p Gaming' || resolution === 'Produktivitas / Workstation') {
      resScale = game.scale1440p;
    } else if (resolution === '4K Gaming') {
      resScale = game.scale4k;
    }

    const rawFps = game.base1080pMax * combined * resScale * ramMultiplier;
    const fps = Math.max(18, Math.round(rawFps / 5) * 5);

    let tier: GameFpsEstimate['tier'] = 'Playable';
    if (fps >= 200) tier = 'Competitive';
    else if (fps >= 110) tier = 'High Refresh';
    else if (fps >= 60) tier = 'Smooth';

    return {
      id: game.id,
      title: game.title,
      genre: game.genre,
      preset: game.preset,
      fps,
      maxBarFps: game.maxBarFps,
      tier,
    };
  });
}

export interface BuildRatingSummary {
  overallScore: number;
  tierLabel: string;
  tierTone: 'emerald' | 'sky' | 'amber' | 'slate';
  completedSlots: number;
  totalSlots: number;
  completionPercent: number;
}

export function calculateBuildRating(selections: BuildSelections): BuildRatingSummary {
  const filledCount =
    [
      selections.CPU,
      selections.Motherboard,
      selections.RAM,
      selections.GPU,
      selections.PSU,
      selections.Case,
      selections.Cooler,
    ].filter(Boolean).length + (selections.Storage.length > 0 ? 1 : 0);

  const completionPercent = Math.round((filledCount / 8) * 100);

  const cpuScore = selections.CPU?.component.performance_score || 0;
  const gpuScore = selections.GPU?.component.performance_score || 0;
  const ramScore = selections.RAM?.component.performance_score || 0;
  const storageScore = selections.Storage[0]?.component.performance_score || 0;

  if (!cpuScore && !gpuScore) {
    return {
      overallScore: 0,
      tierLabel: 'Belum Ada Konfigurasi',
      tierTone: 'slate',
      completedSlots: filledCount,
      totalSlots: 8,
      completionPercent,
    };
  }

  let weighted = 0;
  let weightSum = 0;
  if (cpuScore > 0) {
    weighted += cpuScore * 0.38;
    weightSum += 0.38;
  }
  if (gpuScore > 0) {
    weighted += gpuScore * 0.44;
    weightSum += 0.44;
  }
  if (ramScore > 0) {
    weighted += ramScore * 0.1;
    weightSum += 0.1;
  }
  if (storageScore > 0) {
    weighted += storageScore * 0.08;
    weightSum += 0.08;
  }

  const overallScore = weightSum > 0 ? Math.round(weighted / weightSum) : 0;

  let tierLabel = 'Entry / Office Build';
  let tierTone: BuildRatingSummary['tierTone'] = 'slate';
  if (overallScore >= 88) {
    tierLabel = 'Enthusiast 4K / Workstation';
    tierTone = 'emerald';
  } else if (overallScore >= 75) {
    tierLabel = 'High-End QHD 1440p';
    tierTone = 'sky';
  } else if (overallScore >= 58) {
    tierLabel = 'Mid-Range 1080p / 1440p';
    tierTone = 'amber';
  }

  return {
    overallScore,
    tierLabel,
    tierTone,
    completedSlots: filledCount,
    totalSlots: 8,
    completionPercent,
  };
}

export interface BudgetSlice {
  category: ComponentCategory;
  label: string;
  amount: number;
  percent: number;
  colorClass: string;
}

const CATEGORY_COLORS: Record<ComponentCategory, { label: string; colorClass: string }> = {
  GPU: { label: 'GPU', colorClass: 'bg-sky-400' },
  CPU: { label: 'CPU', colorClass: 'bg-emerald-400' },
  Motherboard: { label: 'Mobo', colorClass: 'bg-cyan-400' },
  RAM: { label: 'RAM', colorClass: 'bg-amber-400' },
  Storage: { label: 'Storage', colorClass: 'bg-teal-400' },
  PSU: { label: 'PSU', colorClass: 'bg-orange-400' },
  Case: { label: 'Case', colorClass: 'bg-slate-400' },
  Cooler: { label: 'Cooler', colorClass: 'bg-blue-400' },
};

export function calculateBudgetBreakdown(selections: BuildSelections): BudgetSlice[] {
  const entries: Array<{ category: ComponentCategory; amount: number }> = [];

  if (selections.GPU) {
    entries.push({
      category: 'GPU',
      amount: selections.GPU.component.price * selections.GPU.quantity,
    });
  }
  if (selections.CPU) {
    entries.push({
      category: 'CPU',
      amount: selections.CPU.component.price * selections.CPU.quantity,
    });
  }
  if (selections.Motherboard) {
    entries.push({
      category: 'Motherboard',
      amount: selections.Motherboard.component.price * selections.Motherboard.quantity,
    });
  }
  if (selections.RAM) {
    entries.push({
      category: 'RAM',
      amount: selections.RAM.component.price * selections.RAM.quantity,
    });
  }
  if (selections.Storage.length > 0) {
    const sum = selections.Storage.reduce(
      (acc, s) => acc + s.component.price * s.quantity,
      0
    );
    entries.push({ category: 'Storage', amount: sum });
  }
  if (selections.PSU) {
    entries.push({
      category: 'PSU',
      amount: selections.PSU.component.price * selections.PSU.quantity,
    });
  }
  if (selections.Case) {
    entries.push({
      category: 'Case',
      amount: selections.Case.component.price * selections.Case.quantity,
    });
  }
  if (selections.Cooler) {
    entries.push({
      category: 'Cooler',
      amount: selections.Cooler.component.price * selections.Cooler.quantity,
    });
  }

  const total = entries.reduce((acc, e) => acc + e.amount, 0);
  if (total === 0) return [];

  return entries
    .sort((a, b) => b.amount - a.amount)
    .map((e) => ({
      category: e.category,
      label: CATEGORY_COLORS[e.category].label,
      amount: e.amount,
      percent: Math.max(1, Math.round((e.amount / total) * 100)),
      colorClass: CATEGORY_COLORS[e.category].colorClass,
    }));
}
