import type { SensorSystemCategory } from '@shared/types';

export interface PidDefinition {
  pid: string;
  name: string;
  system: SensorSystemCategory;
  unit: string;
  minBytes: number;
  normalMin?: number;
  normalMax?: number;
  decode: (bytes: number[]) => number;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export const STANDARD_PIDS: Record<string, PidDefinition> = {
  '010C': {
    pid: '010C',
    name: 'RPM',
    system: 'motor',
    unit: 'rpm',
    minBytes: 2,
    normalMin: 600,
    normalMax: 6500,
    decode: ([a, b]) => Math.round((256 * a + b) / 4)
  },
  '010D': {
    pid: '010D',
    name: 'Velocidade',
    system: 'motor',
    unit: 'km/h',
    minBytes: 1,
    normalMin: 0,
    normalMax: 240,
    decode: ([a]) => a
  },
  '0105': {
    pid: '0105',
    name: 'Temperatura do motor',
    system: 'motor',
    unit: '°C',
    minBytes: 1,
    normalMin: 70,
    normalMax: 105,
    decode: ([a]) => a - 40
  },
  '0104': {
    pid: '0104',
    name: 'Carga do motor',
    system: 'motor',
    unit: '%',
    minBytes: 1,
    normalMin: 0,
    normalMax: 95,
    decode: ([a]) => round1((a * 100) / 255)
  },
  '010E': {
    pid: '010E',
    name: 'Avanço de ignição',
    system: 'motor',
    unit: '°',
    minBytes: 1,
    normalMin: -10,
    normalMax: 45,
    decode: ([a]) => round1(a / 2 - 64)
  },
  '011F': {
    pid: '011F',
    name: 'Tempo de motor ligado',
    system: 'motor',
    unit: 's',
    minBytes: 2,
    decode: ([a, b]) => 256 * a + b
  },
  '015C': {
    pid: '015C',
    name: 'Temperatura do óleo',
    system: 'motor',
    unit: '°C',
    minBytes: 1,
    normalMin: 70,
    normalMax: 120,
    decode: ([a]) => a - 40
  },
  '0111': {
    pid: '0111',
    name: 'Borboleta (TPS)',
    system: 'admissao',
    unit: '%',
    minBytes: 1,
    normalMin: 0,
    normalMax: 100,
    decode: ([a]) => round1((a * 100) / 255)
  },
  '0149': {
    pid: '0149',
    name: 'Pedal acelerador D',
    system: 'admissao',
    unit: '%',
    minBytes: 1,
    decode: ([a]) => round1((a * 100) / 255)
  },
  '010B': {
    pid: '010B',
    name: 'Pressão do coletor (MAP)',
    system: 'admissao',
    unit: 'kPa',
    minBytes: 1,
    normalMin: 20,
    normalMax: 110,
    decode: ([a]) => a
  },
  '0110': {
    pid: '0110',
    name: 'Fluxo de ar (MAF)',
    system: 'admissao',
    unit: 'g/s',
    minBytes: 2,
    normalMin: 1.5,
    normalMax: 250,
    decode: ([a, b]) => Math.round(((256 * a + b) / 100) * 100) / 100
  },
  '010F': {
    pid: '010F',
    name: 'Temp. ar admissão (IAT)',
    system: 'admissao',
    unit: '°C',
    minBytes: 1,
    normalMin: 5,
    normalMax: 65,
    decode: ([a]) => a - 40
  },
  '0133': {
    pid: '0133',
    name: 'Pressão barométrica',
    system: 'admissao',
    unit: 'kPa',
    minBytes: 1,
    normalMin: 85,
    normalMax: 105,
    decode: ([a]) => a
  },
  '0146': {
    pid: '0146',
    name: 'Temperatura ambiente',
    system: 'admissao',
    unit: '°C',
    minBytes: 1,
    decode: ([a]) => a - 40
  },
  '012F': {
    pid: '012F',
    name: 'Nível de combustível',
    system: 'combustivel',
    unit: '%',
    minBytes: 1,
    normalMin: 10,
    normalMax: 100,
    decode: ([a]) => round1((a * 100) / 255)
  },
  '010A': {
    pid: '010A',
    name: 'Pressão de combustível',
    system: 'combustivel',
    unit: 'kPa',
    minBytes: 1,
    normalMin: 250,
    normalMax: 500,
    decode: ([a]) => a * 3
  },
  '0123': {
    pid: '0123',
    name: 'Pressão rail (injeção direta)',
    system: 'combustivel',
    unit: 'kPa',
    minBytes: 2,
    normalMin: 2000,
    normalMax: 20000,
    decode: ([a, b]) => 10 * (256 * a + b)
  },
  '0106': {
    pid: '0106',
    name: 'Mistura curta (STFT B1)',
    system: 'combustivel',
    unit: '%',
    minBytes: 1,
    normalMin: -10,
    normalMax: 10,
    decode: ([a]) => round1(a / 1.28 - 100)
  },
  '0107': {
    pid: '0107',
    name: 'Mistura longa (LTFT B1)',
    system: 'combustivel',
    unit: '%',
    minBytes: 1,
    normalMin: -10,
    normalMax: 10,
    decode: ([a]) => round1(a / 1.28 - 100)
  },
  '0114': {
    pid: '0114',
    name: 'Sonda lambda B1S1',
    system: 'emissoes',
    unit: 'V',
    minBytes: 1,
    normalMin: 0.05,
    normalMax: 0.95,
    decode: ([a]) => Math.round((a / 200) * 1000) / 1000
  },
  '0115': {
    pid: '0115',
    name: 'Sonda lambda B1S2 (pós-cat)',
    system: 'emissoes',
    unit: 'V',
    minBytes: 1,
    normalMin: 0.1,
    normalMax: 0.85,
    decode: ([a]) => Math.round((a / 200) * 1000) / 1000
  },
  '012C': {
    pid: '012C',
    name: 'EGR comandado',
    system: 'emissoes',
    unit: '%',
    minBytes: 1,
    decode: ([a]) => round1((a * 100) / 255)
  },
  '012E': {
    pid: '012E',
    name: 'Purga do cânister (EVAP)',
    system: 'emissoes',
    unit: '%',
    minBytes: 1,
    decode: ([a]) => round1((a * 100) / 255)
  },
  '013C': {
    pid: '013C',
    name: 'Temp. catalisador B1S1',
    system: 'emissoes',
    unit: '°C',
    minBytes: 2,
    normalMin: 250,
    normalMax: 850,
    decode: ([a, b]) => round1((256 * a + b) / 10 - 40)
  },
  '0121': {
    pid: '0121',
    name: 'Distância com MIL acesa',
    system: 'emissoes',
    unit: 'km',
    minBytes: 2,
    decode: ([a, b]) => 256 * a + b
  },
  '0131': {
    pid: '0131',
    name: 'Distância desde limpeza de DTCs',
    system: 'emissoes',
    unit: 'km',
    minBytes: 2,
    decode: ([a, b]) => 256 * a + b
  },
  '0142': {
    pid: '0142',
    name: 'Tensão módulo de controle',
    system: 'eletrica',
    unit: 'V',
    minBytes: 2,
    normalMin: 12.2,
    normalMax: 14.8,
    decode: ([a, b]) => Math.round(((256 * a + b) / 1000) * 100) / 100
  }
};

export function decodePidValue(pid: string, bytes: number[]): number | null {
  const def = STANDARD_PIDS[pid.toUpperCase()];
  if (!def || bytes.length < def.minBytes) {
    return null;
  }
  return def.decode(bytes);
}
