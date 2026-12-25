import { describe, expect, it } from 'vitest';
import {
  checkCommandSafety,
  validateAuthorizedWriteCommand
} from '../../src/main/obd/writeGuard';
import { evaluatePidFormula } from '../../src/main/obd/formulaEvaluator';

describe('OBD Write Guard (Somente Leitura e §8)', () => {
  it('permite comandos AT seguros e modos OBD de leitura', () => {
    expect(checkCommandSafety('ATZ').allowed).toBe(true);
    expect(checkCommandSafety('ati').allowed).toBe(true);
    expect(checkCommandSafety('ATRV').allowed).toBe(true);
    expect(checkCommandSafety('01 0C').allowed).toBe(true);
    expect(checkCommandSafety('03').allowed).toBe(true);
    expect(checkCommandSafety('0902').allowed).toBe(true);
  });

  it('bloqueia modo 04 no console livre', () => {
    const res = checkCommandSafety('04');
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain('Modo 04');
  });

  it('bloqueia comandos de escrita ou proprietários no console padrão', () => {
    expect(checkCommandSafety('2E F1 90').allowed).toBe(false);
    expect(checkCommandSafety('31 01 FF 00').allowed).toBe(false);
    expect(checkCommandSafety('ATSH 7E0').allowed).toBe(false);
    expect(checkCommandSafety('11 01').allowed).toBe(false);
  });

  it('bloqueia comandos não validados ou fora de escopo (§8) mesmo na escrita autorizada', () => {
    expect(validateAuthorizedWriteCommand('Reset de revisão', '31010000', false).allowed).toBe(false);
    expect(validateAuthorizedWriteCommand('Ajuste de odômetro', '2EF190', true).allowed).toBe(false);
    expect(validateAuthorizedWriteCommand('Desativar airbag', '2EF191', true).allowed).toBe(false);
    expect(validateAuthorizedWriteCommand('Reset de revisão', '31010000', true).allowed).toBe(true);
  });

  it('avalia fórmulas personalizadas de PIDs com segurança (RF07)', () => {
    expect(evaluatePidFormula('(256*A+B)/4', [0x24, 0x90])).toBe(2340);
    expect(evaluatePidFormula('A-40', [131])).toBe(91);
    expect(evaluatePidFormula('process.exit(1)', [10])).toBeNull();
  });
});
