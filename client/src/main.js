import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createDungeonFloor, getDungeonDimensions, MAX_DUNGEON_FLOOR } from "./dungeon.js";
import "./style.css";

const app = document.querySelector("#app");
const status = document.querySelector("#status");

const WORLD_SIZE = 900;
const HALF = WORLD_SIZE / 2;
const SEGMENTS = 220;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#a9cbd6");
scene.fog = new THREE.Fog("#a9cbd6", 260, 1050);

const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 1800);
camera.position.set(360, 300, 420);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
app.prepend(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 20, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.045;
controls.maxPolarAngle = Math.PI * 0.48;
controls.minDistance = 35;
controls.maxDistance = 850;

const worldCameraPosition = camera.position.clone();
const worldCameraTarget = controls.target.clone();

scene.add(new THREE.HemisphereLight("#e4f5ff", "#5b6846", 1.8));
const sun = new THREE.DirectionalLight("#fff0d3", 3.1);
sun.position.set(-280, 420, 240);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -500;
sun.shadow.camera.right = 500;
sun.shadow.camera.top = 500;
sun.shadow.camera.bottom = -500;
sun.shadow.bias = -0.00015;
scene.add(sun);

const mat = (color, roughness = 1, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

const materials = {
  stone: mat("#a9a18d"),
  darkStone: mat("#5e625d"),
  roof: mat("#55463e"),
  wood: mat("#63452d"),
  paleWood: mat("#a17b4d"),
  water: mat("#3e91a8", 0.22, { metalness: 0.12, transparent: true, opacity: 0.88 }),
  gold: mat("#d9b66e", 0.45, { metalness: 0.35 }),
  lava: mat("#ff6a24", 0.35, { emissive: "#c52b08", emissiveIntensity: 1.8 })
};

function smoothstep(a, b, x) {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
function gaussian(x, z, cx, cz, sx, sz) {
  const dx = (x - cx) / sx;
  const dz = (z - cz) / sz;
  return Math.exp(-(dx * dx + dz * dz) * 0.5);
}
function noise(x, z) {
  return (
    Math.sin(x * 0.018 + Math.cos(z * 0.013) * 1.8) * 5.5 +
    Math.sin(z * 0.041 + x * 0.009) * 2.8 +
    Math.cos((x + z) * 0.027) * 2.2 +
    Math.sin(x * 0.075) * Math.cos(z * 0.068) * 1.1
  );
}
function heightAt(x, z) {
  let h = 7 + noise(x, z);
  h += 105 * gaussian(x, z, 270, -285, 125, 150);
  h += 72 * gaussian(x, z, 350, -160, 100, 115);
  h += 82 * gaussian(x, z, -330, -240, 145, 130);
  h += 55 * gaussian(x, z, -310, 290, 135, 155);
  h += 32 * gaussian(x, z, 130, 300, 160, 115);
  h -= 13 * gaussian(x, z, 30, 30, 120, 110);
  h -= 11 * gaussian(x, z, -190, 85, 75, 60);
  return Math.max(-5, h);
}

function terrainColor(x, z, h) {
  const snow = smoothstep(83, 125, h);
  const volcanic = gaussian(x, z, -330, 290, 180, 190);
  const forest = gaussian(x, z, -300, -230, 220, 230);
  const desert = gaussian(x, z, 300, 250, 180, 160);
  const meadow = new THREE.Color("#819653");
  const forestColor = new THREE.Color("#456b49");
  const volcanicColor = new THREE.Color("#5e514b");
  const desertColor = new THREE.Color("#b99c68");
  const snowColor = new THREE.Color("#e6e9e5");
  let c = meadow.clone().lerp(forestColor, forest * 0.92);
  c.lerp(volcanicColor, volcanic * 0.85);
  c.lerp(desertColor, desert * 0.78);
  c.lerp(snowColor, snow);
  if (h < 3) c.lerp(new THREE.Color("#657c63"), 0.35);
  return c;
}

const terrainGeometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, SEGMENTS, SEGMENTS);
terrainGeometry.rotateX(-Math.PI / 2);
const positions = terrainGeometry.attributes.position;
const colors = [];
for (let i = 0; i < positions.count; i++) {
  const x = positions.getX(i);
  const z = positions.getZ(i);
  const y = heightAt(x, z);
  positions.setY(i, y);
  const c = terrainColor(x, z, y);
  colors.push(c.r, c.g, c.b);
}
terrainGeometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
terrainGeometry.computeVertexNormals();
const terrain = new THREE.Mesh(
  terrainGeometry,
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.98 })
);
terrain.receiveShadow = true;
terrain.castShadow = false;
scene.add(terrain);

