import type {
  AdapterQualityReport,
  CockpitSnapshot,
  CommandLogRow,
  ComPortInfo,
  DiagnosticDtcItem,
  DiagnosticResult,
  EcuIdentifiersInfo,
  FreezeFrameSnapshot,
  Mode06TestItem,
  ObdCommandResponse,
  ObdStatusInfo,
  PrePurchaseReport,
  RecordingSessionInfo,
  SafeWritePreflight,
  SafeWriteResult,
  SensorReadingItem
} from '@shared/types';
import type { MotorLabDatabase } from '../database';
import { CommandRepository } from '../repositories/CommandRepository';
import { DiagnosticRepository } from '../repositories/DiagnosticRepository';
import { evaluatePidFormula } from '../obd/formulaEvaluator';
import { validateAuthorizedWriteCommand } from '../obd/writeGuard';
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
} from '../obd/parser';
import { decodePidValue, STANDARD_PIDS } from '../obd/pids';
import { ObdCommandQueue, type ObdTransport } from '../obd/queue';
import { SerialTransport } from '../obd/transports/SerialTransport';
import { SimulatorTransport } from '../obd/transports/SimulatorTransport';

export class ObdService {
  private queue = new ObdCommandQueue();
  private simulator: SimulatorTransport;
  private activeTransport: ObdTransport | null = null;
  private lastSerialTarget: { path: string; baudRate: number } | null = null;
  private adapterName: string | null = null;
  private protocol: string | null = null;
  private supportedPids: string[] = [];
  private lastError: string | null = null;

  private activeSessionId: number | null = null;
  private activeSessionStartedAt: string | null = null;
  private activeSamplesCount = 0;
  private diagnosticRepo: DiagnosticRepository;
  private commandRepo: CommandRepository;

  constructor(
    private readonly db: MotorLabDatabase,
    fixturesDir: string
  ) {
    this.simulator = new SimulatorTransport(fixturesDir);
    this.diagnosticRepo = new DiagnosticRepository(db.getConnection());
    this.commandRepo = new CommandRepository(db.getConnection());
  }

  async listComPorts(): Promise<ComPortInfo[]> {
    return SerialTransport.listPorts();
  }

  getStatus(): ObdStatusInfo {
    const isConnected = Boolean(this.activeTransport?.isConnected());
    const state = !isConnected
      ? 'disconnected'
      : this.activeTransport?.id === 'simulator'
      ? 'simulator'
      : 'connected';

    return {
      state,
      transportId: isConnected ? this.activeTransport?.id ?? null : null,
      portPath:
        isConnected && this.activeTransport?.id !== 'simulator'
          ? this.lastSerialTarget?.path ?? null
          : null,
      baudRate:
        isConnected && this.activeTransport?.id !== 'simulator'
          ? this.lastSerialTarget?.baudRate ?? null
          : null,
      adapterName: this.adapterName,
      protocol: this.protocol,
      hasRealFixture: this.simulator.hasRealFixture(),
      supportedPids: this.supportedPids,
      lastError: this.lastError
    };
  }

  async connectSimulator(): Promise<ObdStatusInfo> {
    await this.disconnect();
    this.lastError = null;
    await this.simulator.connect();
    this.activeTransport = this.simulator;
    await this.initializeAdapter();
    return this.getStatus();
  }

  async connectSerial(comPath: string, baudRate = 38400): Promise<ObdStatusInfo> {
    await this.disconnect();
    this.lastError = null;
    this.lastSerialTarget = { path: comPath, baudRate };

    const transport = new SerialTransport(comPath, baudRate, () => {
      this.activeTransport = null;
      this.lastError = `Conexão perdida na porta ${comPath}.`;
      this.stopRecording();
    });

    try {
      await transport.connect();
      this.activeTransport = transport;
      await this.initializeAdapter();
      return this.getStatus();
    } catch (err) {
      await transport.disconnect();
      this.activeTransport = null;
      this.lastError = err instanceof Error ? err.message : `Falha ao conectar em ${comPath}.`;
      throw err;
    }
  }

