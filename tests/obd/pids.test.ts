import { describe, expect, it } from 'vitest';
import { decodePidValue } from '../../src/main/obd/pids';

describe('OBD PID Formulas', () => {
  it('calcula RPM (010C) com (256A + B)/4', () => {
    // 0x24 = 36, 0x90 = 144 -> (256*36 + 144)/4 = 9360/4 = 2340 rpm
    expect(decodePidValue('010C', [0x24, 0x90])).toBe(2340);
  });

  it('calcula velocidade (010D) como A km/h', () => {
    expect(decodePidValue('010D', [0x3e])).toBe(62);
  });

  it('calcula temperatura do motor (0105) como A - 40 °C', () => {
    expect(decodePidValue('0105', [0x83])).toBe(91); // 131 - 40
    expect(decodePidValue('0105', [0x00])).toBe(-40);
  });

  it('calcula carga (0104), borboleta (0111) e combustível (012F) como A*100/255', () => {
    expect(decodePidValue('0104', [0xff])).toBe(100);
    expect(decodePidValue('0111', [0x00])).toBe(0);
    expect(decodePidValue('012F', [0x7f])).toBe(49.8);
  });

  it('calcula ajuste de mistura (0106 e 0107) como A/1.28 - 100', () => {
    expect(decodePidValue('0106', [128])).toBe(0);
    expect(decodePidValue('0107', [131])).toBe(2.3);
  });

  it('calcula tensão da sonda lambda (0114) como A/200 V', () => {
    expect(decodePidValue('0114', [90, 0xff])).toBe(0.45);
  });

  it('calcula distância com MIL (0121) e desde limpeza (0131) como 256A + B km', () => {
    expect(decodePidValue('0121', [0x00, 0x78])).toBe(120);
    expect(decodePidValue('0131', [0x04, 0xb0])).toBe(1200);
  });

  it('retorna null quando faltam bytes ou PID é desconhecido', () => {
    expect(decodePidValue('010C', [0x24])).toBeNull();
    expect(decodePidValue('01FF', [0x10])).toBeNull();
  });
});
