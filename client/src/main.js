import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import "./style.css";

const app = document.querySelector("#app");
const status = document.querySelector("#status");

const scene = new THREE.Scene();
scene.background = new THREE.Color("#9cb9bd");
scene.fog = new THREE.Fog("#9cb9bd", 85, 230);

const camera = new THREE.PerspectiveCamera(
  55,
  window.innerWidth / window.innerHeight,
  0.1,
  500
);
camera.position.set(48, 34, 58);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
app.prepend(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 5, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.045;
controls.maxPolarAngle = Math.PI * 0.48;
controls.minDistance = 18;
controls.maxDistance = 125;

scene.add(new THREE.HemisphereLight("#d9efff", "#56613b", 2.0));

const sun = new THREE.DirectionalLight("#fff0cf", 3.2);
sun.position.set(-45, 75, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -100;
sun.shadow.camera.right = 100;
sun.shadow.camera.top = 100;
sun.shadow.camera.bottom = -100;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(260, 260, 1, 1),
  new THREE.MeshStandardMaterial({ color: "#71864d", roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const stoneMaterial = new THREE.MeshStandardMaterial({ color: "#9b967f", roughness: 1 });
const grassMaterial = new THREE.MeshStandardMaterial({ color: "#536b3d", roughness: 1 });
const treeTrunkMaterial = new THREE.MeshStandardMaterial({ color: "#60452f", roughness: 1 });
const leafMaterials = ["#3f6844", "#527a4b", "#6c8950"].map(
  color => new THREE.MeshStandardMaterial({ color, roughness: 1 })
);

function addHill(x, z, sx, sy, sz, color) {
  const mesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 2),
    new THREE.MeshStandardMaterial({ color, roughness: 1 })
  );
  mesh.position.set(x, sy * 0.42, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function addTree(x, z, scale = 1, variant = 0) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32 * scale, 0.48 * scale, 3.2 * scale, 7),
    treeTrunkMaterial
  );
  trunk.position.set(x, 1.6 * scale, z);
  trunk.castShadow = true;
  scene.add(trunk);

  const crown = new THREE.Mesh(
    new THREE.ConeGeometry((2.3 + variant * 0.15) * scale, 5.2 * scale, 7),
    leafMaterials[variant % leafMaterials.length]
  );
  crown.position.set(x, 5.1 * scale, z);
  crown.castShadow = true;
  scene.add(crown);
}

function addTower(x, z) {
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 4.2, 15, 8),
    new THREE.MeshStandardMaterial({ color: "#b6a98e", roughness: 0.9 })
  );
  base.position.set(x, 7.5, z);
  base.castShadow = true;
  base.receiveShadow = true;
  scene.add(base);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(4.6, 5.4, 8),
    new THREE.MeshStandardMaterial({ color: "#604f40", roughness: 0.85 })
  );
  roof.position.set(x, 17.5, z);
  roof.castShadow = true;
  scene.add(roof);

  const windowMaterial = new THREE.MeshStandardMaterial({
    color: "#f6d79a",
    emissive: "#d99a4b",
    emissiveIntensity: 0.45
  });
  for (const y of [6, 10]) {
    const windowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.6, 0.15),
      windowMaterial
    );
    windowMesh.position.set(x, y, z + 3.38);
    scene.add(windowMesh);
  }
}

function addPath() {
  const points = [
    new THREE.Vector3(-30, 0.12, 42),
    new THREE.Vector3(-18, 0.12, 28),
    new THREE.Vector3(-7, 0.12, 16),
    new THREE.Vector3(2, 0.12, 5),
    new THREE.Vector3(13, 0.12, -8)
  ];
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, 70, 2.4, 8, false);
  const path = new THREE.Mesh(geometry, stoneMaterial);
  path.position.y = -0.02;
  path.receiveShadow = true;
  scene.add(path);
}

addPath();
addTower(-12, -18);

addHill(-48, -44, 25, 15, 26, "#78836a");
addHill(45, -55, 32, 19, 24, "#7e8b70");
addHill(64, 18, 26, 14, 34, "#687b5e");
addHill(-72, 32, 31, 18, 24, "#778766");

const lake = new THREE.Mesh(
  new THREE.CircleGeometry(13, 48),
  new THREE.MeshStandardMaterial({
    color: "#4d8c9a",
    roughness: 0.22,
    metalness: 0.1
  })
);
lake.rotation.x = -Math.PI / 2;
lake.position.set(23, 0.08, 18);
scene.add(lake);

let seed = 1642;
function random() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}

for (let i = 0; i < 95; i += 1) {
  const x = (random() - 0.5) * 180;
  const z = (random() - 0.5) * 180;
  const nearPath = Math.abs(x + z * 0.7) < 9;
  const nearLake = Math.hypot(x - 23, z - 18) < 17;
  const nearTower = Math.hypot(x + 12, z + 18) < 8;
  if (!nearPath && !nearLake && !nearTower) {
    addTree(x, z, 0.7 + random() * 0.65, Math.floor(random() * 3));
  }
}

const clouds = new THREE.Group();
for (let i = 0; i < 9; i += 1) {
  const cloud = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 })
  );
  cloud.scale.set(5 + random() * 5, 1.2 + random(), 2.5 + random() * 2);
  cloud.position.set((random() - 0.5) * 150, 37 + random() * 15, (random() - 0.5) * 140);
  clouds.add(cloud);
}
scene.add(clouds);

const clock = new THREE.Clock();
function animate() {
  const elapsed = clock.getElapsedTime();
  clouds.position.x = Math.sin(elapsed * 0.025) * 3;
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
});

status.textContent = "3D描画エンジン起動完了 · 操作可能";