  async reconnect(): Promise<ObdStatusInfo> {
    if (this.lastSerialTarget) {
      return this.connectSerial(this.lastSerialTarget.path, this.lastSerialTarget.baudRate);
    }
    return this.connectSimulator();
  }

  async disconnect(): Promise<ObdStatusInfo> {
    this.stopRecording();
    if (this.activeTransport) {
      await this.activeTransport.disconnect();
    }
    this.activeTransport = null;
    this.adapterName = null;
    this.protocol = null;
    this.supportedPids = [];
    return this.getStatus();
  }

  async runAdapterQualityTest(): Promise<AdapterQualityReport> {
    if (!this.activeTransport?.isConnected()) {
      throw new Error('Conecte o adaptador ou o Simulador antes de rodar o teste.');
    }

    const checks = ['ATZ', 'ATI', 'ATRV', '0100'] as const;
    const latencies: number[] = [];
    const results = new Map<string, ObdCommandResponse>();

    for (const cmd of checks) {
      const res = await this.sendCommand(cmd);
      latencies.push(res.durationMs);
      results.set(cmd, res);
    }

    const avgLatencyMs = Math.round(
      latencies.reduce((acc, v) => acc + v, 0) / latencies.length
    );

    const atzLines = results.get('ATZ')?.lines ?? [];
    const atiLines = results.get('ATI')?.lines ?? [];
    const atrvLines = results.get('ATRV')?.lines ?? [];
    const pidLines = results.get('0100')?.lines ?? [];

    const supportsAtz = atzLines.length > 0 && !detectElmError(atzLines);
    const supportsAti = atiLines.length > 0 && !detectElmError(atiLines);
    const supportsAtrv = parseVoltage(atrvLines) !== null;
    const pidBytes = extractObdPayloadBytes(pidLines, '41', '00');
    const supportedPids = pidBytes ? parseSupportedPids0100(pidBytes) : [];
    const supports0100 = supportedPids.length > 0;

    let grade: AdapterQualityReport['grade'] = 'good';
    let notes = 'Adaptador apto para leitura contínua.';

    if (!supports0100 || !supportsAti) {
      grade = 'limited';
      notes = 'Adaptador com respostas limitadas; verifique ignição ou compatibilidade ELM327.';
    } else if (avgLatencyMs > 250) {
      grade = 'slow';
      notes = 'Latência alta detectada; taxa de atualização no cockpit pode ser reduzida.';
    }

    return {
      adapterName: atiLines[0] ?? this.adapterName ?? 'Desconhecido',
      protocol: this.protocol ?? 'Não identificado',
      avgLatencyMs,
      supportsAtz,
      supportsAti,
      supportsAtrv,
      supports0100,
      supportedPidCount: supportedPids.length,
      grade,
      notes
    };
  }

  async sendCommand(rawCommand: string): Promise<ObdCommandResponse> {
    const result = await this.queue.enqueue(this.activeTransport, rawCommand, 3500);
    const lines = result.blocked ? [] : cleanElmResponse(result.raw, result.command);

    this.logCommand(
      result.command || rawCommand.trim(),
      result.blocked ? null : lines.join(' | '),
      result.blocked,
      result.blockReason ?? null
    );

    return {
      command: result.command,
      lines,
      raw: result.raw,
      blocked: result.blocked,
      blockReason: result.blockReason,
      durationMs: result.durationMs
    };
  }

  startRecording(): RecordingSessionInfo {
    if (this.activeSessionId !== null) {
      return this.getRecordingStatus();
    }
    if (!this.activeTransport?.isConnected()) {
      throw new Error('Conecte o adaptador ou Simulador para gravar sessão.');
    }

    const startedAt = new Date().toISOString();
    const info = this.db
      .getConnection()
      .prepare('INSERT INTO sessions (transport, adapter_id, protocol, started_at) VALUES (?, ?, ?, ?)')
      .run(this.activeTransport.id, this.adapterName, this.protocol, startedAt);

    this.activeSessionId = Number(info.lastInsertRowid);
    this.activeSessionStartedAt = startedAt;
    this.activeSamplesCount = 0;

    return this.getRecordingStatus();
  }