const sea = new THREE.Mesh(
  new THREE.PlaneGeometry(2200, 2200),
  mat("#347e9c", 0.24, { metalness: 0.1 })
);
sea.rotation.x = -Math.PI / 2;
sea.position.y = -3.5;
scene.add(sea);

// Deterministic placement keeps the world stable between visits.
let seed = 923847;
function random() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

function addTreeInstances(count, region, scaleMin = 0.8, scaleMax = 1.5) {
  const trunkGeo = new THREE.CylinderGeometry(0.7, 1.05, 8, 7);
  const crownGeo = new THREE.ConeGeometry(5.2, 15, 8);
  const trunks = new THREE.InstancedMesh(trunkGeo, materials.wood, count);
  const crowns = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshStandardMaterial({ color: "#477247", roughness: 1 }),
    count
  );
  trunks.castShadow = true;
  crowns.castShadow = true;
  const dummy = new THREE.Object3D();
  let placed = 0;
  let attempts = 0;
  while (placed < count && attempts < count * 12) {
    attempts++;
    const x = region.cx + (random() - 0.5) * region.rx * 2;
    const z = region.cz + (random() - 0.5) * region.rz * 2;
    if (Math.hypot(x - region.cx, z - region.cz) > Math.max(region.rx, region.rz)) continue;
    if (Math.hypot(x, z) < 85) continue;
    const y = heightAt(x, z);
    if (y < 3 || y > 75) continue;
    const scale = scaleMin + random() * (scaleMax - scaleMin);
    dummy.position.set(x, y + 4 * scale, z);
    dummy.rotation.y = random() * Math.PI * 2;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    dummy.position.y = y + 14 * scale;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    crowns.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  trunks.count = placed;
  crowns.count = placed;
  scene.add(trunks, crowns);
}

addTreeInstances(780, { cx: -300, cz: -235, rx: 210, rz: 210 }, 0.8, 1.65);
addTreeInstances(260, { cx: -80, cz: 270, rx: 155, rz: 115 }, 0.65, 1.3);
addTreeInstances(130, { cx: 115, cz: -100, rx: 130, rz: 125 }, 0.7, 1.2);

function addPath(points, radius = 3, color = "#b6a98c") {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, heightAt(x, z) + 1.1, z))
  );
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, points.length * 35, radius, 8, false),
    mat(color, 1)
  );
  mesh.receiveShadow = true;
  scene.add(mesh);
}
addPath([[-390, 130], [-260, 90], [-130, 45], [0, 0], [130, -30], [270, -100], [390, -170]], 4);
addPath([[-30, 0], [-70, -100], [-130, -210], [-210, -320]], 2.8, "#a99f88");
addPath([[0, 0], [100, 100], [220, 190], [330, 260]], 3, "#b6a98c");

function addWaterBody(x, z, rx, rz) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 64), materials.water);
  mesh.scale.set(rx, rz, 1);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, Math.max(1.4, heightAt(x, z) * 0.25), z);
  scene.add(mesh);
  const shore = new THREE.Mesh(
    new THREE.RingGeometry(0.96, 1.12, 64),
    mat("#c5b88c", 1, { side: THREE.DoubleSide })
  );
  shore.scale.set(rx, rz, 1);
  shore.rotation.x = -Math.PI / 2;
  shore.position.copy(mesh.position);
  shore.position.y -= 0.5;
  scene.add(shore);
}
addWaterBody(-185, 105, 73, 53);
addWaterBody(155, 160, 40, 27);

function addRiver(points, radius = 5) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, Math.max(1.1, heightAt(x, z) * 0.25), z))
  );
  const river = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 180, radius, 12, false),
    new THREE.MeshStandardMaterial({
      color: "#4a9bb4", roughness: 0.18, metalness: 0.12,
      transparent: true, opacity: 0.9
    })
  );
  scene.add(river);
}
addRiver([[-430, -30], [-320, 5], [-220, 30], [-130, 20], [-40, 55], [50, 120], [160, 210], [260, 300]], 5.2);

