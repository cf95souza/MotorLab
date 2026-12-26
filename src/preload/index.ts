import { contextBridge, ipcRenderer } from 'electron';
import type {
  AdapterQualityReport,
  AppInfo,
  BeforeAfterComparison,
  BrandRow,
  Car3dAssetInfo,
  CheckinInput,
  CheckinRow,
  CockpitSnapshot,
  CommandLogRow,
  ComPortInfo,
  CustomCommandInput,
  CustomCommandRow,
  CustomerRow,
  DashboardSummary,
  DatabaseStatusInfo,
  DiagnosticReportRow,
  DiagnosticResult,
  EcuIdentifiersInfo,
  MaintenanceReminderInput,
  MaintenanceRow,
  Mode06TestItem,
  ModelRow,
  ObdCommandResponse,
  ObdStatusInfo,
  PdfReportPayload,
  PrePurchaseReport,
  RecordingSessionInfo,
  SafeWritePreflight,
  SafeWriteResult,
  SensorReadingItem,
  UserInfo,
  UserRole,
  VehiclePhotoRow,
  VehicleRow,
  VehicleUpsertInput,
  WorkOrderInput,
  WorkOrderRow,
  WorkOrderStatus
} from '@shared/types';

export interface MotorLabAPI {
  getAppInfo: () => Promise<AppInfo>;
  getDatabaseStatus: () => Promise<DatabaseStatusInfo>;
  createManualBackup: () => Promise<string>;
  getSetting: (key: string) => Promise<string | null>;
  setSetting: (key: string, value: string) => Promise<void>;
  listComPorts: () => Promise<ComPortInfo[]>;
  getObdStatus: () => Promise<ObdStatusInfo>;
  connectSimulator: () => Promise<ObdStatusInfo>;
  connectSerial: (comPath: string, baudRate?: number) => Promise<ObdStatusInfo>;
  reconnectObd: () => Promise<ObdStatusInfo>;
  disconnectObd: () => Promise<ObdStatusInfo>;
  runAdapterQualityTest: () => Promise<AdapterQualityReport>;
  readCockpit: () => Promise<CockpitSnapshot>;
  sendObdCommand: (command: string) => Promise<ObdCommandResponse>;
  startRecording: () => Promise<RecordingSessionInfo>;
  stopRecording: () => Promise<RecordingSessionInfo>;
  getRecordingStatus: () => Promise<RecordingSessionInfo>;
  getCommandLog: (limit?: number, filter?: string) => Promise<CommandLogRow[]>;
  readVin: () => Promise<string | null>;
  readAllSensors: () => Promise<SensorReadingItem[]>;
  readMode06: () => Promise<Mode06TestItem[]>;
  readEcuIdentifiers: () => Promise<EcuIdentifiersInfo>;
  exportSessionCsv: (sessionId?: number) => Promise<string>;
  readDiagnostic: (vehicleId: number | null) => Promise<DiagnosticResult>;
  clearDtcs: (
    vehicleId: number | null,
    confirmationText: string
  ) => Promise<{ cleared: boolean; preReportSessionId: number; response: string }>;
  listBrands: () => Promise<BrandRow[]>;
  listModels: (brandId: number) => Promise<ModelRow[]>;
  importFipeBrands: () => Promise<{ imported: number }>;
  importFipeModels: (brandId: number) => Promise<{ imported: number }>;
  listCustomers: () => Promise<CustomerRow[]>;
  upsertCustomer: (input: {
    id?: number;
    name: string;
    phone?: string;
    email?: string;
    document?: string;
  }) => Promise<number>;
  listVehicles: () => Promise<VehicleRow[]>;
  upsertVehicle: (input: VehicleUpsertInput) => Promise<number>;
  addVehiclePhoto: (vehicleId: number, filePath: string, caption?: string) => Promise<number>;
  listVehiclePhotos: (vehicleId: number) => Promise<VehiclePhotoRow[]>;
  listDiagnosticsByVehicle: (vehicleId: number) => Promise<DiagnosticReportRow[]>;
  getCurrentUser: () => Promise<UserInfo | null>;
  listUsers: () => Promise<UserInfo[]>;
  loginUser: (username: string, password: string) => Promise<UserInfo>;
  createUser: (input: { name: string; username: string; password: string; role: UserRole }) => Promise<UserInfo>;
  getDashboardSummary: () => Promise<DashboardSummary>;
  createCheckin: (input: CheckinInput) => Promise<number>;
  listCheckins: (vehicleId?: number) => Promise<CheckinRow[]>;
  createWorkOrder: (input: WorkOrderInput) => Promise<number>;
  updateWorkOrderStatus: (id: number, status: WorkOrderStatus) => Promise<void>;
  listWorkOrders: () => Promise<WorkOrderRow[]>;
  addMaintenance: (input: MaintenanceReminderInput) => Promise<number>;
  listMaintenance: (vehicleId?: number) => Promise<MaintenanceRow[]>;
  exportPdfReport: (payload: PdfReportPayload) => Promise<{ savedPath: string } | null>;
  evaluatePrePurchase: (vehicleId: number | null) => Promise<PrePurchaseReport>;
  compareDiagnostics: (beforeId: number, afterId: number) => Promise<BeforeAfterComparison>;
  getCar3dAsset: () => Promise<Car3dAssetInfo>;
  listCustomCommands: (modelId?: number | null) => Promise<CustomCommandRow[]>;
  createCustomCommand: (input: CustomCommandInput) => Promise<number>;
  executeCustomReadCommand: (commandId: number) => Promise<{ rawLines: string[]; evaluatedValue: number | null }>;
  runSafeWritePreflight: () => Promise<SafeWritePreflight>;
  executeSafeWriteCommand: (params: {
    commandId: number;
    expectedVin?: string | null;
    confirmationText: string;
  }) => Promise<SafeWriteResult>;
}