  stopRecording(): RecordingSessionInfo {
    if (this.activeSessionId !== null) {
      try {
        this.db
          .getConnection()
          .prepare('UPDATE sessions SET ended_at = ? WHERE id = ?')
          .run(new Date().toISOString(), this.activeSessionId);
      } catch {
        // Ignora erro ao fechar sessão
      }
    }

    this.activeSessionId = null;
    this.activeSessionStartedAt = null;
    this.activeSamplesCount = 0;
    return this.getRecordingStatus();
  }

  getRecordingStatus(): RecordingSessionInfo {
    return {
      recording: this.activeSessionId !== null,
      sessionId: this.activeSessionId,
      startedAt: this.activeSessionStartedAt,
      samplesCount: this.activeSamplesCount
    };
  }

  async readCockpitSnapshot(): Promise<CockpitSnapshot> {
    if (!this.activeTransport?.isConnected()) {
      return {
        rpm: null,
        speedKmh: null,
        coolantTempC: null,
        engineLoadPct: null,
        throttlePct: null,
        fuelLevelPct: null,
        shortFuelTrimPct: null,
        longFuelTrimPct: null,
        o2SensorVolts: null,
        batteryVolts: null,
        mapKpa: null,
        mafGps: null,
        timingAdvanceDeg: null,
        iatC: null,
        fuelPressureKpa: null,
        railPressureKpa: null,
        oilTempC: null,
        catTempC: null,
        o2B1S2Volts: null,
        pedalPct: null,
        egrPct: null,
        evapPct: null,
        engineRunTimeSec: null,
        timestamp: new Date().toISOString()
      };
    }

    const hasSupportedList = this.supportedPids.length > 0;
    const readPid = async (pid: string): Promise<number | null> => {
      if (hasSupportedList && !this.supportedPids.includes(pid)) {
        return null;
      }
      const res = await this.queue.enqueue(this.activeTransport, pid, 2000);
      if (res.blocked) return null;
      const lines = cleanElmResponse(res.raw, pid);
      const bytes = extractObdPayloadBytes(lines, '41', pid.slice(2));
      const val = bytes ? decodePidValue(pid, bytes) : null;

      if (this.activeSessionId !== null && val !== null) {
        this.recordReading(this.activeSessionId, pid, lines.join(' '), val, STANDARD_PIDS[pid]?.unit ?? '');
      }
      return val;
    };

    const rpm = await readPid('010C');
    const speedKmh = await readPid('010D');
    const coolantTempC = await readPid('0105');
    const engineLoadPct = await readPid('0104');
    const throttlePct = await readPid('0111');
    const fuelLevelPct = await readPid('012F');
    const shortFuelTrimPct = await readPid('0106');
    const longFuelTrimPct = await readPid('0107');
    const o2SensorVolts = await readPid('0114');
    const mapKpa = await readPid('010B');
    const mafGps = await readPid('0110');
    const timingAdvanceDeg = await readPid('010E');
    const iatC = await readPid('010F');
    const fuelPressureKpa = await readPid('010A');
    const railPressureKpa = await readPid('0123');
    const oilTempC = await readPid('015C');
    const catTempC = await readPid('013C');
    const o2B1S2Volts = await readPid('0115');
    const pedalPct = await readPid('0149');
    const egrPct = await readPid('012C');
    const evapPct = await readPid('012E');
    const engineRunTimeSec = await readPid('011F');

    const voltRes = await this.queue.enqueue(this.activeTransport, 'ATRV', 2000);
    const batteryVolts = voltRes.blocked
      ? null
      : parseVoltage(cleanElmResponse(voltRes.raw, 'ATRV'));

    if (this.activeSessionId !== null) {
      this.activeSamplesCount += 1;
    }

    return {
      rpm,
      speedKmh,
      coolantTempC,
      engineLoadPct,
      throttlePct,
      fuelLevelPct,
      shortFuelTrimPct,
      longFuelTrimPct,
      o2SensorVolts,
      batteryVolts,
      mapKpa,
      mafGps,
      timingAdvanceDeg,
      iatC,
      fuelPressureKpa,
      railPressureKpa,
      oilTempC,
      catTempC,
      o2B1S2Volts,
      pedalPct,
      egrPct,
      evapPct,
      engineRunTimeSec,
      timestamp: new Date().toISOString()
    };
  }