function box(parent, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function cylinder(parent, rTop, rBottom, h, material, x, y, z, sides = 10) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, sides), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCastle(x, z, scale = 1) {
  const g = new THREE.Group();
  const stone = mat("#c6c0aa");
  const roof = mat("#455d68");
  const dark = mat("#6a5846");
  const wallY = 15 * scale;
  box(g, 58 * scale, wallY, 5 * scale, stone, 0, wallY / 2, -25 * scale);
  box(g, 58 * scale, wallY, 5 * scale, stone, 0, wallY / 2, 25 * scale);
  box(g, 5 * scale, wallY, 50 * scale, stone, -28 * scale, wallY / 2, 0);
  box(g, 5 * scale, wallY, 50 * scale, stone, 28 * scale, wallY / 2, 0);
  box(g, 16 * scale, 21 * scale, 13 * scale, stone, 0, 10.5 * scale, -4 * scale);
  cylinder(g, 4.5 * scale, 5.5 * scale, 28 * scale, stone, 0, 14 * scale, -4 * scale, 8);
  const centralRoof = new THREE.Mesh(new THREE.ConeGeometry(7 * scale, 12 * scale, 8), roof);
  centralRoof.position.set(0, 34 * scale, -4 * scale);
  centralRoof.castShadow = true;
  g.add(centralRoof);
  for (const [tx, tz] of [[-28,-25],[28,-25],[-28,25],[28,25]]) {
    cylinder(g, 3.8 * scale, 4.8 * scale, 20 * scale, stone, tx * scale, 10 * scale, tz * scale, 8);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(5.4 * scale, 8 * scale, 8), roof);
    cap.position.set(tx * scale, 24 * scale, tz * scale);
    cap.castShadow = true;
    g.add(cap);
  }
  box(g, 9 * scale, 12 * scale, 1.5 * scale, dark, 0, 6 * scale, 22.5 * scale);
  g.position.set(x, heightAt(x, z), z);
  scene.add(g);
}
addCastle(0, 0, 1.25);

function addVillageHouse(x, z, scale = 1, roofColor = "#76503c") {
  const g = new THREE.Group();
  const walls = mat("#d1bd91");
  const roof = mat(roofColor);
  box(g, 15 * scale, 10 * scale, 13 * scale, walls, 0, 5 * scale, 0);
  const roofGeo = new THREE.ConeGeometry(11 * scale, 8 * scale, 4);
  const roofMesh = new THREE.Mesh(roofGeo, roof);
  roofMesh.rotation.y = Math.PI / 4;
  roofMesh.position.set(0, 14 * scale, 0);
  roofMesh.castShadow = true;
  g.add(roofMesh);
  box(g, 3 * scale, 6 * scale, 0.5 * scale, materials.wood, 0, 3 * scale, 6.7 * scale);
  g.position.set(x, heightAt(x, z), z);
  g.rotation.y = random() * Math.PI * 2;
  scene.add(g);
}
for (const [x, z, s] of [
  [-55, 40, 1.2], [-78, 70, 0.9], [-30, 82, 1], [35, 55, 1.1],
  [58, 20, 0.85], [30, -65, 1], [-55, -70, 0.9], [82, -45, 1.15],
  [115, 35, 0.9], [-110, -20, 1]
]) addVillageHouse(x, z, s);

function addSnowPeak(x, z, radius, height) {
  const rock = new THREE.Mesh(
    new THREE.ConeGeometry(radius, height, 9, 4),
    mat("#7c898c")
  );
  rock.position.set(x, heightAt(x, z) + height * 0.32, z);
  rock.castShadow = true;
  rock.receiveShadow = true;
  scene.add(rock);
  const snow = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.53, height * 0.48, 9, 2),
    mat("#edf2ee")
  );
  snow.position.set(x, heightAt(x, z) + height * 0.72, z);
  snow.castShadow = true;
  scene.add(snow);
}
addSnowPeak(270, -290, 100, 175);
addSnowPeak(365, -180, 85, 145);
addSnowPeak(205, -365, 70, 125);
addSnowPeak(-330, -245, 70, 115);

function addVolcano(x, z) {
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(18, 125, 105, 12, 1, true),
    mat("#5d504a", 1, { side: THREE.DoubleSide })
  );
  base.position.set(x, heightAt(x, z) + 43, z);
  base.castShadow = true;
  scene.add(base);
  const crater = new THREE.Mesh(
    new THREE.CircleGeometry(19, 32),
    materials.lava
  );
  crater.rotation.x = -Math.PI / 2;
  crater.position.set(x, heightAt(x, z) + 96, z);
  scene.add(crater);
  const glow = new THREE.PointLight("#ff5a20", 90, 150, 2);
  glow.position.copy(crater.position);
  glow.position.y += 5;
  scene.add(glow);
}
addVolcano(-330, 290);

