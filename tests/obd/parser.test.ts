import { describe, expect, it } from 'vitest';
import {
  cleanElmResponse,
  detectElmError,
  extractObdPayloadBytes,
  parseDtcsFromLines,
  parseMonitors0101,
  parseSupportedPids0100,
  parseVin0902,
  parseVoltage
} from '../../src/main/obd/parser';

describe('OBD Parser', () => {
  it('limpa eco do comando, prompt > e SEARCHING...', () => {
    const raw = '010C\rSEARCHING...\r41 0C 24 90\r\r>';
    expect(cleanElmResponse(raw, '010C')).toEqual(['41 0C 24 90']);
  });

  it('detecta mensagens de erro do ELM327', () => {
    expect(detectElmError(['NO DATA'])).toBe('NO DATA');
    expect(detectElmError(['UNABLE TO CONNECT'])).toBe('UNABLE TO CONNECT');
    expect(detectElmError(['41 0C 1A F8'])).toBeNull();
  });

  it('extrai bytes hexadecimais com ou sem espaços', () => {
    expect(extractObdPayloadBytes(['41 0C 24 90'], '41', '0C')).toEqual([0x24, 0x90]);
    expect(extractObdPayloadBytes(['410C2490'], '41', '0C')).toEqual([0x24, 0x90]);
    expect(extractObdPayloadBytes(['NO DATA'], '41', '0C')).toBeNull();
  });

  it('faz parse da tensão ATRV', () => {
    expect(parseVoltage(['12.6V'])).toBe(12.6);
    expect(parseVoltage(['14,1 V'])).toBe(14.1);
    expect(parseVoltage(['?'])).toBeNull();
  });

  it('decodifica bitmap de PIDs suportados em 0100', () => {
    // 0xBE = 10111110 -> PIDs 01, 03, 04, 05, 06, 07
    const supported = parseSupportedPids0100([0xbe, 0x00, 0x00, 0x00]);
    expect(supported).toEqual(['0101', '0103', '0104', '0105', '0106', '0107']);
  });

  it('decodifica VIN em resposta 0902 multi-frame', () => {
    const lines = [
      '0: 49 02 01 39 42 57',
      '1: 41 42 34 35 55 30 4A',
      '2: 34 31 32 33 34 35 36'
    ];
    expect(parseVin0902(lines)).toBe('9BWAB45U0J4123456');
  });

  it('decodifica códigos DTC em respostas 43, 47 e 4A', () => {
    expect(parseDtcsFromLines(['43 03 01 04 20 00 00'], '43')).toEqual(['P0301', 'P0420']);
    expect(parseDtcsFromLines(['47 01 01 71'], '47')).toEqual(['P0171']);
    expect(parseDtcsFromLines(['NO DATA'], '4A')).toEqual([]);
  });

  it('decodifica status de MIL e monitores em 0101', () => {
    // A=0x82 (MIL ON, 2 DTCs), B=0x07 (todos disponíveis e prontos), C=0x21, D=0x01 (catalisador incompleto)
    const summary = parseMonitors0101([0x82, 0x07, 0x21, 0x01]);
    expect(summary).toEqual({
      milOn: true,
      dtcCount: 2,
      misfireReady: true,
      fuelSystemReady: true,
      componentsReady: true,
      catalystReady: false,
      o2SensorReady: true
    });
  });
});
