import * as THREE from "three";

export const MAX_DUNGEON_FLOOR = 100;

export function getDungeonDimensions(floorNumber = 1) {
  const floor = THREE.MathUtils.clamp(Math.floor(Number(floorNumber) || 1), 1, MAX_DUNGEON_FLOOR);
  const tier = Math.min(4, Math.floor((floor - 1) / 20));
  const cols = 13 + tier * 2;
  const rows = 11 + tier * 2;
  const cellSize = 5.2;
  const wallHeight = 5.1 + Math.min(1.1, tier * 0.22);
  return {
    floor,
    cols,
    rows,
    cellSize,
    width: cols * cellSize,
    depth: rows * cellSize,
    wallHeight
  };
}

function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function removeWallBetween(a, b, direction) {
  if (direction === "north") {
    a.walls.north = false;
    b.walls.south = false;
  } else if (direction === "east") {
    a.walls.east = false;
    b.walls.west = false;
  } else if (direction === "south") {
    a.walls.south = false;
    b.walls.north = false;
  } else {
    a.walls.west = false;
    b.walls.east = false;
  }
}

function generateMaze(floor, cols, rows) {
  const random = makeRandom(0xA57E21 + floor * 7919);
  const cells = Array.from({ length: rows }, (_, z) =>
    Array.from({ length: cols }, (_, x) => ({
      x,
      z,
      visited: false,
      walls: { north: true, east: true, south: true, west: true }
    }))
  );

  const directions = [
    { dx: 0, dz: -1, wall: "north" },
    { dx: 1, dz: 0, wall: "east" },
    { dx: 0, dz: 1, wall: "south" },
    { dx: -1, dz: 0, wall: "west" }
  ];

  const stack = [cells[0][0]];
  cells[0][0].visited = true;

  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = directions
      .map((direction) => ({
        direction,
        next: cells[current.z + direction.dz]?.[current.x + direction.dx]
      }))
      .filter((option) => option.next && !option.next.visited);

    if (!options.length) {
      stack.pop();
      continue;
    }

    const choice = options[Math.floor(random() * options.length)];
    removeWallBetween(current, choice.next, choice.direction.wall);
    choice.next.visited = true;
    stack.push(choice.next);
  }

  // Branch connections make later routes less like one long corridor.
  const loopChance = 0.055 + floor * 0.00045;
  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < cols; x++) {
      const current = cells[z][x];
      if (x + 1 < cols && random() < loopChance) {
        removeWallBetween(current, cells[z][x + 1], "east");
      }
      if (z + 1 < rows && random() < loopChance) {
        removeWallBetween(current, cells[z + 1][x], "south");
      }
    }
  }

  // A larger central chamber breaks up the regular corridor rhythm.
  const roomLeft = Math.floor(cols / 2) - 1;
  const roomTop = Math.floor(rows / 2) - 1;
  for (let z = roomTop; z < roomTop + 3; z++) {
    for (let x = roomLeft; x < roomLeft + 3; x++) {
      const current = cells[z][x];
      if (x < roomLeft + 2) removeWallBetween(current, cells[z][x + 1], "east");
      if (z < roomTop + 2) removeWallBetween(current, cells[z + 1][x], "south");
    }
  }

  // The entrance and the far exit are deliberately open to the outside.
  cells[0][0].walls.west = false;
  cells[rows - 1][cols - 1].walls.east = false;

  return { cells, random, roomLeft, roomTop };
}

