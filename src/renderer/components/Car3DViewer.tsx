import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Car3dAssetInfo, DiagnosticDtcItem } from '@shared/types';
import { Button } from './Button';

interface Car3DViewerProps {
  dtcs: DiagnosticDtcItem[];
  selectedDtc: DiagnosticDtcItem | null;
  onSelectDtc: (dtc: DiagnosticDtcItem) => void;
}

const POINT_COORDS: Record<string, [number, number, number]> = {
  engine_block: [0, 0.72, 1.15],
  engine_cyl1: [-0.15, 0.78, 1.2],
  engine_cyl2: [0.05, 0.78, 1.15],
  intake: [0.22, 0.82, 1.05],
  coolant_sensor: [0, 0.68, 1.4],
  battery: [-0.42, 0.75, 1.25],
  catalyst: [0, 0.25, -0.35]
};

const INITIAL_CAM_POS = new THREE.Vector3(2.8, 0.95, 3.2);
const INITIAL_TARGET = new THREE.Vector3(0, 0.55, 0);

export const Car3DViewer: React.FC<Car3DViewerProps> = ({
  dtcs,
  selectedDtc,
  onSelectDtc
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [asset, setAsset] = useState<Car3dAssetInfo | null>(null);
  const [fallbackPhoto, setFallbackPhoto] = useState<string | null>(null);
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const carMeshesRef = useRef<THREE.Mesh[]>([]);
  const markersGroupRef = useRef<THREE.Group | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const onSelectDtcRef = useRef(onSelectDtc);
  onSelectDtcRef.current = onSelectDtc;

  useEffect(() => {
    window.motorlab?.getCar3dAsset().then(setAsset).catch(() => {
      setAsset({ available: false, fileName: null, buffer: null });
    });
  }, []);

  useEffect(() => {
    if (!asset?.available || !asset.buffer || !containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0A0B0D');

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.copy(INITIAL_CAM_POS);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 2.2);
    keyLight.position.set(4, 6, 4);
    keyLight.castShadow = true;
    scene.add(keyLight);
    scene.add(new THREE.AmbientLight('#E8EBEF', 0.45));

    const grid = new THREE.GridHelper(12, 24, '#2A2F37', '#15171B');
    scene.add(grid);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.copy(INITIAL_TARGET);
    controls.minDistance = 1.6;
    controls.maxDistance = 7;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controlsRef.current = controls;

    const loader = new GLTFLoader();
    carMeshesRef.current = [];

    const arrayBuf = new Uint8Array(asset.buffer).buffer;

    loader.parse(
      arrayBuf,
      '',
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const scale = 3.8 / (Math.max(size.x, size.z) || 1);
        model.scale.setScalar(scale);

        const scaledBox = new THREE.Box3().setFromObject(model);
        const center = scaledBox.getCenter(new THREE.Vector3());
        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= scaledBox.min.y;

        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            carMeshesRef.current.push(mesh);
          }
        });

        scene.add(model);
        setLoadProgress(100);
      },
      () => {
        setLoadProgress(0);
      }
    );

    const markersGroup = new THREE.Group();
    markersGroupRef.current = markersGroup;
    scene.add(markersGroup);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const onClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(markersGroup.children);
      if (hits.length > 0) {
        const hitDtc = hits[0].object.userData?.dtc as DiagnosticDtcItem | undefined;
        if (hitDtc) onSelectDtcRef.current(hitDtc);
      }
    };
    renderer.domElement.addEventListener('click', onClick);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('click', onClick);
      controls.dispose();
      renderer.dispose();
      pmrem.dispose();
      markersGroupRef.current = null;
      rendererRef.current = null;
    };
  }, [asset]);

  useEffect(() => {
    const group = markersGroupRef.current;
    if (!group) return;
    group.clear();

    dtcs.forEach((dtc) => {
      const coords = POINT_COORDS[dtc.point3dKey ?? 'engine_block'] ?? [0, 0.72, 1.15];
      const color = dtc.severity === 'critical' ? '#E10600' : '#FFB000';
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 16, 16),
        new THREE.MeshBasicMaterial({ color })
      );
      marker.position.set(coords[0], coords[1], coords[2]);
      marker.userData = { dtc };
      group.add(marker);
    });
  }, [dtcs]);

  useEffect(() => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl || !selectedDtc) return;

    const coords = POINT_COORDS[selectedDtc.point3dKey ?? 'engine_block'] ?? [0, 0.72, 1.15];
    ctrl.target.set(coords[0], coords[1], coords[2]);
    cam.position.set(coords[0] + 1.3, coords[1] + 0.6, coords[2] + 1.4);

    // Falha interna: carroceria semitransparente para revelar região
    const isInternal = Boolean(selectedDtc.systemZone);
    carMeshesRef.current.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat && 'transparent' in mat) {
        mat.transparent = isInternal;
        mat.opacity = isInternal ? 0.35 : 1;
        mat.needsUpdate = true;
      }
    });
  }, [selectedDtc]);

  const handleResetView = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.copy(INITIAL_CAM_POS);
    controlsRef.current.target.copy(INITIAL_TARGET);
    carMeshesRef.current.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat && 'transparent' in mat) {
        mat.transparent = false;
        mat.opacity = 1;
      }
    });
  };

  if (!asset?.available) {
    return (
      <div className="border border-dashed border-steel bg-carbon/60 min-h-[380px] flex flex-col items-center justify-center p-6 text-center space-y-3">
        {fallbackPhoto ? (
          <img
            src={fallbackPhoto}
            alt="Foto do veículo (reserva 3D)"
            className="max-h-[300px] object-contain border border-steel"
          />
        ) : (
          <>
            <p className="text-[15px] text-chrome font-semibold">
              Modelo 3D (.glb) ainda não encontrado em <code className="font-mono text-ice">assets/cars/</code>
            </p>
            <p className="text-[13px] text-muted max-w-md">
              Adicione um arquivo <code className="font-mono text-chrome">.glb</code> licenciado (até ~15 MB) +{' '}
              <code className="font-mono text-chrome">LICENCA.md</code> em <code className="font-mono text-chrome">assets/cars/</code> ou use uma foto do check-in como reserva:
            </p>
          </>
        )}

        <label className="inline-flex items-center justify-center h-[40px] px-4 border border-steel bg-asphalt text-[13px] text-ice hover:border-ice cursor-pointer">
          <span>{fallbackPhoto ? 'Trocar foto reserva' : 'Carregar foto reserva do veículo'}</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') setFallbackPhoto(reader.result);
              };
              reader.readAsDataURL(file);
            }}
          />
        </label>
      </div>
    );
  }

  return (
    <div className="relative border border-steel bg-asphalt min-h-[380px]">
      <div ref={containerRef} className="w-full h-[380px]" />
      <div className="absolute top-3 left-3 flex items-center gap-2">
        <span className="px-2.5 py-1 bg-carbon/90 border border-steel text-[12px] text-chrome">
          3D: {asset.fileName} {loadProgress < 100 ? `(${loadProgress}%)` : ''}
        </span>
      </div>
      <div className="absolute bottom-3 right-3">
        <Button variant="secondary" onClick={handleResetView}>
          Vista inicial
        </Button>
      </div>
    </div>
  );
};
