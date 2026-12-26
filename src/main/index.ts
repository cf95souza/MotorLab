import { app, BrowserWindow, ipcMain } from 'electron';
import * as fs from 'node:fs';
import { join, resolve } from 'node:path';
import type { AppInfo, Car3dAssetInfo, PdfReportPayload, UserRole, WorkOrderStatus } from '@shared/types';
import { MotorLabDatabase } from './database';
import { CommandRepository } from './repositories/CommandRepository';
import { DiagnosticRepository } from './repositories/DiagnosticRepository';
import { VehicleRepository } from './repositories/VehicleRepository';
import { WorkshopRepository } from './repositories/WorkshopRepository';
import { AuthService } from './services/AuthService';
import { ObdService } from './services/ObdService';
import { generatePdfReport } from './services/ReportService';

let dbInstance: MotorLabDatabase | null = null;
let obdService: ObdService | null = null;
let vehicleRepo: VehicleRepository | null = null;
let diagnosticRepo: DiagnosticRepository | null = null;
let workshopRepo: WorkshopRepository | null = null;
let authService: AuthService | null = null;
let commandRepo: CommandRepository | null = null;

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1280,
    minHeight: 800,
    backgroundColor: '#0A0B0D',
    title: 'MotorLab',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow.show();
  });

  if (process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

app.whenReady().then(async () => {
  const appDataDir = app.getPath('appData');
  dbInstance = new MotorLabDatabase(appDataDir);
  await dbInstance.ensureDailyBackup();

  const fixturesDir = app.isPackaged
    ? join(process.resourcesPath, 'fixtures')
    : resolve(process.cwd(), 'fixtures');

  obdService = new ObdService(dbInstance, fixturesDir);
  vehicleRepo = new VehicleRepository(dbInstance.getConnection());
  diagnosticRepo = new DiagnosticRepository(dbInstance.getConnection());
  workshopRepo = new WorkshopRepository(dbInstance.getConnection());
  authService = new AuthService(dbInstance.getConnection());
  commandRepo = new CommandRepository(dbInstance.getConnection());

  ipcMain.handle('app:getInfo', (): AppInfo => ({
    name: 'MotorLab',
    version: app.getVersion(),
    platform: process.platform,
    readOnlyMode: true
  }));

  ipcMain.handle('db:getStatus', () => dbInstance!.getStatus());
  ipcMain.handle('db:backupNow', () => dbInstance!.createManualBackup());
  ipcMain.handle('db:getSetting', (_event, key: string) => {
    const row = dbInstance!
      .getConnection()
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get(key) as { value: string } | undefined;
    return row?.value ?? null;
  });
  ipcMain.handle('db:setSetting', (_event, key: string, value: string) => {
    dbInstance!
      .getConnection()
      .prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      )
      .run(key, value);
  });

  ipcMain.handle('obd:listPorts', () => obdService!.listComPorts());
  ipcMain.handle('obd:getStatus', () => obdService!.getStatus());
  ipcMain.handle('obd:connectSimulator', () => obdService!.connectSimulator());
  ipcMain.handle('obd:connectSerial', (_event, comPath: string, baudRate?: number) =>
    obdService!.connectSerial(comPath, baudRate)
  );
  ipcMain.handle('obd:reconnect', () => obdService!.reconnect());
  ipcMain.handle('obd:disconnect', () => obdService!.disconnect());
  ipcMain.handle('obd:qualityTest', () => obdService!.runAdapterQualityTest());
  ipcMain.handle('obd:readCockpit', () => obdService!.readCockpitSnapshot());
  ipcMain.handle('obd:sendCommand', (_event, cmd: string) => obdService!.sendCommand(cmd));
  ipcMain.handle('obd:startRecording', () => obdService!.startRecording());
  ipcMain.handle('obd:stopRecording', () => obdService!.stopRecording());
  ipcMain.handle('obd:getRecordingStatus', () => obdService!.getRecordingStatus());
  ipcMain.handle('obd:getCommandLog', (_event, limit?: number, filter?: string) =>
    obdService!.getCommandLog(limit, filter)
  );
  ipcMain.handle('obd:readVin', () => obdService!.readVin());
  ipcMain.handle('obd:readAllSensors', () => obdService!.readAllSensors());
  ipcMain.handle('obd:readMode06', () => obdService!.readMode06Monitors());
  ipcMain.handle('obd:readEcuIdentifiers', () => obdService!.readEcuIdentifiers());
  ipcMain.handle('obd:exportSessionCsv', (_event, sessionId?: number) =>
    obdService!.exportSessionCsv(sessionId)
  );
  ipcMain.handle('obd:readDiagnostic', (_event, vehicleId: number | null) =>
    obdService!.readDiagnostic(vehicleId)
  );
  ipcMain.handle('obd:clearDtcs', (_event, vehicleId: number | null, confirmationText: string) =>
    obdService!.clearDtcsWithConfirmation(vehicleId, confirmationText)
  );

  ipcMain.handle('vehicles:listBrands', () => vehicleRepo!.listBrands());
  ipcMain.handle('vehicles:listModels', (_event, brandId: number) =>
    vehicleRepo!.listModelsByBrand(brandId)
  );
  ipcMain.handle('vehicles:importFipeBrands', () => vehicleRepo!.importFipeBrands());
  ipcMain.handle('vehicles:importFipeModels', (_event, brandId: number) =>
    vehicleRepo!.importFipeModelsForBrand(brandId)
  );
  ipcMain.handle('vehicles:listCustomers', () => vehicleRepo!.listCustomers());
  ipcMain.handle(
    'vehicles:upsertCustomer',
    (_event, input: { id?: number; name: string; phone?: string; email?: string; document?: string }) =>
      vehicleRepo!.upsertCustomer(input)
  );
  ipcMain.handle('vehicles:list', () => vehicleRepo!.listVehicles());
  ipcMain.handle('vehicles:upsert', (_event, input) => vehicleRepo!.upsertVehicle(input));
  ipcMain.handle('vehicles:addPhoto', (_event, vehicleId: number, filePath: string, caption?: string) =>
    vehicleRepo!.addPhoto(vehicleId, filePath, caption)
  );
  ipcMain.handle('vehicles:listPhotos', (_event, vehicleId: number) =>
    vehicleRepo!.listPhotos(vehicleId)
  );
  ipcMain.handle('diagnostics:listByVehicle', (_event, vehicleId: number) =>
    diagnosticRepo!.listByVehicle(vehicleId)
  );

  ipcMain.handle('auth:currentUser', () => authService!.getCurrentUser());
  ipcMain.handle('auth:listUsers', () => authService!.listUsers());
  ipcMain.handle('auth:login', (_event, username: string, password: string) =>
    authService!.login(username, password)
  );
  ipcMain.handle(
    'auth:createUser',
    (_event, input: { name: string; username: string; password: string; role: UserRole }) =>
      authService!.createUser(input)
  );

  ipcMain.handle('workshop:dashboard', () => workshopRepo!.getDashboardSummary());
  ipcMain.handle('workshop:createCheckin', (_event, input) =>
    workshopRepo!.createCheckin(input, authService!.getCurrentUser()?.id ?? null)
  );
  ipcMain.handle('workshop:listCheckins', (_event, vehicleId?: number) =>
    workshopRepo!.listCheckins(vehicleId)
  );
  ipcMain.handle('workshop:createWorkOrder', (_event, input) =>
    workshopRepo!.createWorkOrder(input, authService!.getCurrentUser()?.id ?? null)
  );
  ipcMain.handle('workshop:updateWorkOrderStatus', (_event, id: number, status: WorkOrderStatus) =>
    workshopRepo!.updateWorkOrderStatus(id, status)
  );
  ipcMain.handle('workshop:listWorkOrders', () => workshopRepo!.listWorkOrders());
  ipcMain.handle('workshop:addMaintenance', (_event, input) =>
    workshopRepo!.addMaintenanceReminder(input)
  );
  ipcMain.handle('workshop:listMaintenance', (_event, vehicleId?: number) =>
    workshopRepo!.listMaintenance(vehicleId)
  );
  ipcMain.handle('reports:exportPdf', (_event, payload: PdfReportPayload) =>
    generatePdfReport(payload, app.getPath('documents'))
  );
  ipcMain.handle('obd:evaluatePrePurchase', (_event, vehicleId: number | null) =>
    obdService!.evaluatePrePurchase(vehicleId)
  );
  ipcMain.handle('diagnostics:compare', (_event, beforeId: number, afterId: number) =>
    diagnosticRepo!.compareSessions(beforeId, afterId)
  );
  ipcMain.handle('assets:getCar3d', (): Car3dAssetInfo => {
    const carsDir = app.isPackaged
      ? join(process.resourcesPath, 'assets', 'cars')
      : resolve(process.cwd(), 'assets', 'cars');
    if (!fs.existsSync(carsDir)) {
      return { available: false, fileName: null, buffer: null };
    }
    const stack = [carsDir];
    while (stack.length > 0) {
      const dir = stack.pop()!;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (entry.name.toLowerCase().endsWith('.glb')) {
          const buf = fs.readFileSync(full);
          return {
            available: true,
            fileName: entry.name,
            buffer: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
          };
        }
      }
    }
    return { available: false, fileName: null, buffer: null };
  });

  ipcMain.handle('commands:list', (_event, modelId?: number | null) =>
    commandRepo!.listCommands(modelId)
  );
  ipcMain.handle('commands:create', (_event, input) => commandRepo!.createCommand(input));
  ipcMain.handle('commands:readCustom', (_event, commandId: number) =>
    obdService!.executeCustomReadCommand(commandId)
  );
  ipcMain.handle('commands:preflightWrite', () => obdService!.runSafeWritePreflight());
  ipcMain.handle(
    'commands:executeSafeWrite',
    (_event, params: { commandId: number; expectedVin?: string | null; confirmationText: string }) => {
      const user = authService!.getCurrentUser();
      if (user?.role === 'attendant') {
        throw new Error('Perfil Atendente não tem permissão para executar comandos de escrita.');
      }
      return obdService!.executeSafeWriteCommand({
        ...params,
        userId: user?.id ?? null
      });
    }
  );

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  void obdService?.disconnect();
  dbInstance?.close();
});
