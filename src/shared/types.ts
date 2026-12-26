export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'simulator';

export type NavTabId =
  | 'painel'
  | 'veiculos'
  | 'cockpit'
  | 'diagnostico'
  | 'garagem'
  | 'manutencao'
  | 'os'
  | 'laudos';

export type SeverityLevel = 'critical' | 'warning' | 'ok' | 'info' | 'unsupported';

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  readOnlyMode: boolean;
}

export interface DatabaseStatusInfo {
  dbPath: string;
  backupsDir: string;
  schemaVersion: number;
  backups: string[];
}

export interface ComPortInfo {
  path: string;
  label: string;
  manufacturer?: string;
}

export interface ObdStatusInfo {
  state: ConnectionState;
  transportId: string | null;
  portPath: string | null;
  baudRate: number | null;
  adapterName: string | null;
  protocol: string | null;
  hasRealFixture: boolean;
  supportedPids: string[];
  lastError: string | null;
}

export interface AdapterQualityReport {
  adapterName: string;
  protocol: string;
  avgLatencyMs: number;
  supportsAtz: boolean;
  supportsAti: boolean;
  supportsAtrv: boolean;
  supports0100: boolean;
  supportedPidCount: number;
  grade: 'good' | 'slow' | 'limited';
  notes: string;
}

export interface CockpitSnapshot {
  rpm: number | null;
  speedKmh: number | null;
  coolantTempC: number | null;
  engineLoadPct: number | null;
  throttlePct: number | null;
  fuelLevelPct: number | null;
  shortFuelTrimPct: number | null;
  longFuelTrimPct: number | null;
  o2SensorVolts: number | null;
  batteryVolts: number | null;
  mapKpa: number | null;
  mafGps: number | null;
  timingAdvanceDeg: number | null;
  iatC: number | null;
  fuelPressureKpa: number | null;
  railPressureKpa: number | null;
  oilTempC: number | null;
  catTempC: number | null;
  o2B1S2Volts: number | null;
  pedalPct: number | null;
  egrPct: number | null;
  evapPct: number | null;
  engineRunTimeSec: number | null;
  timestamp: string;
}

export interface RecordingSessionInfo {
  recording: boolean;
  sessionId: number | null;
  startedAt: string | null;
  samplesCount: number;
}

export interface ObdCommandResponse {
  command: string;
  lines: string[];
  raw: string;
  blocked: boolean;
  blockReason?: string;
  durationMs: number;
}

export interface CommandLogRow {
  id: number;
  command: string;
  response: string | null;
  blocked: boolean;
  blockReason: string | null;
  executedAt: string;
}

export interface BrandRow {
  id: number;
  name: string;
  fipeCode: string | null;
}

export interface ModelRow {
  id: number;
  brandId: number;
  name: string;
  bodyType: string | null;
  fipeCode: string | null;
}

export interface CustomerRow {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  document: string | null;
}

export interface VehicleRow {
  id: number;
  plate: string;
  vin: string | null;
  year: number | null;
  engine: string | null;
  km: number;
  customerId: number | null;
  customerName: string | null;
  brandId: number | null;
  brandName: string | null;
  modelId: number | null;
  modelName: string | null;
}

export interface VehicleUpsertInput {
  id?: number;
  customerId?: number | null;
  brandId?: number | null;
  modelId?: number | null;
  plate: string;
  vin?: string | null;
  year?: number | null;
  engine?: string | null;
  km?: number;
}

export interface VehiclePhotoRow {
  id: number;
  vehicleId: number;
  filePath: string;
  caption: string | null;
  createdAt: string;
}

export interface DtcCatalogInfo {
  code: string;
  titlePt: string;
  severity: 'critical' | 'warning' | 'info';
  systemZone: string | null;
  point3dKey: string | null;
  causes: string[];
  guidedSteps: string[];
}

export interface FreezeFrameSnapshot {
  rpm: number | null;
  speedKmh: number | null;
  coolantTempC: number | null;
  engineLoadPct: number | null;
}

export interface DiagnosticDtcItem {
  code: string;
  status: 'stored' | 'pending' | 'permanent';
  titlePt: string;
  severity: 'critical' | 'warning' | 'info';
  systemZone: string | null;
  point3dKey: string | null;
  causes: string[];
  guidedSteps: string[];
  freezeFrame?: FreezeFrameSnapshot | null;
}

export interface MonitorSummaryInfo {
  milOn: boolean;
  dtcCount: number;
  misfireReady: boolean;
  fuelSystemReady: boolean;
  componentsReady: boolean;
  catalystReady: boolean;
  o2SensorReady: boolean;
}

export interface DiagnosticResult {
  savedSessionId: number | null;
  vehicleId: number | null;
  monitors: MonitorSummaryInfo | null;
  freezeFrame: FreezeFrameSnapshot | null;
  dtcs: DiagnosticDtcItem[];
  executedAt: string;
}

export interface DiagnosticReportRow {
  sessionId: number;
  vehicleId: number;
  transport: string;
  protocol: string | null;
  startedAt: string;
  dtcs: { code: string; status: 'stored' | 'pending' | 'permanent' }[];
}