function addDungeonEntrance(x, z) {
  const y = heightAt(x, z);
  const g = new THREE.Group();
  const rock = mat("#555a55");
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(
      new THREE.IcosahedronGeometry(7 + random() * 5, 1),
      rock
    );
    b.position.set((i - 3) * 8, 5 + random() * 7, random() * 7);
    b.scale.y = 0.8 + random() * 0.7;
    b.castShadow = true;
    g.add(b);
  }
  const dark = new THREE.Mesh(
    new THREE.CircleGeometry(13, 32),
    mat("#101719", 1, { side: THREE.DoubleSide })
  );
  dark.position.set(0, 10, 5);
  g.add(dark);
  const rune = new THREE.PointLight("#67b9d2", 28, 42);
  rune.position.set(0, 11, 9);
  g.add(rune);
  g.position.set(x, y, z);
  scene.add(g);
}
addDungeonEntrance(-390, -210);
addDungeonEntrance(390, 170);

// The first dungeon is built as a separate module so the overworld stays intact.
const DUNGEON_CENTER_X = -310;
const DUNGEON_CENTER_Z = 150;
let dungeonFloor = 1;
let activeDungeon = null;
let dungeonBaseY = 0;
let isDungeonView = true;

const dungeonPanel = document.createElement("section");
dungeonPanel.className = "dungeon-panel";
dungeonPanel.innerHTML = [
  '<div class="dungeon-panel__eyebrow">UNDERGROUND LABYRINTH</div>',
  '<div class="dungeon-panel__title">100階迷宮</div>',
  '<div class="dungeon-panel__floor" id="dungeon-floor-label">第 1 階 / 100</div>',
  '<input id="dungeon-floor-range" class="dungeon-panel__range" type="range" min="1" max="100" step="1" value="1" aria-label="迷宮の階数">',
  '<div class="dungeon-panel__actions">',
  '<button id="dungeon-floor-prev" type="button">前の階</button>',
  '<button id="dungeon-floor-next" type="button">次の階</button>',
  '</div>',
  '<button id="dungeon-view-toggle" class="dungeon-panel__toggle" type="button">大陸を見る</button>',
  '<p class="dungeon-panel__hint">ドラッグ：見回す　／　スクロール：拡大・縮小</p>'
].join("");
app.append(dungeonPanel);

function getDungeonBaseHeight(floor) {
  const dims = getDungeonDimensions(floor);
  let highest = -Infinity;
  const xLimit = dims.width / 2 + 2.5;
  const zLimit = dims.depth / 2 + 2.5;
  for (let x = -xLimit; x <= xLimit; x += 4) {
    for (let z = -zLimit; z <= zLimit; z += 4) {
      highest = Math.max(
        highest,
        heightAt(DUNGEON_CENTER_X + x, DUNGEON_CENTER_Z + z)
      );
    }
  }
  return highest + 2.2;
}

function disposeDungeon(group) {
  if (!group) return;
  group.traverse((object) => {
    if (object.geometry) object.geometry.dispose();
    if (!object.material) return;
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) {
      for (const value of Object.values(material)) {
        if (value && value.isTexture) value.dispose();
      }
      material.dispose();
    }
  });
}

function frameDungeon() {
  if (!activeDungeon) return;
  const dims = activeDungeon.userData;
  const span = Math.max(dims.width, dims.depth);
  controls.minDistance = 10;
  controls.maxDistance = Math.max(850, span * 5);
  const target = new THREE.Vector3(DUNGEON_CENTER_X, dungeonBaseY + 2.4, DUNGEON_CENTER_Z);
  const direction = new THREE.Vector3(0.55, 0.88, 0.68).normalize();
  const aspect = Math.max(0.4, camera.aspect);
  const fitSpan = Math.max(dims.depth, dims.width / aspect);
  const distance = (fitSpan / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))) * 1.22;
  camera.position.copy(target).addScaledVector(direction, distance);
  controls.target.copy(target);
  controls.update();
}

