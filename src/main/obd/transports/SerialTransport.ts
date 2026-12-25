import { SerialPort } from 'serialport';
import type { ObdTransport } from '../queue';

export interface SerialPortInfo {
  path: string;
  label: string;
  manufacturer?: string;
}

/**
 * Transporte Serial (ELM327 Bluetooth / USB via porta COM no Windows).
 * Comunicação fora da thread da UI, lendo sempre até o prompt `>` com timeout.
 */
export class SerialTransport implements ObdTransport {
  readonly id: string;
  readonly label: string;
  private port: SerialPort | null = null;
  private connected = false;

  constructor(
    private readonly comPath: string,
    private readonly baudRate = 38400,
    private readonly onUnexpectedDisconnect?: () => void
  ) {
    this.id = `serial:${comPath}`;
    this.label = `${comPath} (${baudRate})`;
  }

  static async listPorts(): Promise<SerialPortInfo[]> {
    const ports = await SerialPort.list();
    return ports.map((p) => {
      const friendly = (p as { friendlyName?: string }).friendlyName;
      return {
        path: p.path,
        label: friendly || p.manufacturer || 'Porta Serial',
        manufacturer: p.manufacturer
      };
    });
  }

  async connect(): Promise<void> {
    if (this.connected && this.port?.isOpen) return;

    const serial = new SerialPort({
      path: this.comPath,
      baudRate: this.baudRate,
      autoOpen: false
    });

    await new Promise<void>((resolve, reject) => {
      serial.open((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    serial.on('close', () => {
      if (this.connected) {
        this.connected = false;
        this.onUnexpectedDisconnect?.();
      }
    });

    serial.on('error', () => {
      // Erros são tratados na fila ou no evento close sem travar o processo
    });

    this.port = serial;
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    const current = this.port;
    this.port = null;

    if (!current || !current.isOpen) return;
    await new Promise<void>((resolve) => {
      current.close(() => resolve());
    });
  }

  isConnected(): boolean {
    return this.connected && Boolean(this.port?.isOpen);
  }

  async sendRaw(command: string, timeoutMs: number): Promise<string> {
    const serial = this.port;
    if (!serial || !this.isConnected()) {
      throw new Error(`Porta ${this.comPath} desconectada.`);
    }

    return new Promise<string>((resolve, reject) => {
      let buffer = '';
      let settled = false;

      const cleanup = () => {
        clearTimeout(timer);
        serial.off('data', onData);
        serial.off('error', onError);
        serial.off('close', onClose);
      };

      const onData = (chunk: Buffer) => {
        buffer += chunk.toString('ascii');
        if (buffer.includes('>')) {
          settled = true;
          cleanup();
          resolve(buffer);
        }
      };

      const onError = (err: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      };

      const onClose = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error(`Conexão serial perdida em ${this.comPath}.`));
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error(`Timeout após ${timeoutMs} ms no comando ${command}.`));
      }, timeoutMs);

      serial.on('data', onData);
      serial.on('error', onError);
      serial.on('close', onClose);

      serial.write(`${command}\r`, (err) => {
        if (err && !settled) {
          settled = true;
          cleanup();
          reject(err);
        }
      });
    });
  }
}