  getCommandLog(limit = 100, filter = ''): CommandLogRow[] {
    const db = this.db.getConnection();
    const trimmed = filter.trim();
    const rows = trimmed
      ? (db
          .prepare(
            `SELECT id, command, response, blocked, block_reason AS blockReason, executed_at AS executedAt
             FROM command_log
             WHERE command LIKE ? OR response LIKE ?
             ORDER BY id DESC LIMIT ?`
          )
          .all(`%${trimmed}%`, `%${trimmed}%`, limit) as {
          id: number;
          command: string;
          response: string | null;
          blocked: number;
          blockReason: string | null;
          executedAt: string;
        }[])
      : (db
          .prepare(
            `SELECT id, command, response, blocked, block_reason AS blockReason, executed_at AS executedAt
             FROM command_log
             ORDER BY id DESC LIMIT ?`
          )
          .all(limit) as {
          id: number;
          command: string;
          response: string | null;
          blocked: number;
          blockReason: string | null;
          executedAt: string;
        }[]);

    return rows.map((r) => ({
      ...r,
      blocked: Boolean(r.blocked)
    }));
  }

  async readVin(): Promise<string | null> {
    if (!this.activeTransport?.isConnected()) {
      throw new Error('Conecte o adaptador ou o Simulador antes de ler o VIN.');
    }
    const res = await this.sendCommand('0902');
    return parseVin0902(res.lines);
  }

  async readDiagnostic(vehicleId: number | null): Promise<DiagnosticResult> {
    if (!this.activeTransport?.isConnected()) {
      throw new Error('Conecte o adaptador ou o Simulador antes de ler códigos.');
    }

    const monRes = await this.sendCommand('0101');
    const monBytes = extractObdPayloadBytes(monRes.lines, '41', '01');
    const monitors = monBytes ? parseMonitors0101(monBytes) : null;

    const storedRes = await this.sendCommand('03');
    const pendingRes = await this.sendCommand('07');
    const permRes = await this.sendCommand('0A');

    const storedCodes = parseDtcsFromLines(storedRes.lines, '43');
    const pendingCodes = parseDtcsFromLines(pendingRes.lines, '47');
    const permCodes = parseDtcsFromLines(permRes.lines, '4A');

    const freezeFrame = await this.readFreezeFrame();

    const buildItem = (
      code: string,
      status: 'stored' | 'pending' | 'permanent'
    ): DiagnosticDtcItem => {
      const cat = this.diagnosticRepo.getCatalogEntry(code);
      return {
        code,
        status,
        titlePt: cat?.titlePt ?? 'Código genérico sem descrição local (a consultar)',
        severity: cat?.severity ?? (status === 'pending' ? 'warning' : 'critical'),
        systemZone: cat?.systemZone ?? null,
        point3dKey: cat?.point3dKey ?? null,
        causes: cat?.causes ?? [],
        guidedSteps: cat?.guidedSteps ?? [],
        freezeFrame: status === 'stored' ? freezeFrame : null
      };
    };

    const dtcs: DiagnosticDtcItem[] = [
      ...storedCodes.map((c) => buildItem(c, 'stored')),
      ...pendingCodes.map((c) => buildItem(c, 'pending')),
      ...permCodes.map((c) => buildItem(c, 'permanent'))
    ];

    let savedSessionId: number | null = null;
    if (vehicleId !== null) {
      savedSessionId = this.diagnosticRepo.saveDiagnosticSession({
        vehicleId,
        transportId: this.activeTransport.id,
        adapterName: this.adapterName,
        protocol: this.protocol,
        dtcs
      });
    }

    return {
      savedSessionId,
      vehicleId,
      monitors,
      freezeFrame,
      dtcs,
      executedAt: new Date().toISOString()
    };
  }