function concreteTexture(baseColor, seed, floorTexture = false) {
  const random = makeRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  const base = new THREE.Color(baseColor);
  const toSrgb = (value) =>
    value <= 0.0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - 0.055;
  const baseRgb = [toSrgb(base.r), toSrgb(base.g), toSrgb(base.b)];
  const image = context.createImageData(256, 256);

  for (let i = 0; i < image.data.length; i += 4) {
    const variation = floorTexture
      ? 0.80 + random() * 0.22
      : 0.84 + random() * 0.20;
    image.data[i] = Math.min(255, baseRgb[0] * 255 * variation);
    image.data[i + 1] = Math.min(255, baseRgb[1] * 255 * variation);
    image.data[i + 2] = Math.min(255, baseRgb[2] * 255 * variation);
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);

  // Fine stains and shallow formwork seams give the concrete a poured finish.
  for (let i = 0; i < 34; i++) {
    const alpha = 0.025 + random() * 0.055;
    context.fillStyle = random() > 0.48
      ? "rgba(25,31,32," + alpha + ")"
      : "rgba(235,239,235," + alpha + ")";
    const x = random() * 256;
    const y = random() * 256;
    const w = 8 + random() * (floorTexture ? 72 : 34);
    const h = 2 + random() * 18;
    context.fillRect(x, y, w, h);
  }
  if (!floorTexture) {
    context.strokeStyle = "rgba(35,42,43,0.22)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, 126);
    context.lineTo(256, 126);
    context.stroke();
    context.strokeStyle = "rgba(225,230,227,0.11)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, 129);
    context.lineTo(256, 129);
    context.stroke();
  } else {
    context.strokeStyle = "rgba(32,39,40,0.18)";
    context.lineWidth = 2;
    for (let y = 0; y <= 256; y += 64) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(256, y);
      context.stroke();
    }
    for (let x = 0; x <= 256; x += 64) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, 256);
      context.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function addInstancedBoxes(group, geometry, material, items, randomize = false, random = Math.random) {
  if (!items.length) return null;

  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const transform = new THREE.Object3D();
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  items.forEach((item, index) => {
    transform.position.set(item.x, item.y, item.z);
    transform.rotation.set(item.rx || 0, item.ry || 0, item.rz || 0);
    transform.scale.set(item.sx || 1, item.sy || 1, item.sz || 1);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);

    if (randomize) {
      const shade = 0.91 + random() * 0.15;
      mesh.setColorAt(index, new THREE.Color(shade, shade * (0.99 + random() * 0.02), shade * 0.98));
    }
  });

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  group.add(mesh);
  return mesh;
}

function addGate(group, x, z, facing, floorTop, wallHeight, cellSize, concreteMaterial, accentMaterial) {
  const gate = new THREE.Group();
  const pierGeometry = new THREE.BoxGeometry(0.9, wallHeight + 0.35, 1.0);
  const beamGeometry = new THREE.BoxGeometry(1.05, 0.85, cellSize + 0.45);
  const y = floorTop + (wallHeight + 0.35) / 2;

  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(pierGeometry, concreteMaterial);
    pier.position.set(0, y, side * cellSize * 0.5);
    pier.castShadow = true;
    pier.receiveShadow = true;
    gate.add(pier);
  }

  const beam = new THREE.Mesh(beamGeometry, concreteMaterial);
  beam.position.set(0, floorTop + wallHeight + 0.34, 0);
  beam.castShadow = true;
  beam.receiveShadow = true;
  gate.add(beam);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.10, 0.12, cellSize - 1.0),
    accentMaterial
  );
  stripe.position.set(facing === "west" ? 0.58 : -0.58, floorTop + wallHeight + 0.34, 0);
  gate.add(stripe);

  gate.position.set(x, 0, z);
  group.add(gate);
}

