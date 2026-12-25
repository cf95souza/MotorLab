import type Database from 'better-sqlite3';

const SEED_BRANDS: { name: string; models: { name: string; bodyType: 'hatch' | 'sedan' | 'suv' | 'pickup' | 'other' }[] }[] = [
  {
    name: 'Volkswagen',
    models: [
      { name: 'Gol', bodyType: 'hatch' },
      { name: 'Polo', bodyType: 'hatch' },
      { name: 'Virtus', bodyType: 'sedan' },
      { name: 'T-Cross', bodyType: 'suv' },
      { name: 'Saveiro', bodyType: 'pickup' }
    ]
  },
  {
    name: 'Chevrolet',
    models: [
      { name: 'Onix', bodyType: 'hatch' },
      { name: 'Onix Plus', bodyType: 'sedan' },
      { name: 'Tracker', bodyType: 'suv' },
      { name: 'S10', bodyType: 'pickup' }
    ]
  },
  {
    name: 'Fiat',
    models: [
      { name: 'Uno', bodyType: 'hatch' },
      { name: 'Argo', bodyType: 'hatch' },
      { name: 'Cronos', bodyType: 'sedan' },
      { name: 'Strada', bodyType: 'pickup' },
      { name: 'Toro', bodyType: 'pickup' }
    ]
  },
  {
    name: 'Toyota',
    models: [
      { name: 'Corolla', bodyType: 'sedan' },
      { name: 'Yaris', bodyType: 'hatch' },
      { name: 'Hilux', bodyType: 'pickup' }
    ]
  },
  {
    name: 'Hyundai',
    models: [
      { name: 'HB20', bodyType: 'hatch' },
      { name: 'HB20S', bodyType: 'sedan' },
      { name: 'Creta', bodyType: 'suv' }
    ]
  },
  {
    name: 'Honda',
    models: [
      { name: 'Civic', bodyType: 'sedan' },
      { name: 'Fit', bodyType: 'hatch' },
      { name: 'HR-V', bodyType: 'suv' }
    ]
  },
  {
    name: 'Renault',
    models: [
      { name: 'Sandero', bodyType: 'hatch' },
      { name: 'Kwid', bodyType: 'hatch' },
      { name: 'Duster', bodyType: 'suv' }
    ]
  },
  {
    name: 'Ford',
    models: [
      { name: 'Ka', bodyType: 'hatch' },
      { name: 'Ranger', bodyType: 'pickup' }
    ]
  }
];

interface DtcSeedItem {
  code: string;
  titlePt: string;
  severity: 'critical' | 'warning' | 'info';
  systemZone: string;
  point3dKey: string;
  causes: string[];
  steps: string[];
}