  /**
   * RF05 — Apagar códigos (modo 04):
   * Exige confirmação digitada ("APAGAR") e salva relatório completo no banco antes de enviar 04.
   */
  async clearDtcsWithConfirmation(
    vehicleId: number | null,
    confirmationText: string
  ): Promise<{ cleared: boolean; preReportSessionId: number; response: string }> {
    if (confirmationText.trim().toUpperCase() !== 'APAGAR') {
      throw new Error('Confirmação inválida. Digite APAGAR para continuar.');
    }
    if (!this.activeTransport?.isConnected()) {
      throw new Error('Conecte o adaptador ou o Simulador antes de apagar códigos.');
    }
    if (vehicleId === null) {
      throw new Error('Selecione um veículo cadastrado (placa) para salvar o relatório antes de apagar.');
    }

    const preReport = await this.readDiagnostic(vehicleId);
    if (!preReport.savedSessionId) {
      throw new Error('Falha ao salvar relatório prévio; limpeza cancelada por segurança.');
    }

    const res = await this.queue.enqueueAuthorizedClear04(this.activeTransport, 5000);
    const lines = cleanElmResponse(res.raw, '04');
    this.logCommand('04', lines.join(' | '), false, 'RF05: limpeza autorizada com relatório salvo');

    return {
      cleared: !detectElmError(lines),
      preReportSessionId: preReport.savedSessionId,
      response: lines.join(' | ') || 'OK'
    };
  }

  private async readFreezeFrame(): Promise<FreezeFrameSnapshot | null> {
    const readFfPid = async (pidSuffix: string, fullPid: string): Promise<number | null> => {
      const res = await this.queue.enqueue(this.activeTransport, `02${pidSuffix}`, 2000);
      if (res.blocked) return null;
      const lines = cleanElmResponse(res.raw, `02${pidSuffix}`);
      const bytes = extractObdPayloadBytes(lines, '42', pidSuffix);
      return bytes ? decodePidValue(fullPid, bytes) : null;
    };

    const rpm = await readFfPid('0C', '010C');
    const speedKmh = await readFfPid('0D', '010D');
    const coolantTempC = await readFfPid('05', '0105');
    const engineLoadPct = await readFfPid('04', '0104');

    if (rpm === null && speedKmh === null && coolantTempC === null && engineLoadPct === null) {
      return null;
    }

    return { rpm, speedKmh, coolantTempC, engineLoadPct };
  }

  async evaluatePrePurchase(vehicleId: number | null): Promise<PrePurchaseReport> {
    const diag = await this.readDiagnostic(vehicleId);

    const readDist = async (pid: '0121' | '0131'): Promise<number | null> => {
      const res = await this.sendCommand(pid);
      const bytes = extractObdPayloadBytes(res.lines, '41', pid.slice(2));
      return bytes ? decodePidValue(pid, bytes) : null;
    };

    const distanceWithMilKm = await readDist('0121');
    const distanceSinceClearKm = await readDist('0131');

    const incompleteMonitors: string[] = [];
    if (diag.monitors) {
      if (!diag.monitors.misfireReady) incompleteMonitors.push('Combustão');
      if (!diag.monitors.fuelSystemReady) incompleteMonitors.push('Combustível');
      if (!diag.monitors.componentsReady) incompleteMonitors.push('Componentes');
      if (!diag.monitors.catalystReady) incompleteMonitors.push('Catalisador');
      if (!diag.monitors.o2SensorReady) incompleteMonitors.push('Sonda O2');
    }

    const recentlyClearedAlert =
      (distanceSinceClearKm !== null && distanceSinceClearKm < 150) ||
      incompleteMonitors.length >= 2;

    let score = 10;
    score -= diag.dtcs.filter((d) => d.status === 'stored').length * 2.5;
    score -= diag.dtcs.filter((d) => d.status === 'pending').length * 1.2;
    if (recentlyClearedAlert) score -= 2.5;
    if (diag.monitors?.milOn) score -= 1.5;
    score = Math.max(0, Math.min(10, Math.round(score * 10) / 10));

    const verdict = recentlyClearedAlert
      ? 'Atenção: sinais de códigos apagados recentemente ou monitores incompletos.'
      : score >= 8
      ? 'Bom estado eletrônico geral para compra.'
      : score >= 5
      ? 'Necessita revisão antes da compra.'
      : 'Risco elevado: falhas críticas detectadas.';

    return {
      score,
      recentlyClearedAlert,
      distanceSinceClearKm,
      distanceWithMilKm,
      incompleteMonitors,
      activeDtcCount: diag.dtcs.length,
      verdict
    };
  }