export type UserRole = 'owner' | 'mechanic' | 'attendant';

export interface UserInfo {
  id: number;
  name: string;
  username: string;
  role: UserRole;
  active: boolean;
}

export interface CheckinInput {
  vehicleId: number;
  fuelLevel: number;
  km: number;
  damageZones: string[];
  notes?: string;
  signatureData?: string;
}

export interface CheckinRow extends CheckinInput {
  id: number;
  plate: string;
  createdAt: string;
}

export type WorkOrderStatus = 'budget' | 'open' | 'in_progress' | 'done' | 'cancelled';

export interface WorkOrderItemInput {
  kind: 'part' | 'labor';
  description: string;
  quantity: number;
  unitCents: number;
}

export interface WorkOrderInput {
  vehicleId: number;
  customerId?: number | null;
  status: WorkOrderStatus;
  warrantyDays?: number;
  notes?: string;
  items: WorkOrderItemInput[];
}

export interface WorkOrderRow {
  id: number;
  vehicleId: number;
  plate: string;
  customerName: string | null;
  status: WorkOrderStatus;
  warrantyDays: number;
  notes: string | null;
  totalCents: number;
  createdAt: string;
  closedAt: string | null;
  items: (WorkOrderItemInput & { id: number })[];
}

export interface MaintenanceReminderInput {
  vehicleId: number;
  serviceType: string;
  kmAtService?: number;
  nextDueKm?: number;
  nextDueDate?: string;
  notes?: string;
}

export interface MaintenanceRow {
  id: number;
  vehicleId: number;
  plate: string;
  currentKm: number;
  serviceType: string;
  performedAt: string;
  kmAtService: number | null;
  nextDueKm: number | null;
  nextDueDate: string | null;
  notes: string | null;
}

export interface DashboardSummary {
  vehiclesInYard: number;
  openOrders: number;
  recentCheckins: CheckinRow[];
  upcomingMaintenance: MaintenanceRow[];
}

export interface PdfReportFinding {
  title: string;
  clientExplanation: string;
  level: 'green' | 'yellow' | 'red';
}

export interface PdfReportPayload {
  workshopName: string;
  workshopLogoDataUrl?: string | null;
  plate: string;
  vehicleLabel: string;
  vin?: string | null;
  km: number;
  customerName?: string | null;
  semaphore: 'green' | 'yellow' | 'red';
  summaryText: string;
  findings: PdfReportFinding[];
  workOrderItems: WorkOrderItemInput[];
  totalCents: number;
  signatureDataUrl?: string | null;
}

export interface PrePurchaseReport {
  score: number;
  recentlyClearedAlert: boolean;
  distanceSinceClearKm: number | null;
  distanceWithMilKm: number | null;
  incompleteMonitors: string[];
  activeDtcCount: number;
  verdict: string;
}

export interface BeforeAfterComparison {
  beforeSessionId: number;
  afterSessionId: number;
  resolvedCodes: string[];
  remainingCodes: string[];
  newCodes: string[];
}

export interface Car3dAssetInfo {
  available: boolean;
  fileName: string | null;
  buffer: Uint8Array | null;
}

export type CommandRiskLevel = 'read' | 'write_safe' | 'restricted';

export interface CustomCommandInput {
  modelId?: number | null;
  name: string;
  requestHex: string;
  headerHex?: string | null;
  formula?: string | null;
  riskLevel: CommandRiskLevel;
  validated: boolean;
}

export interface CustomCommandRow extends CustomCommandInput {
  id: number;
}

export interface SafeWritePreflight {
  connected: boolean;
  vinRead: string | null;
  batteryVolts: number | null;
  batteryOk: boolean;
}

export interface SafeWriteResult {
  executed: boolean;
  commandName: string;
  requestHex: string;
  vinChecked: string | null;
  batteryVolts: number;
  originalBackupValue: string;
  response: string;
}

export type SensorSystemCategory = 'motor' | 'admissao' | 'combustivel' | 'eletrica' | 'emissoes';

export interface SensorReadingItem {
  pid: string;
  name: string;
  system: SensorSystemCategory;
  unit: string;
  value: number | null;
  normalMin?: number;
  normalMax?: number;
  outOfRange: boolean;
}

export interface Mode06TestItem {
  mid: string;
  midName: string;
  tid: string;
  tidName: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  passed: boolean;
  marginPct: number;
}

export interface EcuIdentifiersInfo {
  vin: string | null;
  calId: string | null;
  cvn: string | null;
  ecuName: string | null;
  protocol: string | null;
  adapterName: string | null;
}

export type FuelType = 'gasolina' | 'etanol' | 'flex' | 'diesel';

export interface SmartAlertRule {
  id: string;
  label: string;
  metric: 'coolantTempC' | 'batteryVolts' | 'rpm' | 'fuelTrimTotal';
  operator: '>' | '<';
  threshold: number;
  enabled: boolean;
}

export interface SmartAlertEvent {
  id: string;
  ruleId: string;
  label: string;
  value: number;
  unit: string;
  timestamp: string;
}





