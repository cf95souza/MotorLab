import { checkCommandSafety } from './writeGuard';

export interface ObdTransport {
  readonly id: string;
  readonly label: string;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  sendRaw(command: string, timeoutMs: number): Promise<string>;
}

export interface QueuedCommandResult {
  command: string;
  raw: string;
  blocked: boolean;
  blockReason?: string;
  durationMs: number;
}

/**
 * Garante execução de 1 comando por vez até o prompt `>` (ou timeout),
 * passando sempre pelo bloqueio de escrita antes de tocar o transporte.
 */
export class ObdCommandQueue {
  private tail: Promise<void> = Promise.resolve();

  enqueue(
    transport: ObdTransport | null,
    command: string,
    timeoutMs = 3000
  ): Promise<QueuedCommandResult> {
    const safety = checkCommandSafety(command);
    if (!safety.allowed) {
      return Promise.resolve({
        command: safety.normalized,
        raw: '',
        blocked: true,
        blockReason: safety.reason,
        durationMs: 0
      });
    }

    const run = async (): Promise<QueuedCommandResult> => {
      if (!transport || !transport.isConnected()) {
        throw new Error('Nenhum transporte OBD conectado.');
      }

      const start = Date.now();
      const raw = await transport.sendRaw(safety.normalized, timeoutMs);
      return {
        command: safety.normalized,
        raw,
        blocked: false,
        durationMs: Date.now() - start
      };
    };

    const next = this.tail.then(run, run);
    this.tail = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  /**
   * Uso exclusivo de ObdService.clearDtcsWithConfirmation() após salvar o relatório prévio
   * e validar confirmação digitada pelo usuário (RF05).
   */
  enqueueAuthorizedClear04(transport: ObdTransport | null, timeoutMs = 4000): Promise<QueuedCommandResult> {
    const run = async (): Promise<QueuedCommandResult> => {
      if (!transport || !transport.isConnected()) {
        throw new Error('Nenhum transporte OBD conectado.');
      }

      const start = Date.now();
      const raw = await transport.sendRaw('04', timeoutMs);
      return {
        command: '04',
        raw,
        blocked: false,
        durationMs: Date.now() - start
      };
    };

    const next = this.tail.then(run, run);
    this.tail = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  /**
   * Uso exclusivo de ObdService.executeSafeWriteCommand() após passar por todas as travas §8.
   */
  enqueueAuthorizedWrite(
    transport: ObdTransport | null,
    commandHex: string,
    timeoutMs = 5000
  ): Promise<QueuedCommandResult> {
    const run = async (): Promise<QueuedCommandResult> => {
      if (!transport || !transport.isConnected()) {
        throw new Error('Nenhum transporte OBD conectado.');
      }

      const start = Date.now();
      const raw = await transport.sendRaw(commandHex, timeoutMs);
      return {
        command: commandHex,
        raw,
        blocked: false,
        durationMs: Date.now() - start
      };
    };

    const next = this.tail.then(run, run);
    this.tail = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}
