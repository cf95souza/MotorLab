const ELM_ERRORS = [
  'NO DATA',
  'UNABLE TO CONNECT',
  'ERROR',
  '?',
  'STOPPED',
  'CAN ERROR',
  'BUS ERROR',
  'FB ERROR',
  'DATA ERROR'
];

export function cleanElmResponse(raw: string, sentCommand?: string): string[] {
  const normalizedCmd = sentCommand?.trim().toUpperCase().replace(/\s+/g, '');

  return raw
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/>/g, '').trim())
    .filter((line) => {
      if (!line) return false;
      if (line.toUpperCase() === 'SEARCHING...') return false;
      if (normalizedCmd && line.toUpperCase().replace(/\s+/g, '') === normalizedCmd) {
        return false;
      }
      return true;
    });
}

export function detectElmError(lines: string[]): string | null {
  for (const line of lines) {
    const upper = line.toUpperCase();
    for (const err of ELM_ERRORS) {
      if (upper === err || upper.includes(err)) {
        return line;
      }
    }
  }
  return null;
}

/**
 * Extrai bytes hexadecimais de resposta OBD.
 * Ex.: "41 0C 1A F8" ou "410C1AF8" para serviço "41" e PID "0C" -> [0x1A, 0xF8].
 */
export function extractObdPayloadBytes(
  lines: string[],
  expectedServiceHex: string,
  expectedPidHex?: string
): number[] | null {
  const svc = expectedServiceHex.toUpperCase();
  const pid = expectedPidHex?.toUpperCase();

  for (const line of lines) {
    const hexOnly = line.replace(/\s+/g, '').toUpperCase();
    if (!/^[0-9A-F]+$/.test(hexOnly) || hexOnly.length < 2 || hexOnly.length % 2 !== 0) {
      continue;
    }

    const prefix = pid ? `${svc}${pid}` : svc;
    const idx = hexOnly.indexOf(prefix);
    if (idx === -1) continue;

    const payloadHex = hexOnly.slice(idx + prefix.length);
    const bytes: number[] = [];
    for (let i = 0; i < payloadHex.length; i += 2) {
      bytes.push(parseInt(payloadHex.slice(i, i + 2), 16));
    }
    return bytes;
  }

  return null;
}

export function parseVoltage(lines: string[]): number | null {
  for (const line of lines) {
    const match = line.match(/(\d+(?:[.,]\d+)?)\s*V?/i);
    if (match) {
      const value = Number(match[1].replace(',', '.'));
      if (Number.isFinite(value)) {
        return Math.round(value * 10) / 10;
      }
    }
  }
  return null;
}

/**
 * Decodifica os 4 bytes do bitmap de PIDs suportados (0100 -> 0101..0120).
 */
export function parseSupportedPids0100(bytes: number[]): string[] {
  if (bytes.length < 4) return [];
  const supported: string[] = [];

  for (let byteIndex = 0; byteIndex < 4; byteIndex++) {
    const byteVal = bytes[byteIndex];
    for (let bit = 7; bit >= 0; bit--) {
      if ((byteVal & (1 << bit)) !== 0) {
        const pidNumber = byteIndex * 8 + (8 - bit);
        supported.push(`01${pidNumber.toString(16).toUpperCase().padStart(2, '0')}`);
      }
    }
  }

  return supported;
}

/**
 * Decodifica VIN (modo 09 PID 02) a partir dos bytes ASCII após "490201".
 */
export function parseVin0902(lines: string[]): string | null {
  const joinedHex = lines
    .map((l) => l.replace(/^[0-9A-F]:/i, '').replace(/\s+/g, '').toUpperCase())
    .filter((l) => /^[0-9A-F]+$/.test(l))
    .join('');

  const markerIdx = joinedHex.indexOf('4902');
  if (markerIdx === -1) return null;

  // Pula "4902" + byte de contagem (ex: "01")
  const dataHex = joinedHex.slice(markerIdx + 6);
  let vin = '';
  for (let i = 0; i + 1 < dataHex.length; i += 2) {
    const code = parseInt(dataHex.slice(i, i + 2), 16);
    if (code >= 0x30 && code <= 0x5a) {
      vin += String.fromCharCode(code);
    }
  }

  return vin.length >= 17 ? vin.slice(0, 17) : vin.length > 0 ? vin : null;
}

