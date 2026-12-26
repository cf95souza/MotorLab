import { describe, expect, it } from 'vitest';
import {
  cleanElmResponse,
  detectElmError,
  extractObdPayloadBytes,
  parseDtcsFromLines,
  parseMode06Lines,
  parseMode09Ascii,
  parseMode09Cvn,
  parseMonitors0101,
  parseSupportedPids0100,
  parseSupportedPidsBitmap,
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

  it('decodifica bitmap 0120 e 0140', () => {
    expect(parseSupportedPidsBitmap([0x80, 0x00, 0x00, 0x00], 32)).toEqual(['0121']);
    expect(parseSupportedPidsBitmap([0x40, 0x00, 0x00, 0x00], 64)).toEqual(['0142']);
  });

  it('decodifica Modo 06 com aprovação e falha', () => {
    const passItems = parseMode06Lines(['46 A3 0B 24 00 01 00 00 00 0A']);
    expect(passItems).toHaveLength(1);
    expect(passItems[0].passed).toBe(true);
    expect(passItems[0].mid).toBe('A3');

    const failItems = parseMode06Lines(['46 A2 0B 24 00 0C 00 00 00 0A']);
    expect(failItems).toHaveLength(1);
    expect(failItems[0].passed).toBe(false);
  });

  it('decodifica Modo 09 CALID, CVN e ECU Name', () => {
    expect(parseMode09Ascii(['49 04 01 30 34 45'], '04')).toBe('04E');
    expect(parseMode09Cvn(['49 06 01 A4 7F 21 9C'])).toBe('A47F219C');
    expect(parseMode09Ascii(['49 0A 01 45 43 4D'], '0A')).toBe('ECM');
  });
});
