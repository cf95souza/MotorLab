import * as fs from 'node:fs';
import * as path from 'node:path';
import type { ObdTransport } from '../queue';

interface FixtureCommand {
  command: string;
  raw: string;
}

interface DiscoveryFixture {
  commands?: FixtureCommand[];
}

/**
 * Transporte Simulador (sem carro):
 * - Carrega respostas reais de `fixtures/elm327-latest.json` quando disponível.
 * - Gera frames OBD-II válidos em memória para telemetria do Cockpit no modo Simulador.
 */
export class SimulatorTransport implements ObdTransport {
  readonly id = 'simulator';
  readonly label = 'Simulador';
  private connected = false;
  private fixtureMap = new Map<string, string>();
  private tick = 0;
  private simulatedFaultsCleared = false;

  constructor(private readonly fixturesDir: string) {
    this.loadLatestFixture();
  }

  hasRealFixture(): boolean {
    return this.fixtureMap.size > 0;
  }

  async connect(): Promise<void> {
    this.loadLatestFixture();
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }

  async sendRaw(command: string, _timeoutMs: number): Promise<string> {
    if (!this.connected) {
      throw new Error('Simulador desconectado.');
    }

    await new Promise((r) => setTimeout(r, 15));
    const cmd = command.trim().toUpperCase();

    const fromFixture = this.fixtureMap.get(cmd);
    if (fromFixture) {
      return fromFixture;
    }

    this.tick += 1;
    const wave = Math.sin(this.tick / 4);

    switch (cmd) {
      case 'ATZ':
        return 'ELM327 v1.5 (Simulador)\r\r>';
      case 'ATI':
        return 'ELM327 v1.5 (Simulador)\r\r>';
      case 'ATE0':
      case 'ATL0':
      case 'ATS0':
      case 'ATH0':
      case 'ATSP0':
        return 'OK\r\r>';
      case 'ATDPN':
        return 'A6\r\r>';
      case 'ATDP':
        return 'AUTO, ISO 15765-4 (CAN 11/500)\r\r>';
      case 'ATRV':
        return `${(14.1 + wave * 0.1).toFixed(1)}V\r\r>`;
      case '0100':
        return '41 00 BE 3E B8 11\r\r>';
      case '0101':
        return this.simulatedFaultsCleared ? '41 01 00 07 21 21\r\r>' : '41 01 82 07 21 01\r\r>';
      case '020C':
        return this.simulatedFaultsCleared ? 'NO DATA\r\r>' : '42 0C 28 A0\r\r>';
      case '020D':
        return this.simulatedFaultsCleared ? 'NO DATA\r\r>' : '42 0D 46\r\r>';
      case '0205':
        return this.simulatedFaultsCleared ? 'NO DATA\r\r>' : '42 05 84\r\r>';
      case '0204':
        return this.simulatedFaultsCleared ? 'NO DATA\r\r>' : '42 04 6A\r\r>';
      case '0902':
        return '0: 49 02 01 39 42 57\r1: 41 42 34 35 55 30 4A\r2: 34 31 32 33 34 35 36\r\r>';
      case '010C': {
        const rpm = Math.round(2300 + wave * 450);
        const raw = rpm * 4;
        const a = ((raw >> 8) & 0xff).toString(16).toUpperCase().padStart(2, '0');
        const b = (raw & 0xff).toString(16).toUpperCase().padStart(2, '0');
        return `41 0C ${a} ${b}\r\r>`;
      }
      case '010D': {
        const kmh = Math.round(62 + wave * 12);
        return `41 0D ${kmh.toString(16).toUpperCase().padStart(2, '0')}\r\r>`;
      }
      case '0105': {
        const temp = Math.round(91 + wave * 2);
        return `41 05 ${(temp + 40).toString(16).toUpperCase().padStart(2, '0')}\r\r>`;
      }
      case '0104': {
        const a = Math.round(((34 + wave * 6) * 255) / 100);
        return `41 04 ${a.toString(16).toUpperCase().padStart(2, '0')}\r\r>`;
      }
      case '0111': {
        const a = Math.round(((18 + wave * 4) * 255) / 100);
        return `41 11 ${a.toString(16).toUpperCase().padStart(2, '0')}\r\r>`;
      }
      case '012F': {
        const a = Math.round((47 * 255) / 100);
        return `41 2F ${a.toString(16).toUpperCase().padStart(2, '0')}\r\r>`;
      }
      case '0106': {
        const a = Math.round((100 + 2.3 + wave * 1.2) * 1.28);
        return `41 06 ${a.toString(16).toUpperCase().padStart(2, '0')}\r\r>`;
      }
      case '0107': {
        const a = Math.round((100 + 1.5) * 1.28);
        return `41 07 ${a.toString(16).toUpperCase().padStart(2, '0')}\r\r>`;
      }
      case '0114': {
        const volts = 0.45 + wave * 0.35;
        const a = Math.min(255, Math.max(0, Math.round(volts * 200)));
        return `41 14 ${a.toString(16).toUpperCase().padStart(2, '0')} FF\r\r>`;
      }
      case '0121':
        return this.simulatedFaultsCleared ? '41 21 00 00\r\r>' : '41 21 00 78\r\r>';
      case '0131':
        return this.simulatedFaultsCleared ? '41 31 00 1E\r\r>' : '41 31 04 B0\r\r>';
      case '03':
        return this.simulatedFaultsCleared ? 'NO DATA\r\r>' : '43 03 01 04 20\r\r>';
      case '07':
        return this.simulatedFaultsCleared ? 'NO DATA\r\r>' : '47 01 71\r\r>';
      case '0A':
        return 'NO DATA\r\r>';
      case '04':
        this.simulatedFaultsCleared = true;
        return '44\r\r>';
      default:
        return 'NO DATA\r\r>';
    }
  }

  private loadLatestFixture(): void {
    this.fixtureMap.clear();
    const latestPath = path.join(this.fixturesDir, 'elm327-latest.json');
    if (!fs.existsSync(latestPath)) return;

    try {
      const content = JSON.parse(fs.readFileSync(latestPath, 'utf8')) as DiscoveryFixture;
      for (const item of content.commands ?? []) {
        if (item.command && item.raw) {
          this.fixtureMap.set(item.command.toUpperCase(), item.raw);
        }
      }
    } catch {
      // Ignora fixture inválida para não travar inicialização
    }
  }
}