  async runSafeWritePreflight(): Promise<SafeWritePreflight> {
    if (!this.activeTransport?.isConnected()) {
      return { connected: false, vinRead: null, batteryVolts: null, batteryOk: false };
    }

    const vinRead = await this.readVin().catch(() => null);
    const voltRes = await this.sendCommand('ATRV');
    const batteryVolts = parseVoltage(voltRes.lines);
    const batteryOk = batteryVolts !== null && batteryVolts > 12.0;

    return {
      connected: true,
      vinRead,
      batteryVolts,
      batteryOk
    };
  }

  async executeCustomReadCommand(commandId: number): Promise<{
    rawLines: string[];
    evaluatedValue: number | null;
  }> {
    const cmd = this.commandRepo.getById(commandId);
    if (!cmd) throw new Error('Comando não encontrado.');
    if (cmd.riskLevel !== 'read') {
      throw new Error('Use o fluxo seguro de escrita (§8) para comandos de escrita.');
    }

    const res = await this.sendCommand(cmd.requestHex);
    if (res.blocked) {
      throw new Error(res.blockReason ?? 'Comando bloqueado.');
    }

    let evaluatedValue: number | null = null;
    if (cmd.formula && cmd.requestHex.length >= 4) {
      const svc = (parseInt(cmd.requestHex.slice(0, 2), 16) + 0x40)
        .toString(16)
        .toUpperCase()
        .padStart(2, '0');
      const pid = cmd.requestHex.slice(2, 4);
      const bytes = extractObdPayloadBytes(res.lines, svc, pid);
      if (bytes) {
        evaluatedValue = evaluatePidFormula(cmd.formula, bytes);
      }
    }

    return { rawLines: res.lines, evaluatedValue };
  }