const DTC_PREFIX_MAP: Record<number, string> = {
  0: 'P',
  1: 'C',
  2: 'B',
  3: 'U'
};

/**
 * Decodifica lista de códigos de falha (modos 03->43, 07->47, 0A->4A).
 * Ignora pares 0000 (preenchimento).
 */
export function parseDtcsFromLines(lines: string[], expectedServiceHex: '43' | '47' | '4A'): string[] {
  const codes = new Set<string>();

  for (const line of lines) {
    const clean = line.replace(/^[0-9A-F]:/i, '').replace(/\s+/g, '').toUpperCase();
    if (!/^[0-9A-F]+$/.test(clean) || clean.length < 4) continue;

    const svcIdx = clean.indexOf(expectedServiceHex);
    const payload = svcIdx !== -1 ? clean.slice(svcIdx + 2) : clean;

    // Alguns adaptadores CAN incluem byte de contagem antes dos pares; se comprimento ímpar em bytes, pula o 1º byte
    const startOffset = (payload.length / 2) % 2 !== 0 ? 2 : 0;

    for (let i = startOffset; i + 3 < payload.length; i += 4) {
      const b1 = parseInt(payload.slice(i, i + 2), 16);
      const b2 = parseInt(payload.slice(i + 2, i + 4), 16);
      if (b1 === 0 && b2 === 0) continue;

      const prefix = DTC_PREFIX_MAP[(b1 >> 6) & 0x03] ?? 'P';
      const d2 = ((b1 >> 4) & 0x03).toString(16).toUpperCase();
      const d3 = (b1 & 0x0f).toString(16).toUpperCase();
      const d4 = ((b2 >> 4) & 0x0f).toString(16).toUpperCase();
      const d5 = (b2 & 0x0f).toString(16).toUpperCase();
      codes.add(`${prefix}${d2}${d3}${d4}${d5}`);
    }
  }

  return Array.from(codes);
}

export interface ObdMonitorSummary {
  milOn: boolean;
  dtcCount: number;
  misfireReady: boolean;
  fuelSystemReady: boolean;
  componentsReady: boolean;
  catalystReady: boolean;
  o2SensorReady: boolean;
}

/**
 * Decodifica PID 0101 (Status MIL, contagem de DTCs e monitores).
 */
export function parseMonitors0101(bytes: number[]): ObdMonitorSummary | null {
  if (bytes.length < 4) return null;
  const [a, b, c, d] = bytes;
  const milOn = (a & 0x80) !== 0;
  const dtcCount = a & 0x7f;

  // Bit 0..2 de B: disponibilidade; Bit 4..6 de B: incompleto (0 = pronto, 1 = incompleto)
  const misfireReady = (b & 0x01) !== 0 ? (b & 0x10) === 0 : true;
  const fuelSystemReady = (b & 0x02) !== 0 ? (b & 0x20) === 0 : true;
  const componentsReady = (b & 0x04) !== 0 ? (b & 0x40) === 0 : true;

  // C = disponibilidade, D = incompleto (bit 0 = catalisador, bit 5 = sonda O2)
  const catalystReady = (c & 0x01) !== 0 ? (d & 0x01) === 0 : true;
  const o2SensorReady = (c & 0x20) !== 0 ? (d & 0x20) === 0 : true;

  return {
    milOn,
    dtcCount,
    misfireReady,
    fuelSystemReady,
    componentsReady,
    catalystReady,
    o2SensorReady
  };
}