const SEED_DTC_CATALOG: DtcSeedItem[] = [
  {
    code: 'P0300',
    titlePt: 'Falha de combustão aleatória ou múltipla',
    severity: 'critical',
    systemZone: 'motor',
    point3dKey: 'engine_block',
    causes: ['Velas ou cabos desgastados', 'Bobina de ignição', 'Pressão de combustível baixa', 'Entrada falsa de ar'],
    steps: ['Verificar velas de ignição', 'Medir pressão da linha de combustível', 'Inspecionar vácuo da admissão']
  },
  {
    code: 'P0301',
    titlePt: 'Falha de combustão no cilindro 1',
    severity: 'critical',
    systemZone: 'motor',
    point3dKey: 'engine_cyl1',
    causes: ['Bobina do cilindro 1', 'Vela de ignição do cilindro 1', 'Bico injetor 1 obstruído'],
    steps: ['Trocar a bobina do cilindro 1 com a do cilindro 2 e ler novamente. O código mudou para P0302?', 'Inspecionar vela do cilindro 1']
  },
  {
    code: 'P0302',
    titlePt: 'Falha de combustão no cilindro 2',
    severity: 'critical',
    systemZone: 'motor',
    point3dKey: 'engine_cyl2',
    causes: ['Bobina do cilindro 2', 'Vela do cilindro 2', 'Bico injetor 2'],
    steps: ['Inspecionar bobina e vela do cilindro 2', 'Testar bico injetor 2']
  },
  {
    code: 'P0420',
    titlePt: 'Catalisador abaixo da eficiência (Banco 1)',
    severity: 'warning',
    systemZone: 'escapamento',
    point3dKey: 'catalyst',
    causes: ['Catalisador saturado/danificado', 'Sonda lambda pós-catalisador lenta', 'Vazamento no escapamento'],
    steps: ['Comparar oscilação da sonda pré e pós-catalisador em marcha lenta aquecida', 'Verificar vazamentos antes do catalisador']
  },
  {
    code: 'P0171',
    titlePt: 'Mistura pobre (Banco 1)',
    severity: 'warning',
    systemZone: 'admissao',
    point3dKey: 'intake',
    causes: ['Entrada falsa de ar após MAF/MAP', 'Bomba ou filtro de combustível', 'Sensor MAF sujo'],
    steps: ['Verificar mangueiras de vácuo e admissão', 'Acompanhar ajuste curto e longo de combustível em carga']
  },
  {
    code: 'P0172',
    titlePt: 'Mistura rica (Banco 1)',
    severity: 'warning',
    systemZone: 'admissao',
    point3dKey: 'intake',
    causes: ['Bico injetor gotejando', 'Regulador de pressão elevado', 'Sensor MAP/MAF incorreto'],
    steps: ['Conferir pressão da linha de combustível', 'Verificar leitura de sonda lambda e sensor de temperatura']
  },
  {
    code: 'P0115',
    titlePt: 'Falha no circuito do sensor de temperatura do motor',
    severity: 'warning',
    systemZone: 'arrefecimento',
    point3dKey: 'coolant_sensor',
    causes: ['Sensor ECT defeituoso', 'Chicote interrompido ou em curto'],
    steps: ['Conferir conector e chicote do sensor ECT', 'Comparar leitura fria com temperatura ambiente']
  },
  {
    code: 'P0562',
    titlePt: 'Tensão do sistema abaixo do normal',
    severity: 'warning',
    systemZone: 'eletrica',
    point3dKey: 'battery',
    causes: ['Bateria fraca', 'Alternador não carregando', 'Mau contato nos polos ou aterramento'],
    steps: ['Medir tensão em repouso (> 12,4 V) e em marcha (13,8–14,4 V)', 'Verificar bornes e cabo massa']
  }
];

export function seedInitialData(db: Database.Database): void {
  const brandCount = (db.prepare('SELECT COUNT(*) AS cnt FROM brands').get() as { cnt: number }).cnt;
  if (brandCount === 0) {
    const insertBrand = db.prepare('INSERT OR IGNORE INTO brands (name) VALUES (?)');
    const getBrandId = db.prepare('SELECT id FROM brands WHERE name = ?');
    const insertModel = db.prepare(
      'INSERT OR IGNORE INTO models (brand_id, name, body_type) VALUES (?, ?, ?)'
    );

    const tx = db.transaction(() => {
      for (const b of SEED_BRANDS) {
        insertBrand.run(b.name);
        const row = getBrandId.get(b.name) as { id: number } | undefined;
        if (!row) continue;
        for (const m of b.models) {
          insertModel.run(row.id, m.name, m.bodyType);
        }
      }
    });
    tx();
  }

  const insertDtc = db.prepare(`
    INSERT OR IGNORE INTO dtc_catalog
      (code, title_pt, severity, system_zone, point_3d_key, causes_json, guided_steps_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const dtcTx = db.transaction(() => {
    for (const item of SEED_DTC_CATALOG) {
      insertDtc.run(
        item.code,
        item.titlePt,
        item.severity,
        item.systemZone,
        item.point3dKey,
        JSON.stringify(item.causes),
        JSON.stringify(item.steps)
      );
    }
  });
  dtcTx();
}