const api: MotorLabAPI = {
  getAppInfo: () => ipcRenderer.invoke('app:getInfo'),
  getDatabaseStatus: () => ipcRenderer.invoke('db:getStatus'),
  createManualBackup: () => ipcRenderer.invoke('db:backupNow'),
  getSetting: (key) => ipcRenderer.invoke('db:getSetting', key),
  setSetting: (key, value) => ipcRenderer.invoke('db:setSetting', key, value),
  listComPorts: () => ipcRenderer.invoke('obd:listPorts'),
  getObdStatus: () => ipcRenderer.invoke('obd:getStatus'),
  connectSimulator: () => ipcRenderer.invoke('obd:connectSimulator'),
  connectSerial: (comPath, baudRate) => ipcRenderer.invoke('obd:connectSerial', comPath, baudRate),
  reconnectObd: () => ipcRenderer.invoke('obd:reconnect'),
  disconnectObd: () => ipcRenderer.invoke('obd:disconnect'),
  runAdapterQualityTest: () => ipcRenderer.invoke('obd:qualityTest'),
  readCockpit: () => ipcRenderer.invoke('obd:readCockpit'),
  sendObdCommand: (command) => ipcRenderer.invoke('obd:sendCommand', command),
  startRecording: () => ipcRenderer.invoke('obd:startRecording'),
  stopRecording: () => ipcRenderer.invoke('obd:stopRecording'),
  getRecordingStatus: () => ipcRenderer.invoke('obd:getRecordingStatus'),
  getCommandLog: (limit, filter) => ipcRenderer.invoke('obd:getCommandLog', limit, filter),
  readVin: () => ipcRenderer.invoke('obd:readVin'),
  readAllSensors: () => ipcRenderer.invoke('obd:readAllSensors'),
  readMode06: () => ipcRenderer.invoke('obd:readMode06'),
  readEcuIdentifiers: () => ipcRenderer.invoke('obd:readEcuIdentifiers'),
  exportSessionCsv: (sessionId) => ipcRenderer.invoke('obd:exportSessionCsv', sessionId),
  readDiagnostic: (vehicleId) => ipcRenderer.invoke('obd:readDiagnostic', vehicleId),
  clearDtcs: (vehicleId, confirmationText) =>
    ipcRenderer.invoke('obd:clearDtcs', vehicleId, confirmationText),
  listBrands: () => ipcRenderer.invoke('vehicles:listBrands'),
  listModels: (brandId) => ipcRenderer.invoke('vehicles:listModels', brandId),
  importFipeBrands: () => ipcRenderer.invoke('vehicles:importFipeBrands'),
  importFipeModels: (brandId) => ipcRenderer.invoke('vehicles:importFipeModels', brandId),
  listCustomers: () => ipcRenderer.invoke('vehicles:listCustomers'),
  upsertCustomer: (input) => ipcRenderer.invoke('vehicles:upsertCustomer', input),
  listVehicles: () => ipcRenderer.invoke('vehicles:list'),
  upsertVehicle: (input) => ipcRenderer.invoke('vehicles:upsert', input),
  addVehiclePhoto: (vehicleId, filePath, caption) =>
    ipcRenderer.invoke('vehicles:addPhoto', vehicleId, filePath, caption),
  listVehiclePhotos: (vehicleId) => ipcRenderer.invoke('vehicles:listPhotos', vehicleId),
  listDiagnosticsByVehicle: (vehicleId) =>
    ipcRenderer.invoke('diagnostics:listByVehicle', vehicleId),
  getCurrentUser: () => ipcRenderer.invoke('auth:currentUser'),
  listUsers: () => ipcRenderer.invoke('auth:listUsers'),
  loginUser: (username, password) => ipcRenderer.invoke('auth:login', username, password),
  createUser: (input) => ipcRenderer.invoke('auth:createUser', input),
  getDashboardSummary: () => ipcRenderer.invoke('workshop:dashboard'),
  createCheckin: (input) => ipcRenderer.invoke('workshop:createCheckin', input),
  listCheckins: (vehicleId) => ipcRenderer.invoke('workshop:listCheckins', vehicleId),
  createWorkOrder: (input) => ipcRenderer.invoke('workshop:createWorkOrder', input),
  updateWorkOrderStatus: (id, status) => ipcRenderer.invoke('workshop:updateWorkOrderStatus', id, status),
  listWorkOrders: () => ipcRenderer.invoke('workshop:listWorkOrders'),
  addMaintenance: (input) => ipcRenderer.invoke('workshop:addMaintenance', input),
  listMaintenance: (vehicleId) => ipcRenderer.invoke('workshop:listMaintenance', vehicleId),
  exportPdfReport: (payload) => ipcRenderer.invoke('reports:exportPdf', payload),
  evaluatePrePurchase: (vehicleId) => ipcRenderer.invoke('obd:evaluatePrePurchase', vehicleId),
  compareDiagnostics: (beforeId, afterId) => ipcRenderer.invoke('diagnostics:compare', beforeId, afterId),
  getCar3dAsset: () => ipcRenderer.invoke('assets:getCar3d'),
  listCustomCommands: (modelId) => ipcRenderer.invoke('commands:list', modelId),
  createCustomCommand: (input) => ipcRenderer.invoke('commands:create', input),
  executeCustomReadCommand: (commandId) => ipcRenderer.invoke('commands:readCustom', commandId),
  runSafeWritePreflight: () => ipcRenderer.invoke('commands:preflightWrite'),
  executeSafeWriteCommand: (params) => ipcRenderer.invoke('commands:executeSafeWrite', params)
};

contextBridge.exposeInMainWorld('motorlab', api);