export function createDungeonFloor(floorNumber = 1, options = {}) {
  const dims = getDungeonDimensions(floorNumber);
  const { floor, cols, rows, cellSize, width, depth, wallHeight } = dims;
  const { cells, random, roomLeft, roomTop } = generateMaze(floor, cols, rows);
  const group = new THREE.Group();
  group.name = "コンクリート迷宮・第" + floor + "階";

  const floorTop = 0.38;
  const wallThickness = 0.58;
  const darkening = (floor - 1) / 99;
  const wallColor = new THREE.Color("#929999").lerp(new THREE.Color("#626d70"), darkening * 0.42);
  const floorColor = new THREE.Color("#666e70").lerp(new THREE.Color("#41494d"), darkening * 0.42);
  const accentColor = new THREE.Color("#75c7d0").lerp(new THREE.Color("#e3a05a"), darkening);

  const wallMap = concreteTexture(wallColor, floor * 17 + 8);
  wallMap.repeat.set(1.05, 0.95);
  const floorMap = concreteTexture(floorColor, floor * 29 + 3, true);
  floorMap.repeat.set(width / 4.6, depth / 4.6);

  const wallMaterial = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    map: wallMap,
    bumpMap: wallMap,
    bumpScale: 0.075,
    roughness: 0.97
  });
  const floorMaterial = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    map: floorMap,
    bumpMap: floorMap,
    bumpScale: 0.045,
    roughness: 0.99
  });
  const foundationMaterial = new THREE.MeshStandardMaterial({
    color: "#626a6b",
    map: wallMap,
    bumpMap: wallMap,
    bumpScale: 0.06,
    roughness: 1
  });
  const pillarMaterial = new THREE.MeshStandardMaterial({
    color: "#a5aaaa",
    roughness: 0.98
  });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.2,
    roughness: 0.35,
    metalness: 0.12
  });

  // A raised concrete foundation keeps the first prototype readable on uneven land.
  const foundation = new THREE.Mesh(
    new THREE.BoxGeometry(width + 4.2, 1.2, depth + 4.2),
    foundationMaterial
  );
  foundation.position.y = -0.6;
  foundation.receiveShadow = true;
  foundation.castShadow = true;
  group.add(foundation);

  const floorSlab = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.38, depth),
    floorMaterial
  );
  floorSlab.position.y = 0.19;
  floorSlab.receiveShadow = true;
  floorSlab.castShadow = true;
  group.add(floorSlab);

  // Subtle floor joints help the player read the scale of the corridors.
  const gridPositions = [];
  const halfW = width / 2;
  const halfD = depth / 2;
  for (let x = 0; x <= cols; x++) {
    const px = -halfW + x * cellSize;
    gridPositions.push(px, floorTop + 0.012, -halfD, px, floorTop + 0.012, halfD);
  }
  for (let z = 0; z <= rows; z++) {
    const pz = -halfD + z * cellSize;
    gridPositions.push(-halfW, floorTop + 0.012, pz, halfW, floorTop + 0.012, pz);
  }
  const gridGeometry = new THREE.BufferGeometry();
  gridGeometry.setAttribute("position", new THREE.Float32BufferAttribute(gridPositions, 3));
  const gridLines = new THREE.LineSegments(
    gridGeometry,
    new THREE.LineBasicMaterial({ color: "#414a4c", transparent: true, opacity: 0.30 })
  );
  group.add(gridLines);

  const horizontalWalls = [];
  const verticalWalls = [];
  const horizontalCaps = [];
  const verticalCaps = [];
  const junctions = new Map();

  function addJunction(x, z) {
    junctions.set(x.toFixed(2) + ":" + z.toFixed(2), { x, z });
  }

  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < cols; x++) {
      const cell = cells[z][x];
      const cx = (x - (cols - 1) / 2) * cellSize;
      const cz = (z - (rows - 1) / 2) * cellSize;

      if (cell.walls.north) {
        const wz = cz - cellSize / 2;
        horizontalWalls.push({ x: cx, y: floorTop + wallHeight / 2, z: wz });
        horizontalCaps.push({ x: cx, y: floorTop + wallHeight + 0.14, z: wz });
        addJunction(cx - cellSize / 2, wz);
        addJunction(cx + cellSize / 2, wz);
      }
      if (cell.walls.west) {
        const wx = cx - cellSize / 2;
        verticalWalls.push({ x: wx, y: floorTop + wallHeight / 2, z: cz });
        verticalCaps.push({ x: wx, y: floorTop + wallHeight + 0.14, z: cz });
        addJunction(wx, cz - cellSize / 2);
        addJunction(wx, cz + cellSize / 2);
      }
      if (x === cols - 1 && cell.walls.east) {
        const wx = cx + cellSize / 2;
        verticalWalls.push({ x: wx, y: floorTop + wallHeight / 2, z: cz });
        verticalCaps.push({ x: wx, y: floorTop + wallHeight + 0.14, z: cz });
        addJunction(wx, cz - cellSize / 2);
        addJunction(wx, cz + cellSize / 2);
      }
      if (z === rows - 1 && cell.walls.south) {
        const wz = cz + cellSize / 2;
        horizontalWalls.push({ x: cx, y: floorTop + wallHeight / 2, z: wz });
        horizontalCaps.push({ x: cx, y: floorTop + wallHeight + 0.14, z: wz });
        addJunction(cx - cellSize / 2, wz);
        addJunction(cx + cellSize / 2, wz);
      }
    }
  }

  addInstancedBoxes(
    group,
    new THREE.BoxGeometry(cellSize + 0.12, wallHeight, wallThickness),
    wallMaterial,
    horizontalWalls,
    true,
    random
  );
  addInstancedBoxes(
    group,
    new THREE.BoxGeometry(wallThickness, wallHeight, cellSize + 0.12),
    wallMaterial,
    verticalWalls,
    true,
    random
  );

  const capMaterial = new THREE.MeshStandardMaterial({
    color: "#aeb3b1",
    roughness: 0.94
  });
  addInstancedBoxes(
    group,
    new THREE.BoxGeometry(cellSize + 0.20, 0.28, wallThickness + 0.18),
    capMaterial,
    horizontalCaps
  );
  addInstancedBoxes(
    group,
    new THREE.BoxGeometry(wallThickness + 0.18, 0.28, cellSize + 0.20),
    capMaterial,
    verticalCaps
  );

  const pillarItems = Array.from(junctions.values()).map((point) => ({
    x: point.x,
    y: floorTop + (wallHeight + 0.38) / 2,
    z: point.z
  }));
  addInstancedBoxes(
    group,
    new THREE.BoxGeometry(0.82, wallHeight + 0.38, 0.82),
    pillarMaterial,
    pillarItems,
    true,
    random
  );

  // Heavy piers support the platform down to the actual terrain height.
  if (typeof options.groundHeightAt === "function" && Number.isFinite(options.baseY)) {
    const supportItems = [];
    const supportTop = -1.2;
    const supportStep = 9.5;
    const edgeX = halfW + 1.6;
    const edgeZ = halfD + 1.6;
    const addSupport = (x, z) => {
      const localGround = options.groundHeightAt(x, z) - options.baseY;
      const height = supportTop - localGround;
      if (height > 0.35) {
        supportItems.push({
          x,
          y: (supportTop + localGround) / 2,
          z,
          sy: height
        });
      }
    };
    for (let x = -edgeX; x <= edgeX + 0.01; x += supportStep) {
      addSupport(x, -edgeZ);
      addSupport(x, edgeZ);
    }
    for (let z = -edgeZ + supportStep; z < edgeZ; z += supportStep) {
      addSupport(-edgeX, z);
      addSupport(edgeX, z);
    }
    addInstancedBoxes(
      group,
      new THREE.BoxGeometry(1.15, 1, 1.15),
      foundationMaterial,
      supportItems
    );
  }

  const startZ = -halfD + cellSize / 2;
  const endZ = halfD - cellSize / 2;
  addGate(
    group,
    -halfW,
    startZ,
    "west",
    floorTop,
    wallHeight,
    cellSize,
    wallMaterial,
    accentMaterial
  );
  addGate(
    group,
    halfW,
    endZ,
    "east",
    floorTop,
    wallHeight,
    cellSize,
    wallMaterial,
    accentMaterial
  );

  // The main chamber has a restrained floor seal and four low-profile beacons.
  const seal = new THREE.Mesh(
    new THREE.RingGeometry(3.25, 3.42, 64),
    new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.7,
      roughness: 0.5,
      side: THREE.DoubleSide
    })
  );
  seal.rotation.x = -Math.PI / 2;
  seal.position.set(0, floorTop + 0.035, 0);
  group.add(seal);

  const beaconPositions = [
    [-cellSize * 1.05, -cellSize * 1.05],
    [cellSize * 1.05, -cellSize * 1.05],
    [-cellSize * 1.05, cellSize * 1.05],
    [cellSize * 1.05, cellSize * 1.05]
  ];
  for (const [x, z] of beaconPositions) {
    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 1.3, 0.72),
      pillarMaterial
    );
    pedestal.position.set(x, floorTop + 0.65, z);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    group.add(pedestal);

    const beacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.52, 0.18),
      accentMaterial
    );
    beacon.position.set(x, floorTop + 1.55, z);
    group.add(beacon);
  }

  const light = new THREE.PointLight(accentColor, 18, Math.max(width, depth) * 0.8, 2);
  light.position.set(0, wallHeight + 1.8, 0);
  group.add(light);

  group.userData = {
    floor,
    cols,
    rows,
    width,
    depth,
    wallHeight,
    entrance: { x: -halfW, z: startZ },
    exit: { x: halfW, z: endZ },
    centralRoom: { left: roomLeft, top: roomTop }
  };

  return group;
}
