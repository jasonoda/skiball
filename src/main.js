import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

const MODEL_URL = '/models/Skeeball_Classic_Arcade.fbx';

const loadingEl = document.getElementById('loading');

function setStatus(message) {
  loadingEl.textContent = message;
  loadingEl.classList.remove('hidden');
}

window.addEventListener('error', (event) => {
  setStatus(`Error: ${event.message}`);
});

window.addEventListener('unhandledrejection', (event) => {
  setStatus(`Error: ${event.reason?.message ?? event.reason}`);
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2b3a55);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.01,
  5000
);
camera.position.set(6, 4, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.4;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.target.set(0, 1.2, 0);

const hemiLight = new THREE.HemisphereLight(0xe8f2ff, 0x3d2a1a, 0.7);
scene.add(hemiLight);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.5);
keyLight.position.set(10, 16, 8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 60;
keyLight.shadow.camera.left = -15;
keyLight.shadow.camera.right = 15;
keyLight.shadow.camera.top = 15;
keyLight.shadow.camera.bottom = -15;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xb8d4ff, 1.1);
fillLight.position.set(-12, 8, -10);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffe8cc, 0.9);
rimLight.position.set(-2, 10, 14);
scene.add(rimLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x4a5568, roughness: 0.85, metalness: 0.05 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(40, 40, 0x9aa5b8, 0x5a6478);
grid.position.y = 0.001;
scene.add(grid);

function normalizeMaterials(object) {
  object.traverse((child) => {
    if (!child.isMesh) return;

    child.castShadow = true;
    child.receiveShadow = true;
    child.frustumCulled = false;

    const materials = Array.isArray(child.material)
      ? child.material
      : [child.material];

    for (const material of materials) {
      if (!material) continue;

      material.side = THREE.DoubleSide;
      material.transparent = false;
      material.opacity = 1;
      material.depthWrite = true;

      const hasValidMap =
        material.map &&
        material.map.image &&
        material.map.image.width > 0;

      if (!hasValidMap) {
        material.map = null;
        if (!material.color || material.color.getHex() === 0x000000) {
          material.color = new THREE.Color(0xbcbcbc);
        }
      } else {
        material.map.colorSpace = THREE.SRGBColorSpace;
      }

      material.needsUpdate = true;
    }
  });
}

function fitModelToView(object) {
  object.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) {
    throw new Error('Model loaded but has no visible geometry.');
  }

  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);

  if (!Number.isFinite(maxDim) || maxDim <= 0) {
    throw new Error('Model has invalid dimensions.');
  }

  const scale = 4 / maxDim;
  object.scale.setScalar(scale);
  object.updateMatrixWorld(true);

  box.setFromObject(object);
  const center = box.getCenter(new THREE.Vector3());

  object.position.set(-center.x, -box.min.y, -center.z);
  object.updateMatrixWorld(true);

  box.setFromObject(object);
  const finalCenter = box.getCenter(new THREE.Vector3());
  const finalSize = box.getSize(new THREE.Vector3());

  controls.target.copy(finalCenter);

  const distance = Math.max(finalSize.x, finalSize.y, finalSize.z) * 2.2;
  camera.position.set(
    finalCenter.x + distance * 0.7,
    finalCenter.y + distance * 0.45,
    finalCenter.z + distance * 0.9
  );
  camera.near = Math.max(distance / 500, 0.01);
  camera.far = Math.max(distance * 20, 100);
  camera.updateProjectionMatrix();
  camera.lookAt(controls.target);
  controls.update();
}

const manager = new THREE.LoadingManager();
manager.onError = (url) => {
  console.warn('Asset failed to load:', url);
};

const loader = new FBXLoader(manager);
loader.load(
  MODEL_URL,
  (model) => {
    normalizeMaterials(model);
    scene.add(model);
    fitModelToView(model);
    loadingEl.classList.add('hidden');
  },
  (progress) => {
    if (progress.total) {
      const percent = Math.round((progress.loaded / progress.total) * 100);
      setStatus(`Loading skeeball model… ${percent}%`);
    } else {
      setStatus('Loading skeeball model…');
    }
  },
  (error) => {
    console.error('Failed to load model:', error);
    setStatus(`Failed to load model: ${error?.message ?? error}`);
  }
);

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
