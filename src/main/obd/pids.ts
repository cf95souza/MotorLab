export interface PidDefinition {
  pid: string;
  name: string;
  unit: string;
  minBytes: number;
  decode: (bytes: number[]) => number;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export const STANDARD_PIDS: Record<string, PidDefinition> = {
  '010C': {
    pid: '010C',
    name: 'RPM',
    unit: 'rpm',
    minBytes: 2,
    decode: ([a, b]) => Math.round((256 * a + b) / 4)
  },
  '010D': {
    pid: '010D',
    name: 'Velocidade',
    unit: 'km/h',
    minBytes: 1,
    decode: ([a]) => a
  },
  '0105': {
    pid: '0105',
    name: 'Temperatura do motor',
    unit: '°C',
    minBytes: 1,
    decode: ([a]) => a - 40
  },
  '0104': {
    pid: '0104',
    name: 'Carga do motor',
    unit: '%',
    minBytes: 1,
    decode: ([a]) => round1((a * 100) / 255)
  },
  '0111': {
    pid: '0111',
    name: 'Borboleta',
    unit: '%',
    minBytes: 1,
    decode: ([a]) => round1((a * 100) / 255)
  },
  '012F': {
    pid: '012F',
    name: 'Nível de combustível',
    unit: '%',
    minBytes: 1,
    decode: ([a]) => round1((a * 100) / 255)
  },
  '0106': {
    pid: '0106',
    name: 'Mistura curta (B1)',
    unit: '%',
    minBytes: 1,
    decode: ([a]) => round1(a / 1.28 - 100)
  },
  '0107': {
    pid: '0107',
    name: 'Mistura longa (B1)',
    unit: '%',
    minBytes: 1,
    decode: ([a]) => round1(a / 1.28 - 100)
  },
  '0114': {
    pid: '0114',
    name: 'Sonda lambda B1S1',
    unit: 'V',
    minBytes: 1,
    decode: ([a]) => Math.round((a / 200) * 1000) / 1000
  },
  '0121': {
    pid: '0121',
    name: 'Distância com MIL acesa',
    unit: 'km',
    minBytes: 2,
    decode: ([a, b]) => 256 * a + b
  },
  '0131': {
    pid: '0131',
    name: 'Distância desde limpeza de DTCs',
    unit: 'km',
    minBytes: 2,
    decode: ([a, b]) => 256 * a + b
  }
};

export function decodePidValue(pid: string, bytes: number[]): number | null {
  const def = STANDARD_PIDS[pid.toUpperCase()];
  if (!def || bytes.length < def.minBytes) {
    return null;
  }
  return def.decode(bytes);
}