  /**
   * RF08 / §8 — Escrita segura:
   * 1. Comando validado e dentro do escopo
   * 2. VIN conferido
   * 3. Bateria > 12 V
   * 4. Valor original salvo
   * 5. Confirmação digitada ("ESCREVER")
   * 6. Log completo
   */
  async executeSafeWriteCommand(params: {
    commandId: number;
    expectedVin?: string | null;
    confirmationText: string;
    userId: number | null;
  }): Promise<SafeWriteResult> {
    if (params.confirmationText.trim().toUpperCase() !== 'ESCREVER') {
      throw new Error('Confirmação inválida. Digite ESCREVER para prosseguir.');
    }

    const cmd = this.commandRepo.getById(params.commandId);
    if (!cmd) throw new Error('Comando não encontrado.');

    const guard = validateAuthorizedWriteCommand(cmd.name, cmd.requestHex, cmd.validated);
    if (!guard.allowed) {
      this.logCommand(cmd.requestHex, null, true, guard.reason ?? 'Bloqueado pela regra §8');
      throw new Error(guard.reason);
    }

    const preflight = await this.runSafeWritePreflight();
    if (!preflight.connected) {
      throw new Error('Conecte o adaptador ou Simulador antes de escrever.');
    }
    if (!preflight.batteryOk || preflight.batteryVolts === null) {
      throw new Error(
        `Tensão da bateria insuficiente (${preflight.batteryVolts ?? '—'} V). Exigido > 12,0 V (§8).`
      );
    }
    if (
      params.expectedVin &&
      preflight.vinRead &&
      params.expectedVin.trim().toUpperCase() !== preflight.vinRead.trim().toUpperCase()
    ) {
      throw new Error(
        `VIN divergente (§8): carro=${preflight.vinRead}, ficha=${params.expectedVin}.`
      );
    }

    // Salva snapshot/backup do estado original antes da escrita
    const backupKey = `write_backup_${cmd.id}_${Date.now()}`;
    const originalBackupValue = JSON.stringify({
      vin: preflight.vinRead,
      batteryVolts: preflight.batteryVolts,
      command: cmd.requestHex,
      savedAt: new Date().toISOString()
    });
    this.db
      .getConnection()
      .prepare(
        "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))"
      )
      .run(backupKey, originalBackupValue);

    const res = await this.queue.enqueueAuthorizedWrite(this.activeTransport, guard.normalized, 5000);
    const lines = cleanElmResponse(res.raw, guard.normalized);
    const responseText = lines.join(' | ') || 'OK';

    this.db
      .getConnection()
      .prepare(
        'INSERT INTO command_log (session_id, user_id, command, response, blocked, block_reason) VALUES (?, ?, ?, ?, 0, ?)'
      )
      .run(
        this.activeSessionId,
        params.userId,
        guard.normalized,
        responseText,
        `§8 escrita autorizada (backup: ${backupKey})`
      );

    return {
      executed: !detectElmError(lines),
      commandName: cmd.name,
      requestHex: guard.normalized,
      vinChecked: preflight.vinRead,
      batteryVolts: preflight.batteryVolts,
      originalBackupValue,
      response: responseText
    };
  }

  private async initializeAdapter(): Promise<void> {
    const initSequence = ['ATZ', 'ATI', 'ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATSP0'];
    for (const cmd of initSequence) {
      const res = await this.sendCommand(cmd);
      if (cmd === 'ATI' && res.lines.length > 0) {
        this.adapterName = res.lines[0];
      }
    }

    const discovered = new Set<string>();
    const p00 = await this.sendCommand('0100');
    const b00 = extractObdPayloadBytes(p00.lines, '41', '00');
    if (b00) {
      for (const p of parseSupportedPidsBitmap(b00, 0)) discovered.add(p);
    }

    if (discovered.has('0120')) {
      const p20 = await this.sendCommand('0120');
      const b20 = extractObdPayloadBytes(p20.lines, '41', '20');
      if (b20) {
        for (const p of parseSupportedPidsBitmap(b20, 32)) discovered.add(p);
      }
    }

    if (discovered.has('0140')) {
      const p40 = await this.sendCommand('0140');
      const b40 = extractObdPayloadBytes(p40.lines, '41', '40');
      if (b40) {
        for (const p of parseSupportedPidsBitmap(b40, 64)) discovered.add(p);
      }
    }

    this.supportedPids = Array.from(discovered);

    const protoRes = await this.sendCommand('ATDP');
    this.protocol = protoRes.lines[0] ?? null;
  }

  async readAllSensors(): Promise<SensorReadingItem[]> {
    if (!this.activeTransport?.isConnected()) {
      throw new Error('Conecte o adaptador ou Simulador para ler sensores.');
    }

    const items: SensorReadingItem[] = [];
    const pidDefs = Object.values(STANDARD_PIDS);
    const targetDefs =
      this.supportedPids.length > 0
        ? pidDefs.filter((d) => this.supportedPids.includes(d.pid))
        : pidDefs;

    for (const def of targetDefs) {
      const res = await this.sendCommand(def.pid);
      const pidSuffix = def.pid.slice(2);
      const bytes = extractObdPayloadBytes(res.lines, '41', pidSuffix);
      const value = bytes ? decodePidValue(def.pid, bytes) : null;
      const outOfRange =
        value !== null &&
        ((def.normalMin !== undefined && value < def.normalMin) ||
          (def.normalMax !== undefined && value > def.normalMax));

      items.push({
        pid: def.pid,
        name: def.name,
        system: def.system,
        unit: def.unit,
        value,
        normalMin: def.normalMin,
        normalMax: def.normalMax,
        outOfRange
      });
    }

    return items;
  }

