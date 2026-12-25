import { SerialPort } from 'serialport';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

/**
 * Fase 0 — Descoberta de adaptador ELM327
 * Lista portas COM, envia apenas ATI, ATZ e 0100 (somente leitura)
 * e salva as respostas reais em fixtures/.
 */

const ALLOWED_DISCOVERY_COMMANDS = ['ATI', 'ATZ', '0100'] as const;
type AllowedCommand = (typeof ALLOWED_DISCOVERY_COMMANDS)[number];

interface CommandCapture {
  command: AllowedCommand;
  sentAt: string;
  durationMs: number;
  raw: string;
  lines: string[];
  timedOut: boolean;
}

interface DiscoveryFixture {
  schemaVersion: 1;
  capturedAt: string;
  port: string;
  baudRate: number;
  portInfo: {
    manufacturer?: string;
    friendlyName?: string;
    pnpId?: string;
    vendorId?: string;
    productId?: string;
  };
  commands: CommandCapture[];
}

function parseArgs(argv: string[]): { listOnly: boolean; port?: string; baudRate: number } {
  let listOnly = false;
  let port: string | undefined;
  let baudRate = 38400;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--list' || arg === '-l') {
      listOnly = true;
    } else if ((arg === '--port' || arg === '-p') && argv[i + 1]) {
      port = argv[++i];
    } else if ((arg === '--baud' || arg === '-b') && argv[i + 1]) {
      const parsed = Number(argv[++i]);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error(`Baud rate inválido: ${argv[i]}`);
      }
      baudRate = parsed;
    }
  }

  return { listOnly, port, baudRate };
}

function cleanLines(raw: string): string[] {
  return raw
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/>/g, '').trim())
    .filter((line) => line.length > 0);
}

function openPort(port: SerialPort): Promise<void> {
  return new Promise((resolve, reject) => {
    port.open((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function closePort(port: SerialPort): Promise<void> {
  return new Promise((resolve) => {
    if (!port.isOpen) {
      resolve();
      return;
    }
    port.close(() => resolve());
  });
}

async function sendCommandUntilPrompt(
  port: SerialPort,
  command: AllowedCommand,
  timeoutMs: number
): Promise<CommandCapture> {
  if (!ALLOWED_DISCOVERY_COMMANDS.includes(command)) {
    throw new Error(`Comando bloqueado na Fase 0: ${command}`);
  }

  const sentAt = new Date().toISOString();
  const start = Date.now();

  return new Promise((resolve, reject) => {
    let buffer = '';
    let settled = false;

    const cleanup = () => {
      clearTimeout(timer);
      port.off('data', onData);
      port.off('error', onError);
    };

    const onData = (chunk: Buffer) => {
      buffer += chunk.toString('ascii');
      if (buffer.includes('>')) {
        settled = true;
        cleanup();
        resolve({
          command,
          sentAt,
          durationMs: Date.now() - start,
          raw: buffer,
          lines: cleanLines(buffer),
          timedOut: false
        });
      }
    };

    const onError = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        command,
        sentAt,
        durationMs: Date.now() - start,
        raw: buffer,
        lines: cleanLines(buffer),
        timedOut: true
      });
    }, timeoutMs);

    port.on('data', onData);
    port.on('error', onError);

    port.write(`${command}\r`, (err) => {
      if (err && !settled) {
        settled = true;
        cleanup();
        reject(err);
      }
    });
  });
}

async function main() {
  const { listOnly, port: requestedPort, baudRate } = parseArgs(process.argv.slice(2));

  console.log('=== MotorLab — Fase 0: Descoberta ELM327 ===\n');
  const ports = await SerialPort.list();

  if (ports.length === 0) {
    console.log('Nenhuma porta COM encontrada no Windows.');
    console.log('Verifique se o adaptador ELM327 está pareado via Bluetooth.');
    return;
  }

  console.log('Portas COM disponíveis:');
  ports.forEach((p, idx) => {
    const label = (p as { friendlyName?: string }).friendlyName || p.manufacturer || 'Dispositivo serial';
    console.log(`  [${idx + 1}] ${p.path} — ${label}`);
  });
  console.log('');

  if (listOnly) {
    return;
  }

  let selectedPath = requestedPort;
  if (!selectedPath) {
    const rl = readline.createInterface({ input, output });
    try {
      const answer = (await rl.question('Digite o número ou o nome da porta (ex.: 1 ou COM5): ')).trim();
      const index = Number(answer);
      if (Number.isInteger(index) && index >= 1 && index <= ports.length) {
        selectedPath = ports[index - 1].path;
      } else {
        selectedPath = answer.toUpperCase();
      }
    } finally {
      rl.close();
    }
  }

  const matchedPort = ports.find((p) => p.path.toUpperCase() === selectedPath?.toUpperCase());
  if (!selectedPath) {
    throw new Error('Nenhuma porta selecionada.');
  }

  console.log(`\nConectando em ${selectedPath} (${baudRate} bps)...`);
  const serial = new SerialPort({
    path: selectedPath,
    baudRate,
    autoOpen: false
  });

  const captures: CommandCapture[] = [];

  try {
    await openPort(serial);
    console.log('Porta aberta. Enviando sequência segura (ATI, ATZ, 0100)...\n');

    const timeouts: Record<AllowedCommand, number> = {
      ATI: 3000,
      ATZ: 5000,
      '0100': 10000
    };

    for (const cmd of ALLOWED_DISCOVERY_COMMANDS) {
      console.log(`> ${cmd}`);
      const result = await sendCommandUntilPrompt(serial, cmd, timeouts[cmd]);
      captures.push(result);

      if (result.timedOut) {
        console.log(`  [TIMEOUT após ${result.durationMs} ms] Resposta parcial: ${JSON.stringify(result.raw)}`);
      } else {
        console.log(`  (${result.durationMs} ms) ${result.lines.join(' | ') || '[sem linhas]'}`);
      }
    }
  } finally {
    await closePort(serial);
  }

  const fixturesDir = path.resolve(process.cwd(), 'fixtures');
  fs.mkdirSync(fixturesDir, { recursive: true });

  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const fixture: DiscoveryFixture = {
    schemaVersion: 1,
    capturedAt: now.toISOString(),
    port: selectedPath,
    baudRate,
    portInfo: {
      manufacturer: matchedPort?.manufacturer,
      friendlyName: (matchedPort as { friendlyName?: string } | undefined)?.friendlyName,
      pnpId: matchedPort?.pnpId,
      vendorId: matchedPort?.vendorId,
      productId: matchedPort?.productId
    },
    commands: captures
  };

  const datedFile = path.join(fixturesDir, `elm327-real-${stamp}.json`);
  const latestFile = path.join(fixturesDir, 'elm327-latest.json');
  const json = JSON.stringify(fixture, null, 2);

  fs.writeFileSync(datedFile, json, 'utf8');
  fs.writeFileSync(latestFile, json, 'utf8');

  console.log(`\nRespostas salvas em:`);
  console.log(`  - ${datedFile}`);
  console.log(`  - ${latestFile}`);

  const anyTimedOut = captures.some((c) => c.timedOut);
  if (anyTimedOut) {
    console.log('\nAtenção: houve timeout em pelo menos um comando. Se não respondeu a nada, tente --baud 115200 ou outra porta COM.');
  }
}

main().catch((err) => {
  console.error('\nErro na descoberta ELM327:', err instanceof Error ? err.message : err);
  process.exit(1);
});