function updateDungeonPanel() {
  const label = document.querySelector("#dungeon-floor-label");
  const range = document.querySelector("#dungeon-floor-range");
  const previous = document.querySelector("#dungeon-floor-prev");
  const next = document.querySelector("#dungeon-floor-next");
  const toggle = document.querySelector("#dungeon-view-toggle");
  const subtitle = document.querySelector(".world-label .subtitle");

  if (label) label.textContent = "第 " + dungeonFloor + " 階 / " + MAX_DUNGEON_FLOOR;
  if (range) range.value = String(dungeonFloor);
  if (previous) previous.disabled = dungeonFloor <= 1;
  if (next) next.disabled = dungeonFloor >= MAX_DUNGEON_FLOOR;
  if (toggle) toggle.textContent = isDungeonView ? "大陸を見る" : "迷宮へ戻る";

  if (subtitle) {
    subtitle.textContent = isDungeonView
      ? "第 " + dungeonFloor + " 階 — コンクリート迷路"
      : "草原・森林・雪山・火山が広がる大陸";
  }
  status.textContent = isDungeonView
    ? "迷宮 第 " + dungeonFloor + " 階を表示中 · 全100階の生成に対応"
    : "大陸探索モード · 迷宮は右上のボタンから再表示";
}

function renderDungeonFloor(nextFloor, reframe = true) {
  dungeonFloor = THREE.MathUtils.clamp(
    Math.round(Number(nextFloor) || 1),
    1,
    MAX_DUNGEON_FLOOR
  );

  if (activeDungeon) {
    scene.remove(activeDungeon);
    disposeDungeon(activeDungeon);
  }

  const dims = getDungeonDimensions(dungeonFloor);
  dungeonBaseY = getDungeonBaseHeight(dungeonFloor);
  activeDungeon = createDungeonFloor(dungeonFloor, {
    baseY: dungeonBaseY,
    groundHeightAt: (x, z) =>
      heightAt(DUNGEON_CENTER_X + x, DUNGEON_CENTER_Z + z)
  });
  activeDungeon.position.set(DUNGEON_CENTER_X, dungeonBaseY, DUNGEON_CENTER_Z);
  scene.add(activeDungeon);

  if (reframe && isDungeonView) frameDungeon();
  updateDungeonPanel();
}

function setDungeonView(enabled) {
  isDungeonView = enabled;
  if (enabled) {
    frameDungeon();
  } else {
    camera.position.copy(worldCameraPosition);
    controls.target.copy(worldCameraTarget);
    controls.minDistance = 35;
    controls.maxDistance = 850;
    controls.update();
  }
  updateDungeonPanel();
}

document.querySelector("#dungeon-floor-range").addEventListener("change", (event) => {
  renderDungeonFloor(event.currentTarget.value);
});
document.querySelector("#dungeon-floor-prev").addEventListener("click", () => {
  renderDungeonFloor(dungeonFloor - 1);
});
document.querySelector("#dungeon-floor-next").addEventListener("click", () => {
  renderDungeonFloor(dungeonFloor + 1);
});
document.querySelector("#dungeon-view-toggle").addEventListener("click", () => {
  setDungeonView(!isDungeonView);
});

renderDungeonFloor(1, false);
setDungeonView(true);

function addBridge(x, z, length = 38) {
  const y = heightAt(x, z) + 4;
  const g = new THREE.Group();
  box(g, 12, 2, length, materials.paleWood, 0, 0, 0);
  for (const side of [-1, 1]) {
    box(g, 1, 5, length, materials.wood, side * 6, 2.8, 0);
    for (let i = -2; i <= 2; i++) {
      box(g, 1, 3, 1, materials.wood, side * 6, 5, i * length / 5);
    }
  }
  g.position.set(x, y, z);
  scene.add(g);
}
addBridge(-90, 25, 34);
addBridge(90, 155, 32);

// Distant atmospheric cloud banks.
const cloudGroup = new THREE.Group();
const cloudMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, transparent: true, opacity: 0.82 });
for (let i = 0; i < 24; i++) {
  const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), cloudMat);
  const s = 18 + random() * 34;
  puff.scale.set(s * 1.8, s * 0.34, s);
  puff.position.set((random() - 0.5) * 1100, 115 + random() * 65, (random() - 0.5) * 1100);
  cloudGroup.add(puff);
}
scene.add(cloudGroup);

// Landmark labels are kept in the interface, not baked into the terrain.
updateDungeonPanel();

const clock = new THREE.Clock();
function animate() {
  const t = clock.getElapsedTime();
  cloudGroup.position.x = Math.sin(t * 0.018) * 12;
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.7));
});