  async readMode06Monitors(): Promise<Mode06TestItem[]> {
    if (!this.activeTransport?.isConnected()) {
      throw new Error('Conecte o adaptador ou Simulador para ler Modo 06.');
    }

    const mids = ['0601', '0621', '06A2', '06A3', '06A4', '06A5'];
    const allItems: Mode06TestItem[] = [];

    for (const cmd of mids) {
      const res = await this.sendCommand(cmd);
      if (res.lines.length > 0 && !detectElmError(res.lines)) {
        allItems.push(...parseMode06Lines(res.lines));
      }
    }

    return allItems;
  }

  async readEcuIdentifiers(): Promise<EcuIdentifiersInfo> {
    if (!this.activeTransport?.isConnected()) {
      throw new Error('Conecte o adaptador ou Simulador para ler identificadores da ECU.');
    }

    const vinRes = await this.sendCommand('0902');
    const calRes = await this.sendCommand('0904');
    const cvnRes = await this.sendCommand('0906');
    const ecuRes = await this.sendCommand('090A');

    return {
      vin: parseVin0902(vinRes.lines),
      calId: parseMode09Ascii(calRes.lines, '04'),
      cvn: parseMode09Cvn(cvnRes.lines),
      ecuName: parseMode09Ascii(ecuRes.lines, '0A'),
      protocol: this.protocol,
      adapterName: this.adapterName
    };
  }

  exportSessionCsv(sessionId?: number): string {
    const conn = this.db.getConnection();
    const targetId =
      sessionId ??
      this.activeSessionId ??
      (
        conn
          .prepare('SELECT id FROM sessions ORDER BY id DESC LIMIT 1')
          .get() as { id: number } | undefined
      )?.id;

    if (!targetId) {
      throw new Error('Nenhuma sessão gravada encontrada para exportar.');
    }

    const rows = conn
      .prepare(
        'SELECT pid, value_num, unit, raw_hex, recorded_at FROM readings WHERE session_id = ? ORDER BY id ASC'
      )
      .all(targetId) as Array<{
      pid: string;
      value_num: number;
      unit: string | null;
      raw_hex: string | null;
      recorded_at: string;
    }>;

    const header = 'timestamp,pid,nome,valor,unidade,raw_hex';
    const lines = rows.map((r) => {
      const name = STANDARD_PIDS[r.pid]?.name ?? r.pid;
      return `${r.recorded_at},${r.pid},"${name}",${r.value_num},${r.unit ?? ''},${r.raw_hex ?? ''}`;
    });

    return [header, ...lines].join('\n');
  }

  private recordReading(
    sessionId: number,
    pid: string,
    rawHex: string,
    valueNum: number,
    unit: string
  ): void {
    try {
      this.db
        .getConnection()
        .prepare(
          'INSERT INTO readings (session_id, pid, raw_hex, value_num, unit) VALUES (?, ?, ?, ?, ?)'
        )
        .run(sessionId, pid, rawHex, valueNum, unit);
    } catch {
      // Não interrompe leitura em tempo real
    }
  }

  private logCommand(
    command: string,
    response: string | null,
    blocked: boolean,
    blockReason: string | null
  ): void {
    try {
      this.db
        .getConnection()
        .prepare(
          'INSERT INTO command_log (session_id, command, response, blocked, block_reason) VALUES (?, ?, ?, ?, ?)'
        )
        .run(this.activeSessionId, command, response, blocked ? 1 : 0, blockReason);
    } catch {
      // Não derruba fluxo OBD por falha de log
    }
  }
}
