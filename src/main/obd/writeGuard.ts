export interface WriteGuardResult {
  allowed: boolean;
  normalized: string;
  reason?: string;
}

const SAFE_AT_COMMANDS = new Set([
  'ATZ',
  'ATI',
  'ATE0',
  'ATL0',
  'ATS0',
  'ATH0',
  'ATSP0',
  'ATDPN',
  'ATDP',
  'ATRV'
]);

const SAFE_OBD_READ_REGEX = /^(01[0-9A-F]{2}|02[0-9A-F]{2,4}|03|07|09[0-9A-F]{2}|0A)$/;

const OUT_OF_SCOPE_KEYWORDS = [
  'ODOMETRO',
  'ODOMETER',
  'KM',
  'IMOBILIZADOR',
  'IMMO',
  'AIRBAG',
  'SRS',
  'ABS',
  'FREIO',
  'EMISSAO',
  'DPF',
  'EGR',
  'CATALISADOR'
];

/**
 * Bloqueio padrão para console e leitura contínua (somente leitura por padrão).
 */
export function checkCommandSafety(rawCommand: string): WriteGuardResult {
  const normalized = rawCommand.trim().toUpperCase().replace(/\s+/g, '');

  if (!normalized) {
    return { allowed: false, normalized, reason: 'Comando vazio.' };
  }

  if (normalized.startsWith('04')) {
    return {
      allowed: false,
      normalized,
      reason: 'Modo 04 (apagar códigos) deve ser executado pelo fluxo guiado na tela de Diagnóstico.'
    };
  }

  if (normalized.startsWith('AT')) {
    if (SAFE_AT_COMMANDS.has(normalized)) {
      return { allowed: true, normalized };
    }
    return {
      allowed: false,
      normalized,
      reason: `Comando AT "${normalized}" fora da lista segura de leitura.`
    };
  }

  if (SAFE_OBD_READ_REGEX.test(normalized)) {
    return { allowed: true, normalized };
  }

  return {
    allowed: false,
    normalized,
    reason: `Comando "${normalized}" bloqueado: modo somente leitura ativo.`
  };
}

/**
 * Validação §8 para escrita controlada (Fase 6):
 * Bloqueia permanentemente qualquer item fora de escopo (odômetro, imobilizador, airbag, freios, emissões).
 */
export function validateAuthorizedWriteCommand(
  commandName: string,
  requestHex: string,
  validated: boolean
): WriteGuardResult {
  const normalized = requestHex.trim().toUpperCase().replace(/\s+/g, '');
  const upperName = commandName
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  if (!validated) {
    return {
      allowed: false,
      normalized,
      reason: 'Comando marcado como "a descobrir" (ainda não validado no modelo).'
    };
  }

  for (const kw of OUT_OF_SCOPE_KEYWORDS) {
    if (upperName.includes(kw)) {
      return {
        allowed: false,
        normalized,
        reason: `Fora de escopo (§8): "${kw}" é permanentemente bloqueado no MotorLab.`
      };
    }
  }

  if (!/^[0-9A-F]{2,16}$/.test(normalized)) {
    return {
      allowed: false,
      normalized,
      reason: 'Requisição hexadecimal inválida.'
    };
  }

  return { allowed: true, normalized };
}
