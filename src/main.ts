import * as THREE from 'three';
import './style.css';

type InputState = { throttle: boolean; brake: boolean; left: boolean; right: boolean; ascend: boolean; descend: boolean };
type CameraMode = 'chase' | 'cockpit';
type GameMode = 'practice' | 'race';
type VehicleMode = 'car' | 'plane';
type Vehicle = { name: string; maxSpeed: number; price: number; color: number; accent: number };
type Racer = { mesh: THREE.Group; speed: number; progress: number; lane: number };

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <div id="loading"><div class="loader-mark">XR</div><p>PREPARANDO CIRCUITO</p><div class="progress"><i></i></div></div>
  <div id="menu">
    <div class="brand"><span>EXTREME</span><strong>RACING 3D</strong></div>
    <p class="eyebrow">FORMULA 1 // CIRCUITO DE MÓNACO</p>
    <div class="mode-buttons"><button id="practice">MODO PRUEBA</button><button id="race">COMPETIR</button></div>
    <div class="garage"><div class="garage-heading"><h2>GARAJE</h2><strong id="money">$2,000</strong></div><div id="car-list"></div></div>
    <div class="menu-meta"><span>BARRERAS DE SEGURIDAD</span><span>PITS: COMBUSTIBLE Y RUEDAS</span><span>CARRERA: 100 VUELTAS</span><button id="credits-button">CRÉDITOS</button></div>
  </div>
  <div id="credits" class="hidden"><section><p class="eyebrow">CRÉDITOS DEL PROYECTO</p><h1>Anthony Magdiel<br>Salazar Valenzuela</h1><p>CECYTE SINALOA</p><p>Materia: Programación</p><p>Profesor: Jacobo Gaxiola</p><p>Fecha: 04/12/2026</p><button id="close-credits">CERRAR</button></section></div>
  <div id="result" class="hidden"><section><p class="eyebrow" id="result-mode">CARRERA</p><h1 id="result-title">¡GANASTE!</h1><p id="result-time">Tu tiempo: 00:00.000</p><p id="result-reward"></p><button id="retry">VOLVER A JUGAR</button><button id="back-to-menu">GARAJE</button></section></div>
  <div id="hud" class="hidden">  <div class="hud-top"><div><span class="label" id="position-label">MODO</span><strong id="position">PRUEBA</strong></div><div class="lap"><span class="label">VUELTA</span><strong id="lap">1 <small>/ 1</small></strong></div><div class="timer"><span class="label">TIEMPO</span><strong id="time">00:00.000</strong></div><button id="vehicle-mode" aria-label="Cambiar a avión">AVIÓN</button><button id="camera" aria-label="Cambiar cámara">◉</button></div><div id="vehicle-status"><div><span>COMBUSTIBLE</span><strong id="fuel-value">100%</strong></div><i><b id="fuel-bar"></b></i><div class="status-secondary"><span>RUEDAS</span><strong id="tire-value">NUEVAS</strong></div><i><b id="tire-bar"></b></i></div><div id="flight-status" class="hidden"><div><span>ALTITUD</span><strong id="altitude-value">12 m</strong></div><div><span>VELOCIDAD</span><strong id="airspeed-value">0 KM/H</strong></div><small>Q / E · ALTITUD</small></div><div class="hud-bottom"><div class="speed"><strong id="speed">000</strong><span>KM/H</span></div><div class="gear"><span id="gear">N</span><small>GEAR</small></div><div class="rpm"><span>RPM</span><i><b id="rpm-bar"></b></i></div></div></div>
  <div id="pit-message" class="hidden">PIT: COMBUSTIBLE Y RUEDAS LISTOS</div>
  <div id="start-light" class="hidden"><span>SEMÁFORO</span><strong id="start-light-text">PREPARADOS</strong><div id="light-row"></div></div>
  <div id="touch" class="hidden"><button data-control="left">‹</button><button data-control="brake">■</button><button data-control="throttle">▲</button><button data-control="right">›</button><button data-control="ascend" class="flight-control hidden" aria-label="Ascender">↟</button><button data-control="descend" class="flight-control hidden" aria-label="Descender">↡</button></div>
  <div id="hint" class="hidden">WASD / FLECHAS · PIT: FRENA EN LA MARCA ROJA · C cámara · F avión · R reiniciar</div>
`;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b6d8);
scene.fog = new THREE.FogExp2(0xa8c8d8, 0.00105);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 2500);
camera.far = 2500;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.32;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.autoUpdate = true;
app.append(renderer.domElement);

const input: InputState = { throttle: false, brake: false, left: false, right: false, ascend: false, descend: false };
const vehicles: Vehicle[] = [
  { name: 'Formula GP', maxSpeed: 400, price: 0, color: 0xe52521, accent: 0xffcb05 },
  { name: 'Formula Sport', maxSpeed: 440, price: 2000, color: 0x1674d1, accent: 0xffffff },
  { name: 'Formula Turbo', maxSpeed: 480, price: 5000, color: 0x12a76b, accent: 0xffcb05 },
  { name: 'Formula Extreme', maxSpeed: 520, price: 10000, color: 0x8739d1, accent: 0xff5538 }
];
const profile = loadProfile();
let clock = new THREE.Clock();
let elapsed = 0;
let cameraMode: CameraMode = 'chase';
let started = false;
let gameMode: GameMode = 'practice';
let vehicleMode: VehicleMode = 'car';
let gameOver = false;
let speed = 0;
let steering = 0;
let car: THREE.Group;
let plane: THREE.Group;
let planeSpeed = 0;
let planeHeading = 0;
let planeAltitude = 12;
let planeVerticalSpeed = 0;
let selectedVehicle = vehicles[profile.selectedVehicle] ?? vehicles[0];
let carHeading = 0;
let raceCountdown = 0;
let raceStarted = false;
let fuel = 100;
let tireWear = 0;
let pitMessageTime = 0;
let pitStopServiced = false;
let offTrack = false;
let suspensionPitch = 0;
let suspensionPitchVelocity = 0;
let suspensionRoll = 0;
let suspensionRollVelocity = 0;
const velocity = new THREE.Vector3();
const racers: Racer[] = [];
const pitServicePoint = new THREE.Vector3();
const tireFreshColor = new THREE.Color(0x101010);
const tireWornColor = new THREE.Color(0x827965);
const trackCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0, -170),
  new THREE.Vector3(76, 0, -158),
  new THREE.Vector3(142, 0, -132),
  new THREE.Vector3(184, 0, -82),
  new THREE.Vector3(168, 0, -28),
  new THREE.Vector3(128, 0, 16),
  new THREE.Vector3(78, 0, 22),
  new THREE.Vector3(48, 0, 62),
  new THREE.Vector3(92, 0, 112),
  new THREE.Vector3(58, 0, 158),
  new THREE.Vector3(-18, 0, 172),
  new THREE.Vector3(-92, 0, 150),
  new THREE.Vector3(-118, 0, 108),
  new THREE.Vector3(-82, 0, 72),
  new THREE.Vector3(-136, 0, 38),
  new THREE.Vector3(-176, 0, -18),
  new THREE.Vector3(-158, 0, -78),
  new THREE.Vector3(-112, 0, -122),
  new THREE.Vector3(-58, 0, -176)
], true, 'catmullrom', 0.5);
const trackSamples = trackCurve.getPoints(600);
const trackDistances = [0];
for (let i = 1; i < trackSamples.length; i++) {
  trackDistances.push(trackDistances[i - 1] + trackSamples[i].distanceTo(trackSamples[i - 1]));
}
const trackLength = trackDistances[trackDistances.length - 1];
const raceLapCount = 100;
let carProgress = 0;
let lastTrackDistance = 0;
const trackStartPoint = trackSamples[0].clone();

function trackFrame(distance: number) {
  const wrappedDistance = ((distance % trackLength) + trackLength) % trackLength;
  let low = 0;
  let high = trackDistances.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (trackDistances[middle] < wrappedDistance) low = middle + 1;
    else high = middle;
  }
  const index = Math.max(0, low - 1);
  const segmentLength = trackDistances[index + 1] - trackDistances[index];
  const mix = segmentLength > 0 ? (wrappedDistance - trackDistances[index]) / segmentLength : 0;
  const position = trackSamples[index].clone().lerp(trackSamples[index + 1], mix);
  const tangent = trackSamples[index + 1].clone().sub(trackSamples[index]).normalize();
  return {
    position,
    tangent,
    right: new THREE.Vector3(tangent.z, 0, -tangent.x),
    heading: Math.atan2(tangent.x, tangent.z)
  };
}

function nearestTrackSample(position: THREE.Vector3) {
  let nearestIndex = 0;
  let nearestDistanceSq = Number.POSITIVE_INFINITY;
  for (let i = 0; i < trackSamples.length - 1; i++) {
    const distanceSq = position.distanceToSquared(trackSamples[i]);
    if (distanceSq < nearestDistanceSq) {
      nearestDistanceSq = distanceSq;
      nearestIndex = i;
    }
  }
  return { distance: trackDistances[nearestIndex], center: trackSamples[nearestIndex], distanceSq: nearestDistanceSq };
}

function loadProfile() {
  const defaults = { money: 2000, ownedVehicles: [0], selectedVehicle: 0 };
  try {
    const saved = localStorage.getItem('extreme-racing-profile');
    if (!saved) return defaults;
    const data = JSON.parse(saved) as Partial<typeof defaults>;
    const ownedVehicles = Array.isArray(data.ownedVehicles)
      ? data.ownedVehicles.filter((id): id is number => Number.isInteger(id) && id >= 0 && id < vehicles.length)
      : defaults.ownedVehicles;
    const selectedVehicle = Number.isInteger(data.selectedVehicle) && ownedVehicles.includes(data.selectedVehicle!)
      ? data.selectedVehicle!
      : 0;
    return {
      money: Number.isFinite(data.money) ? Math.max(0, data.money!) : defaults.money,
      ownedVehicles: ownedVehicles.includes(0) ? ownedVehicles : [0, ...ownedVehicles],
      selectedVehicle
    };
  } catch (error) {
    console.error('No se pudo cargar el progreso guardado.', error);
    return defaults;
  }
}
function saveProfile() {
  try {
    localStorage.setItem('extreme-racing-profile', JSON.stringify(profile));
  } catch (error) {
    console.error('No se pudo guardar el progreso.', error);
  }
}
function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remaining = (seconds % 60).toFixed(3).padStart(6, '0');
  return `${minutes}:${remaining}`;
}

function mat(color: number, roughness = 0.6, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}
function addLights() {
  const hemi = new THREE.HemisphereLight(0xd8efff, 0x536342, 2.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffdfad, 5.8);
  sun.position.set(-140, 180, 90); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.camera.left = -220; sun.shadow.camera.right = 220; sun.shadow.camera.top = 220; sun.shadow.camera.bottom = -220;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 480;
  sun.shadow.bias = -0.00008;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
}
function createTrack() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), mat(0x5f8f4a, 0.82));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const addRibbon = (innerOffset: number, outerOffset: number, y: number, material: THREE.Material) => {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < trackSamples.length - 1; i++) {
      const current = trackSamples[i];
      const next = trackSamples[i + 1];
      const direction = next.clone().sub(current).normalize();
      const right = new THREE.Vector3(direction.z, 0, -direction.x);
      const start = positions.length / 3;
      for (const [point, offset] of [[current, innerOffset], [current, outerOffset], [next, innerOffset], [next, outerOffset]] as const) {
        positions.push(point.x + right.x * offset, y, point.z + right.z * offset);
      }
      indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  addRibbon(-8.5, 8.5, 0.08, new THREE.MeshStandardMaterial({
    color: 0x252a2d, roughness: 0.68, metalness: 0.08, side: THREE.DoubleSide
  }));
  for (const laneOffset of [-4.8, -2.4, 2.4, 4.8]) {
    addRibbon(laneOffset - 0.035, laneOffset + 0.035, 0.095,
      new THREE.MeshStandardMaterial({
        color: 0x17191a, roughness: 0.95, transparent: true, opacity: 0.38,
        side: THREE.DoubleSide
      })
    );
  }
  for (const side of [-1, 1]) {
    addRibbon(side * 8.5, side * 10.5, 0.18, new THREE.MeshStandardMaterial({
      color: 0xe52521, roughness: 0.7, side: THREE.DoubleSide
    }));
    addRibbon(side * 10.5, side * 12.5, 0.12, new THREE.MeshStandardMaterial({
      color: 0xf2f0e8, roughness: 0.7, side: THREE.DoubleSide
    }));
  }

  for (let i = 0; i < trackSamples.length - 1; i += 5) {
    const current = trackSamples[i];
    const next = trackSamples[Math.min(i + 5, trackSamples.length - 1)];
    const tangent = next.clone().sub(current).normalize();
    const midpoint = current.clone().lerp(next, 0.5);
    const heading = Math.atan2(tangent.x, tangent.z);
    const right = new THREE.Vector3(tangent.z, 0, -tangent.x);
    for (const side of [-1, 1]) {
      const barrier = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 1.1, current.distanceTo(next)),
        mat(0xded8c9, 0.75)
      );
      barrier.position.copy(midpoint).addScaledVector(right, side * 12.8).setY(0.55);
      barrier.rotation.y = heading;
      barrier.castShadow = true;
      scene.add(barrier);
    }
  }

  const startFrame = trackFrame(0);
  for (let tile = 0; tile < 12; tile++) {
    const tileMesh = new THREE.Mesh(
      new THREE.BoxGeometry(17 / 12, 0.035, 3.2),
      new THREE.MeshBasicMaterial({ color: tile % 2 === 0 ? 0xf1f0e9 : 0x20262b })
    );
    tileMesh.rotation.y = startFrame.heading;
    tileMesh.position.copy(startFrame.position)
      .addScaledVector(startFrame.right, -8.5 + (tile + 0.5) * 17 / 12)
      .setY(0.24);
    scene.add(tileMesh);
  }
  for (let i = 0; i < 9; i++) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 4, 8), mat(0x30353b, 0.5, 0.8));
    pole.position.copy(startFrame.position).addScaledVector(startFrame.right, -11 + i * 2.75).setY(2);
    pole.rotation.y = startFrame.heading;
    scene.add(pole);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.2, 0.08), mat(i % 2 ? 0xededeb : 0x1d2430));
    banner.position.copy(startFrame.position).addScaledVector(startFrame.right, -11 + i * 2.75).setY(3.25);
    banner.rotation.y = startFrame.heading;
    scene.add(banner);
  }
  createGrandstands();
  createPitLane();
  createRaceLight();
}
function createRaceLight() {
  const lightTower = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(25, 1.15, 0.38), mat(0x11151a, 0.45, 0.2));
  body.position.y = 5.8;
  lightTower.add(body);

  for (let i = 0; i < 5; i++) {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 16), mat(0x20252a, 0.55));
    housing.rotation.x = Math.PI / 2;
    housing.position.set(-2.4 + i * 1.2, 5.8, 0.22);
    lightTower.add(housing);
  }

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 5.3, 10), mat(0x343c42, 0.5, 0.6));
  post.position.set(-13.5, 2.65, 0);
  lightTower.add(post);
  const startFrame = trackFrame(-5);
  lightTower.position.copy(startFrame.position);
  lightTower.rotation.y = startFrame.heading;
  scene.add(lightTower);
  lightTower.userData.raceLight = true;
}
function createGrandstands() {
  const segments = 48;
  const rows = 8;
  const seatsPerSegment = 18;
  const crowdCount = segments * rows * seatsPerSegment;
  const crowdColors = [0xe52521, 0x1674d1, 0xffcb05, 0xf2f0e8, 0x21a86b];
  const crowd = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.3, 0.58, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 }),
    crowdCount
  );
  const person = new THREE.Object3D();
  const radialPosition = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  let instance = 0;

  for (let segment = 0; segment < segments; segment++) {
    const angle = segment / segments * Math.PI * 2;
    radialPosition.set(Math.cos(angle), 0, Math.sin(angle));
    tangent.set(-Math.sin(angle), 0, Math.cos(angle));
    const standRotation = Math.PI / 2 - angle;

    for (let row = 0; row < rows; row++) {
      const radius = 236 + row * 8.5;
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(46, 0.9, 8.2),
        mat(row % 2 === 0 ? 0x596b76 : 0x263640, 0.82)
      );
      tier.position.copy(radialPosition).multiplyScalar(radius).setY(0.45 + row * 1.15);
      tier.rotation.y = standRotation;
      tier.rotation.z = -0.035;
      tier.receiveShadow = true;
      scene.add(tier);

      for (let seat = 0; seat < seatsPerSegment; seat++) {
        const offset = (seat - (seatsPerSegment - 1) / 2) * 2.45;
        person.position.copy(radialPosition).multiplyScalar(radius)
          .addScaledVector(tangent, offset)
          .setY(1.32 + row * 1.15);
        person.rotation.set(0, -angle - Math.PI / 2, 0);
        person.updateMatrix();
        crowd.setMatrixAt(instance, person.matrix);
        crowd.setColorAt(instance, new THREE.Color(crowdColors[(segment + row + seat) % crowdColors.length]));
        instance++;
      }
    }

    const standWidth = 46;
    const roofHeight = 11.4;
    const roofRadius = 294;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(standWidth, 0.42, 14),
      mat(0x202a31, 0.7)
    );
    const roofGroup = new THREE.Group();
    roofGroup.position.copy(radialPosition).multiplyScalar(roofRadius);
    roofGroup.position.y = roofHeight;
    roofGroup.rotation.y = standRotation;
    roofGroup.rotation.x = -0.12;
    roof.position.z = 0.8;
    roof.castShadow = true;
    roof.receiveShadow = true;
    roofGroup.add(roof);
    scene.add(roofGroup);

    for (const offset of [-standWidth * 0.42, standWidth * 0.42]) {
      const support = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.22, 10.8, 10),
        mat(0x3c4a50, 0.58, 0.35)
      );
      support.position.copy(radialPosition).multiplyScalar(293).addScaledVector(tangent, offset);
      support.position.y = 5.4;
      support.castShadow = true;
      scene.add(support);
    }
  }
  crowd.instanceMatrix.needsUpdate = true;
  crowd.castShadow = true;
  scene.add(crowd);
}
function createPitLane() {
  const pitSide = 1;
  const centerFrame = trackFrame(48);
  const laneCenter = centerFrame.position.clone().addScaledVector(centerFrame.right, pitSide * 24);
  const lane = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.08, 150),
    mat(0x3a4143, 0.86)
  );
  lane.position.copy(laneCenter).setY(0.12);
  lane.rotation.y = centerFrame.heading;
  lane.receiveShadow = true;
  scene.add(lane);

  for (const edge of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 146), mat(0xf2f0e8, 0.7));
    stripe.position.copy(laneCenter)
      .addScaledVector(centerFrame.right, edge * 5.7)
      .setY(0.18);
    stripe.rotation.y = centerFrame.heading;
    scene.add(stripe);
  }

  const serviceFrame = trackFrame(24);
  pitServicePoint.copy(serviceFrame.position).addScaledVector(serviceFrame.right, pitSide * 24);
  const serviceBay = new THREE.Mesh(new THREE.BoxGeometry(10, 0.035, 13), mat(0xe52521, 0.72));
  serviceBay.position.copy(pitServicePoint).setY(0.19);
  serviceBay.rotation.y = serviceFrame.heading;
  scene.add(serviceBay);

  const garage = new THREE.Mesh(new THREE.BoxGeometry(22, 5, 11), mat(0x202830, 0.78));
  garage.position.copy(serviceFrame.position)
    .addScaledVector(serviceFrame.right, pitSide * 40)
    .setY(2.6);
  garage.rotation.y = serviceFrame.heading;
  garage.castShadow = true;
  scene.add(garage);

  const garageStripe = new THREE.Mesh(new THREE.BoxGeometry(22, 0.45, 11.1), mat(0xe52521, 0.55));
  garageStripe.position.copy(garage.position).setY(3.1);
  garageStripe.rotation.y = serviceFrame.heading;
  scene.add(garageStripe);

  for (let stack = 0; stack < 4; stack++) {
    const tireStack = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 8, 16), mat(0x101010, 0.86));
    tireStack.position.copy(serviceFrame.position)
      .addScaledVector(serviceFrame.right, pitSide * (31 + (stack % 2) * 2))
      .addScaledVector(serviceFrame.tangent, (stack < 2 ? -1 : 1) * 2)
      .setY(0.5 + Math.floor(stack / 2) * 0.82);
    tireStack.rotation.x = Math.PI / 2;
    scene.add(tireStack);
  }
}
function createEnvironment() {
  const trunkMat = mat(0x70452d, 0.92), leafMat = mat(0x2d7d38, 0.88);
  for (let i = 0; i < 420; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 310 + Math.random() * 150;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 4.2, 10), trunkMat);
    trunk.position.y = 2.1;
    trunk.castShadow = true;
    for (let layer = 0; layer < 4; layer++) {
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2 - layer * 0.38, 2), leafMat);
      crown.position.y = 5.2 + layer * 1.2;
      crown.castShadow = true;
      tree.add(crown);
    }
    tree.add(trunk);
    tree.position.set(x, 0, z); tree.scale.setScalar(0.65 + Math.random() * 0.9); scene.add(tree);
  }

  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 1600),
    new THREE.MeshPhysicalMaterial({
      color: 0x2478a6,
      roughness: 0.12,
      metalness: 0.18,
      transparent: true,
      opacity: 0.92,
      clearcoat: 1,
      clearcoatRoughness: 0.08
    })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(520, -0.32, 0);
  sea.receiveShadow = true;
  scene.add(sea);

  const buildingColors = [0xc9c1b0, 0xddd6c5, 0xb8a99a, 0xe6e1d4, 0x9da9ad];
  for (let i = 0; i < 36; i++) {
    const angle = i / 36 * Math.PI * 2;
    const radius = 238 + (i % 4) * 18;
    const width = 14 + (i % 5) * 4;
    const depth = 12 + ((i * 3) % 7) * 3;
    const height = 18 + ((i * 7) % 34);
    const building = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      mat(buildingColors[i % buildingColors.length], 0.78)
    );
    building.position.set(Math.cos(angle) * radius, height / 2, Math.sin(angle) * radius);
    building.rotation.y = -angle;
    building.castShadow = true;
    building.receiveShadow = true;
    scene.add(building);

    for (let floor = 3; floor < height - 2; floor += 3.2) {
      for (const side of [-1, 1]) {
        const windowMesh = new THREE.Mesh(
          new THREE.BoxGeometry(width * 0.7, 0.55, 0.06),
          new THREE.MeshStandardMaterial({
            color: i % 3 === 0 ? 0xffd59a : 0x91b3c3,
            emissive: i % 3 === 0 ? 0x6a4520 : 0x18303a,
            emissiveIntensity: 0.22,
            roughness: 0.22,
            metalness: 0.15
          })
        );
        windowMesh.position.set(building.position.x + Math.cos(angle) * side * (depth / 2 + 0.04), floor, building.position.z + Math.sin(angle) * side * (depth / 2 + 0.04));
        windowMesh.rotation.y = -angle;
        scene.add(windowMesh);
      }
    }
  }

  for (let i = 0; i < 95; i++) {
    const angle = i / 95 * Math.PI * 2;
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 7, 8), mat(0x38464b, 0.45, 0.55));
    lamp.position.set(Math.cos(angle) * 205, 3.5, Math.sin(angle) * 205);
    lamp.castShadow = true;
    scene.add(lamp);
    const lightHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), mat(0xffd9a0, 0.2, 0));
    lightHead.position.set(lamp.position.x, 7.2, lamp.position.z);
    scene.add(lightHead);
  }
}
function createDetailedFallbackCar(bodyColor = 0xe52521, accentColor = 0xffcb05) {
  const root = new THREE.Group();
  root.scale.setScalar(0.72);
  const brickGroups: THREE.Group[] = [];
  const paint = mat(bodyColor, 0.22, 0.28);
  const carbon = mat(0x11161a, 0.32, 0.45);
  const accent = mat(accentColor, 0.24, 0.18);

  const addSmoothPart = (geometry: THREE.BufferGeometry, material: THREE.Material, position: THREE.Vector3, scale?: THREE.Vector3) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);
    if (scale) mesh.scale.copy(scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };

  addSmoothPart(new THREE.BoxGeometry(1.18, 0.24, 4.35), carbon, new THREE.Vector3(0, 0.34, -0.05));
  addSmoothPart(new THREE.SphereGeometry(0.62, 20, 12), paint, new THREE.Vector3(0, 0.62, -0.75));
  const bodyScale = new THREE.Vector3(0.72, 0.42, 2.15);
  addSmoothPart(new THREE.SphereGeometry(0.62, 24, 12), paint, new THREE.Vector3(0, 0.73, 0.45), bodyScale);

  const nose = addSmoothPart(new THREE.CylinderGeometry(0.13, 0.23, 2.35, 16), paint, new THREE.Vector3(0, 0.62, 1.95));
  nose.rotation.x = Math.PI / 2;
  addSmoothPart(new THREE.BoxGeometry(2.25, 0.16, 0.42), carbon, new THREE.Vector3(0, 0.77, 2.42));
  addSmoothPart(new THREE.BoxGeometry(2.55, 0.12, 0.22), accent, new THREE.Vector3(0, 0.94, 2.38));

  for (const side of [-1, 1]) {
    addSmoothPart(new THREE.BoxGeometry(0.72, 0.48, 1.62), paint, new THREE.Vector3(side * 0.64, 0.72, -0.18));
    addSmoothPart(new THREE.BoxGeometry(0.16, 0.12, 1.35), accent, new THREE.Vector3(side * 1.02, 0.71, -0.18));
  }

  addSmoothPart(new THREE.BoxGeometry(2.05, 0.12, 0.58), carbon, new THREE.Vector3(0, 0.82, -2.02));
  addSmoothPart(new THREE.BoxGeometry(1.7, 0.12, 0.38), accent, new THREE.Vector3(0, 1.06, -2.04));
  addSmoothPart(new THREE.BoxGeometry(0.18, 1.05, 0.42), carbon, new THREE.Vector3(0, 1.18, -2.08));

  const wheels: THREE.Group[] = [];
  const tires: THREE.Mesh[] = [];
  const steeringWheels: THREE.Group[] = [];
  const suspensionPivots: Array<{ pivot: THREE.Group; baseY: number; side: number; front: boolean }> = [];
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 1.16, 0.62);
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 24), mat(0x15191d, 0.42));
  steeringWheel.add(wheelRing);
  const wheelSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48, 0.055), mat(0xbfc8ca, 0.34, 0.65));
  steeringWheel.add(wheelSpoke);
  const wheelCrossbar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.055), mat(0xbfc8ca, 0.34, 0.65));
  steeringWheel.add(wheelCrossbar);
  const wheelHub = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), mat(accentColor, 0.3, 0.2));
  steeringWheel.add(wheelHub);
  root.add(steeringWheel);

  const driver = new THREE.Group();
  const suit = mat(0x172531, 0.72);
  const gloves = mat(0xf0f0e9, 0.62);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.52), suit);
  torso.position.set(0, 0.92, -0.25);
  driver.add(torso);

  const addArm = (side: number) => {
    const shoulder = new THREE.Vector3(side * 0.34, 1.2, -0.22);
    const hand = new THREE.Vector3(side * 0.28, 1.12, 0.56);
    const direction = hand.clone().sub(shoulder);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.14, direction.length(), 8), suit);
    arm.position.copy(shoulder).add(hand).multiplyScalar(0.5);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    driver.add(arm);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), gloves);
    glove.position.copy(hand);
    driver.add(glove);
  };
  addArm(-1);
  addArm(1);

  const driverHead = new THREE.Group();
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), mat(accentColor, 0.3, 0.12));
  helmet.position.set(0, 1.68, -0.25);
  driverHead.add(helmet);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.17, 0.07), mat(0x101820, 0.22, 0.42));
  visor.position.set(0, 1.69, 0.055);
  driverHead.add(visor);
  driver.add(driverHead);
  root.add(driver);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.055, 8, 24), mat(0x15191d, 0.25, 0.6));
  halo.rotation.x = Math.PI / 2;
  halo.scale.set(0.72, 1, 1);
  halo.position.set(0, 1.88, -0.05);
  root.add(halo);
  for (const side of [-1, 1]) {
    const haloSupport = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.48, 8), mat(0x15191d, 0.25, 0.6));
    haloSupport.position.set(side * 0.32, 1.61, -0.05);
    haloSupport.rotation.z = side * 0.32;
    root.add(haloSupport);
  }

  for (const x of [-1.48, 1.48]) for (const z of [-1.55, 1.55]) {
    const steeringPivot = new THREE.Group();
    steeringPivot.position.set(x, 0.48, z);
    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.46, 8), mat(0x454d52, 0.38, 0.72));
    shock.position.y = 0.34;
    steeringPivot.add(shock);
    for (let coil = 0; coil < 5; coil++) {
      const spring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.025, 6, 12), mat(0xffcb05, 0.4, 0.25));
      spring.rotation.x = Math.PI / 2;
      spring.position.y = 0.17 + coil * 0.075;
      steeringPivot.add(spring);
    }
    const wheel = new THREE.Group();
    const tireRadius = z > 0 ? 0.43 : 0.58;
    const tireWidth = z > 0 ? 0.38 : 0.48;
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(tireRadius, tireRadius, tireWidth, 20), mat(0x101010, 0.82));
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wheel.add(tire);
    tires.push(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.36, 12), mat(0xbfc8ca, 0.25, 0.8));
    rim.rotation.z = Math.PI / 2;
    wheel.add(rim);
    const sidewall = new THREE.Mesh(new THREE.TorusGeometry(tireRadius * 0.82, 0.035, 8, 24), mat(accentColor, 0.35, 0.12));
    sidewall.rotation.y = Math.PI / 2;
    sidewall.position.x = Math.sign(x) * tireWidth * 0.52;
    wheel.add(sidewall);
    steeringPivot.add(wheel);
    root.add(steeringPivot);
    wheels.push(wheel);
    suspensionPivots.push({ pivot: steeringPivot, baseY: 0.48, side: Math.sign(x), front: z > 0 });
    if (z > 0) steeringWheels.push(steeringPivot);
  }
  root.userData.wheels = wheels;
  root.userData.tires = tires;
  root.userData.steeringWheels = steeringWheels;
  root.userData.suspensionPivots = suspensionPivots;
  root.userData.steeringWheel = steeringWheel;
  root.userData.driver = driver;
  root.userData.brickGroups = brickGroups;
  root.position.y = 0.05;
  return root;
}
function createCar() {
  car = createDetailedFallbackCar(selectedVehicle.color, selectedVehicle.accent); scene.add(car);
  car.position.copy(trackStartPoint);
  carHeading = trackFrame(0).heading;
}
function createPlane() {
  const aircraft = new THREE.Group();
  const blue = mat(0x1674d1, 0.38, 0.12);
  const white = mat(0xf2f0e8, 0.42, 0.08);
  const accent = mat(0xffcb05, 0.38, 0.08);
  const glass = new THREE.MeshStandardMaterial({ color: 0x7ad8f5, roughness: 0.18, metalness: 0.22, transparent: true, opacity: 0.78 });
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 4.8, 16), white);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.z = 0.15;
  fuselage.castShadow = true;
  aircraft.add(fuselage);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.3, 16), accent);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 2.85;
  nose.castShadow = true;
  aircraft.add(nose);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13, 0.2, 2.25), blue);
  wing.position.z = 0.1;
  wing.castShadow = true;
  aircraft.add(wing);
  for (const side of [-1, 1]) {
    const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.23, 2.28), accent);
    wingStripe.position.set(side * 4.8, 0.02, 0.1);
    aircraft.add(wingStripe);
  }
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.15, 0.9), blue);
  tailWing.position.set(0, 0.28, -2.05);
  aircraft.add(tailWing);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 1.05), accent);
  tailFin.position.set(0, 0.78, -2.05);
  aircraft.add(tailFin);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.65, 16, 12), glass);
  canopy.scale.set(0.72, 0.72, 1.2);
  canopy.position.set(0, 0.48, 0.8);
  aircraft.add(canopy);
  const pilotHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), accent);
  pilotHelmet.position.set(0, 0.52, 0.28);
  aircraft.add(pilotHelmet);

  const propeller = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.34, 12), mat(0x343c42, 0.35, 0.7));
  hub.rotation.x = Math.PI / 2;
  propeller.add(hub);
  for (let bladeIndex = 0; bladeIndex < 2; bladeIndex++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.65, 0.1), blue);
    blade.rotation.z = bladeIndex * Math.PI / 2;
    propeller.add(blade);
  }
  propeller.position.z = 3.5;
  aircraft.add(propeller);
  aircraft.userData.propeller = propeller;
  aircraft.visible = false;
  return aircraft;
}
function clearRacers() {
  for (const racer of racers) scene.remove(racer.mesh);
  racers.length = 0;
}
function createRacers() {
  const rivalVehicles = [vehicles[0], vehicles[1], vehicles[2]];
  const lanes = [-5.5, 5.5, -5.5];
  const rivalSpeeds = [310, 325, 340];
  rivalVehicles.forEach((vehicle, index) => {
    const mesh = createDetailedFallbackCar(vehicle.color, vehicle.accent);
    const progress = -12 - index * 12;
    const frame = trackFrame(progress);
    mesh.position.copy(frame.position).addScaledVector(frame.right, lanes[index]).setY(0.12);
    mesh.rotation.y = frame.heading;
    scene.add(mesh);
    racers.push({ mesh, speed: rivalSpeeds[index], progress, lane: lanes[index] });
  });
}
function resetCar() {
  scene.remove(car);
  vehicleMode = 'car';
  plane.visible = false;
  planeSpeed = 0;
  planeVerticalSpeed = 0;
  document.querySelector('#vehicle-status')?.classList.remove('hidden');
  document.querySelector('#flight-status')?.classList.add('hidden');
  document.querySelector<HTMLElement>('#vehicle-mode')!.textContent = 'AVIÓN';
  document.querySelector<HTMLElement>('#vehicle-mode')!.setAttribute('aria-label', 'Cambiar a avión');
  document.querySelectorAll<HTMLElement>('.flight-control').forEach(button => button.classList.add('hidden'));
  clearRacers();
  velocity.set(0, 0, 0);
  speed = 0;
  steering = 0;
  fuel = 100;
  tireWear = 0;
  pitMessageTime = 0;
  pitStopServiced = false;
  offTrack = false;
  document.querySelector('#pit-message')?.classList.add('hidden');
  carProgress = 0;
  lastTrackDistance = 0;
  createCar();
  const frame = trackFrame(0);
  camera.position.copy(car.position).addScaledVector(frame.tangent, -12).setY(6);
  camera.lookAt(car.position);
}
function updateCar(dt: number) {
  const forward = new THREE.Vector3(Math.sin(carHeading), 0, Math.cos(carHeading));
  const right = new THREE.Vector3(Math.cos(carHeading), 0, -Math.sin(carHeading));
  let forwardSpeed = velocity.dot(forward);
  let sideSpeed = velocity.dot(right);
  const previousForwardSpeed = forwardSpeed;

  const canDrive = gameMode !== 'race' || raceStarted;
  if (!canDrive) {
    forwardSpeed = 0;
    sideSpeed = 0;
  }

  if (canDrive) {
    fuel = Math.max(0, fuel - dt * (input.throttle ? 0.7 : Math.abs(forwardSpeed) > 1 ? 0.04 : 0));
  }
  const tireGrip = 1 - tireWear * 0.004;
  if (canDrive && input.throttle) {
    const enginePower = fuel > 0 ? 100 / 3.6 / 0.4 : 9;
    const topSpeed = fuel > 0 ? selectedVehicle.maxSpeed / 3.6 : 18;
    forwardSpeed = Math.min(topSpeed, forwardSpeed + enginePower * dt);
  } else if (canDrive && input.brake) {
    forwardSpeed = forwardSpeed > 0
      ? Math.max(0, forwardSpeed - 45 * tireGrip * dt)
      : Math.max(-8, forwardSpeed - 12 * dt);
  } else {
    forwardSpeed = Math.abs(forwardSpeed) < 0.08 ? 0 : forwardSpeed * Math.exp(-0.45 * dt);
  }
  steering += ((canDrive && input.left ? 1 : canDrive && input.right ? -1 : 0) - steering)
    * Math.min(dt * (8 - THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 20, 0, 3)), 1);

  const tireTemperatureGrip = 1 - tireWear * 0.004;
  const speedRatio = THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 12, 0, 1);
  const steeringResponse = THREE.MathUtils.lerp(1.7, 1.05, speedRatio);
  let headingDelta = 0;
  if (Math.abs(forwardSpeed) > 0.25) {
    headingDelta = steering * dt * steeringResponse * tireTemperatureGrip
      * Math.sign(forwardSpeed) * THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 7, 0.15, 1);
    carHeading += headingDelta;
  }

  const updatedForward = new THREE.Vector3(Math.sin(carHeading), 0, Math.cos(carHeading));
  const updatedRight = new THREE.Vector3(Math.cos(carHeading), 0, -Math.sin(carHeading));
  const lateralGrip = offTrack ? 2.1 : THREE.MathUtils.lerp(7.5, 4.5, tireWear / 100);
  sideSpeed *= Math.exp(-lateralGrip * dt);
  sideSpeed += -headingDelta / Math.max(dt, 0.001) * forwardSpeed * dt * 0.12;

  const longitudinalAcceleration = canDrive && dt > 0 ? (forwardSpeed - previousForwardSpeed) / dt : 0;
  const pitchTarget = THREE.MathUtils.clamp(-longitudinalAcceleration * 0.0018, -0.12, 0.12);
  const rollTarget = -steering * THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 14, 0, 1) * 0.11;
  suspensionPitchVelocity += ((pitchTarget - suspensionPitch) * 42 - suspensionPitchVelocity * 12) * dt;
  suspensionRollVelocity += ((rollTarget - suspensionRoll) * 42 - suspensionRollVelocity * 12) * dt;
  suspensionPitch += suspensionPitchVelocity * dt;
  suspensionRoll += suspensionRollVelocity * dt;

  velocity.copy(updatedForward).multiplyScalar(forwardSpeed).addScaledVector(updatedRight, sideSpeed);
  const previousPosition = car.position.clone();
  const candidatePosition = previousPosition.clone().addScaledVector(velocity, dt);
  car.position.copy(candidatePosition);
  car.position.y = 0.12;
  car.rotation.set(suspensionPitch, carHeading, suspensionRoll);

  let nearest = nearestTrackSample(car.position);
  const distanceFromTrack = Math.sqrt(nearest.distanceSq);
  offTrack = distanceFromTrack > 8.5;
  if (distanceFromTrack > 11.5) {
    const normal = car.position.clone().sub(nearest.center);
    normal.y = 0;
    if (normal.lengthSq() < 0.001) normal.copy(updatedRight);
    normal.normalize();
    car.position.copy(previousPosition);
    if (velocity.dot(normal) > 0) velocity.reflect(normal).multiplyScalar(0.35);
    nearest = nearestTrackSample(car.position);
  }
  let distanceDelta = nearest.distance - lastTrackDistance;
  if (distanceDelta < -trackLength / 2) distanceDelta += trackLength;
  else if (distanceDelta > trackLength / 2) distanceDelta -= trackLength;
  if (canDrive) carProgress += distanceDelta;
  lastTrackDistance = nearest.distance;
  if (gameMode === 'race') {
    const currentLap = Math.min(raceLapCount, Math.floor(Math.max(0, carProgress) / trackLength) + 1);
    document.querySelector('#lap')!.innerHTML = `${currentLap} <small>/ ${raceLapCount}</small>`;
  }
  speed = velocity.dot(updatedForward);
  tireWear = Math.min(100, tireWear + dt * (0.04 + Math.abs(speed) * 0.008 + (offTrack ? 0.3 : 0)));
  const tires = car.userData.tires as THREE.Mesh[] | undefined;
  tires?.forEach(tire => {
    if (tire.material instanceof THREE.MeshStandardMaterial) {
      tire.material.color.copy(tireFreshColor).lerp(tireWornColor, tireWear / 100);
    }
  });
  const inPitBox = car.position.distanceToSquared(pitServicePoint) < 64;
  if (!inPitBox) pitStopServiced = false;
  else if (!pitStopServiced && velocity.length() < 2.5) {
    fuel = 100;
    tireWear = 0;
    pitStopServiced = true;
    pitMessageTime = 3;
    tires?.forEach(tire => {
      if (tire.material instanceof THREE.MeshStandardMaterial) tire.material.color.copy(tireFreshColor);
    });
  }
  pitMessageTime = Math.max(0, pitMessageTime - dt);
  document.querySelector('#pit-message')?.classList.toggle('hidden', pitMessageTime === 0);
  (document.querySelector('#fuel-value') as HTMLElement).textContent = `${Math.ceil(fuel)}%`;
  const fuelBar = document.querySelector<HTMLElement>('#fuel-bar')!;
  fuelBar.style.width = `${fuel}%`;
  fuelBar.style.background = fuel < 25 ? '#ed4e36' : '#43d47c';
  (document.querySelector('#tire-value') as HTMLElement).textContent = tireWear < 10
    ? 'NUEVAS' : tireWear < 40 ? 'BIEN' : tireWear < 80 ? 'GASTADAS' : 'CAMBIAR';
  (document.querySelector('#tire-bar') as HTMLElement).style.width = `${100 - tireWear}%`;
  const wheels = car.userData.wheels as THREE.Group[] | undefined;
  wheels?.forEach(wheel => {
    wheel.rotation.x -= speed * dt / (0.48 * car.scale.x);
  });
  const steeringWheels = car.userData.steeringWheels as THREE.Group[] | undefined;
  steeringWheels?.forEach(wheel => {
    wheel.rotation.y += (steering * 0.55 - wheel.rotation.y) * Math.min(dt * 14, 1);
  });
  const steeringWheel = car.userData.steeringWheel as THREE.Group | undefined;
  if (steeringWheel) steeringWheel.rotation.z = -steering * 0.75;
  const suspensionPivots = car.userData.suspensionPivots as Array<{
    pivot: THREE.Group; baseY: number; side: number; front: boolean
  }> | undefined;
  suspensionPivots?.forEach(({ pivot, baseY, side, front }) => {
    const travel = suspensionPitch * (front ? 0.55 : -0.55) - suspensionRoll * side * 0.55;
    pivot.position.y = baseY + THREE.MathUtils.clamp(travel, -0.12, 0.12);
  });
  const cockpit = cameraMode === 'cockpit';
  const bricks = car.userData.brickGroups as THREE.Group[] | undefined;
  bricks?.forEach(piece => { piece.visible = !cockpit; });
  const driver = car.userData.driver as THREE.Group | undefined;
  if (driver) driver.visible = !cockpit;
  suspensionPivots?.forEach(({ pivot }) => { pivot.visible = !cockpit; });
  if (cameraMode === 'chase') {
    const forward = new THREE.Vector3(Math.sin(carHeading), 0, Math.cos(carHeading));
    const back = forward.clone().multiplyScalar(-8 - Math.min(Math.abs(speed) * 0.045, 18));
    const target = car.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    camera.position.lerp(car.position.clone().add(back).add(new THREE.Vector3(0, 5 + Math.min(Math.abs(speed) * 0.012, 5), 0)), 1 - Math.pow(0.001, dt));
    camera.lookAt(target);
  } else {
    const forward = new THREE.Vector3(Math.sin(carHeading), 0, Math.cos(carHeading));
    const cockpitPosition = car.localToWorld(new THREE.Vector3(0, 1.25, 0.35));
    camera.position.lerp(cockpitPosition, 1 - Math.pow(0.001, dt));
    camera.lookAt(cockpitPosition.clone().addScaledVector(forward, 20).add(new THREE.Vector3(0, -0.15, 0)));
  }
  (document.querySelector('#speed') as HTMLElement).textContent = String(Math.round(velocity.length() * 3.6)).padStart(3, '0');
  (document.querySelector('#rpm-bar') as HTMLElement).style.width = `${Math.min(100, velocity.length() / (selectedVehicle.maxSpeed / 3.6) * 100)}%`;
  (document.querySelector('#gear') as HTMLElement).textContent = speed < -0.5 ? 'R' : speed < 2 ? 'N' : String(Math.min(8, Math.floor((speed / (selectedVehicle.maxSpeed / 3.6)) * 8) + 1));
  (document.querySelector('#time') as HTMLElement).textContent = formatTime(elapsed);
}
function updatePlane(dt: number) {
  const steeringInput = input.left ? 1 : input.right ? -1 : 0;
  steering += (steeringInput - steering) * Math.min(dt * 3, 1);
  const targetVerticalSpeed = input.ascend ? 14 : input.descend ? -14 : 0;
  planeVerticalSpeed += (targetVerticalSpeed - planeVerticalSpeed) * Math.min(dt * 1.8, 1);
  planeAltitude = THREE.MathUtils.clamp(planeAltitude + planeVerticalSpeed * dt, 1.5, 250);
  if (planeAltitude === 1.5 || planeAltitude === 250) planeVerticalSpeed = 0;

  if (input.throttle) planeSpeed = Math.min(150, planeSpeed + 24 * dt);
  else if (input.brake) planeSpeed = Math.max(0, planeSpeed - 45 * dt);
  else planeSpeed *= Math.exp(-0.12 * dt);

  planeHeading += steering * dt * 0.65 * THREE.MathUtils.clamp(planeSpeed / 30, 0.15, 1);
  const forward = new THREE.Vector3(Math.sin(planeHeading), 0, Math.cos(planeHeading));
  plane.position.addScaledVector(forward, planeSpeed * dt);
  plane.position.y = planeAltitude;
  plane.rotation.set(
    THREE.MathUtils.clamp(-planeVerticalSpeed * 0.018, -0.3, 0.3),
    planeHeading,
    steering * THREE.MathUtils.clamp(planeSpeed / 35, 0, 1) * 0.5
  );
  const propeller = plane.userData.propeller as THREE.Group;
  propeller.rotation.z += dt * (12 + planeSpeed * 0.7);

  if (cameraMode === 'chase') {
    const back = forward.clone().multiplyScalar(-18);
    const target = plane.position.clone().addScaledVector(forward, 12);
    camera.position.lerp(plane.position.clone().add(back).add(new THREE.Vector3(0, 8, 0)), 1 - Math.pow(0.001, dt));
    camera.lookAt(target);
  } else {
    const cockpitPosition = plane.localToWorld(new THREE.Vector3(0, 0.9, 0.85));
    camera.position.lerp(cockpitPosition, 1 - Math.pow(0.001, dt));
    camera.lookAt(cockpitPosition.clone().addScaledVector(forward, 35));
  }

  document.querySelector<HTMLElement>('#altitude-value')!.textContent = `${Math.round(planeAltitude)} m`;
  document.querySelector<HTMLElement>('#airspeed-value')!.textContent = `${Math.round(planeSpeed * 3.6)} KM/H`;
  document.querySelector<HTMLElement>('#speed')!.textContent = String(Math.round(planeSpeed * 3.6)).padStart(3, '0');
  document.querySelector<HTMLElement>('#gear')!.textContent = 'AIR';
  document.querySelector<HTMLElement>('#rpm-bar')!.style.width = `${Math.min(100, planeSpeed / 150 * 100)}%`;
  document.querySelector<HTMLElement>('#time')!.textContent = formatTime(elapsed);
}
function switchVehicleMode() {
  if (!started || gameOver) return;
  input.throttle = input.brake = input.left = input.right = input.ascend = input.descend = false;
  if (vehicleMode === 'car') {
    vehicleMode = 'plane';
    plane.position.set(car.position.x, planeAltitude, car.position.z);
    planeHeading = carHeading;
    planeSpeed = Math.max(20, Math.max(0, speed));
    planeVerticalSpeed = 0;
    plane.visible = true;
    car.visible = false;
    cameraMode = 'chase';
    document.querySelector('#vehicle-status')?.classList.add('hidden');
    document.querySelector('#flight-status')?.classList.remove('hidden');
    document.querySelector<HTMLElement>('#vehicle-mode')!.textContent = 'VOLVER AL AUTO';
    document.querySelector<HTMLElement>('#vehicle-mode')!.setAttribute('aria-label', 'Volver al auto');
    document.querySelectorAll<HTMLElement>('.flight-control').forEach(button => button.classList.remove('hidden'));
  } else {
    vehicleMode = 'car';
    const nearest = nearestTrackSample(plane.position);
    const frame = trackFrame(nearest.distance);
    const lateralOffset = THREE.MathUtils.clamp(plane.position.clone().sub(frame.position).dot(frame.right), -9, 9);
    car.position.copy(frame.position).addScaledVector(frame.right, lateralOffset).setY(0.12);
    carHeading = frame.heading;
    lastTrackDistance = nearest.distance;
    velocity.set(0, 0, 0);
    speed = 0;
    car.visible = true;
    plane.visible = false;
    cameraMode = 'chase';
    document.querySelector('#vehicle-status')?.classList.remove('hidden');
    document.querySelector('#flight-status')?.classList.add('hidden');
    document.querySelector<HTMLElement>('#vehicle-mode')!.textContent = 'AVIÓN';
    document.querySelector<HTMLElement>('#vehicle-mode')!.setAttribute('aria-label', 'Cambiar a avión');
    document.querySelectorAll<HTMLElement>('.flight-control').forEach(button => button.classList.add('hidden'));
  }
  steering = 0;
}
function finishGame(won: boolean) {
  if (gameOver) return;
  gameOver = true;
  started = false;
  document.querySelector('#pit-message')?.classList.add('hidden');
  const reward = document.querySelector<HTMLElement>('#result-reward')!;
  document.querySelector<HTMLElement>('#result-mode')!.textContent = gameMode === 'race' ? 'COMPETENCIA' : 'MODO PRUEBA';
  document.querySelector<HTMLElement>('#result-title')!.textContent = gameMode === 'practice'
    ? '¡CIRCUITO COMPLETADO!'
    : won ? '¡GANASTE!' : '¡PERDISTE!';
  document.querySelector<HTMLElement>('#result-time')!.textContent = `Tu tiempo: ${formatTime(elapsed)}`;
  if (gameMode === 'race') {
    profile.money += won ? 1000 : -400;
    reward.textContent = `${won ? 'Ganaste' : 'Perdiste'} $${won ? 1000 : 400} · Saldo: $${profile.money.toLocaleString('es-MX')}`;
    saveProfile();
  } else {
    reward.textContent = 'La prueba no cambia tu dinero.';
  }
  renderGarage();
  document.querySelector('#result')?.classList.remove('hidden');
}
function updateRacers(dt: number) {
  if (!raceStarted) return;
  for (const racer of racers) {
    racer.progress += (racer.speed / 3.6) * dt;
    const frame = trackFrame(racer.progress);
    racer.mesh.position.copy(frame.position).addScaledVector(frame.right, racer.lane).setY(0.12);
    racer.mesh.rotation.y = frame.heading;
  }
  const ahead = racers.filter(racer => racer.progress > carProgress).length;
  document.querySelector('#position')!.textContent = `${String(1 + ahead).padStart(2, '0')} / 04`;
  const raceDistance = trackLength * raceLapCount;
  if (racers.every(racer => racer.progress >= raceDistance) && carProgress < raceDistance) finishGame(false);
}
function startGame(mode: GameMode) {
  gameMode = mode;
  elapsed = 0;
  clock = new THREE.Clock();
  gameOver = false;
  started = true;
  raceCountdown = mode === 'race' ? 5 : 0;
  raceStarted = mode !== 'race';
  input.throttle = input.brake = input.left = input.right = input.ascend = input.descend = false;
  resetCar();
  if (mode === 'race') {
    createRacers();
    document.querySelector('#start-light')?.classList.remove('hidden');
    document.querySelector('#start-light-text')!.textContent = 'PREPARADOS';
  } else {
    document.querySelector('#start-light')?.classList.add('hidden');
  }
  document.querySelector('#position-label')!.textContent = mode === 'race' ? 'POSICIÓN' : 'MODO';
  document.querySelector('#position')!.textContent = mode === 'race' ? '01 / 04' : 'PRUEBA';
  document.querySelector('#lap')!.innerHTML = `1 <small>/ ${mode === 'race' ? raceLapCount : 1}</small>`;
  document.querySelector('#menu')?.classList.add('hidden');
  document.querySelector('#result')?.classList.add('hidden');
  document.querySelector('#hud')?.classList.remove('hidden');
  document.querySelector('#touch')?.classList.remove('hidden');
  document.querySelector('#hint')?.classList.remove('hidden');
}
function renderGarage() {
  document.querySelector<HTMLElement>('#money')!.textContent = `$${profile.money.toLocaleString('es-MX')}`;
  const list = document.querySelector<HTMLElement>('#car-list')!;
  list.innerHTML = vehicles.map((vehicle, index) => {
    const owned = profile.ownedVehicles.includes(index);
    const selected = profile.selectedVehicle === index;
    const action = selected ? 'ELEGIDO' : owned ? 'ELEGIR' : `$${vehicle.price.toLocaleString('es-MX')}`;
    return `<article class="car-card${selected ? ' selected' : ''}"><div><strong>${vehicle.name}</strong><span>${vehicle.maxSpeed} KM/H</span></div><button data-vehicle="${index}" ${!owned && profile.money < vehicle.price ? 'disabled' : ''}>${action}</button></article>`;
  }).join('');
  list.querySelectorAll<HTMLButtonElement>('[data-vehicle]').forEach(button => {
    button.addEventListener('click', () => {
      const index = Number(button.dataset.vehicle);
      if (!profile.ownedVehicles.includes(index)) {
        profile.money -= vehicles[index].price;
        profile.ownedVehicles.push(index);
      }
      profile.selectedVehicle = index;
      selectedVehicle = vehicles[index];
      saveProfile();
      renderGarage();
    });
  });
}
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (started) {
    if (gameMode === 'race' && !raceStarted) {
      raceCountdown -= dt;
      const lightText = document.querySelector<HTMLElement>('#start-light-text')!;
      if (raceCountdown > 1.5) {
        lightText.textContent = 'PREPARADOS';
        const lit = Math.ceil((5 - raceCountdown) * 5 / 3.5);
        document.querySelector('#light-row')!.innerHTML = Array.from({ length: 5 }, (_, i) =>
          `<i class="${i < lit ? 'lit' : ''}"></i>`
        ).join('');
      } else if (raceCountdown > 0) {
        lightText.textContent = '¡YA!';
        document.querySelector('#light-row')!.innerHTML = '<i class="green lit"></i>'.repeat(5);
      } else {
        raceStarted = true;
        document.querySelector('#start-light')?.classList.add('hidden');
        for (const racer of racers) racer.speed *= 0.92;
      }
    }
    elapsed += dt;
    if (vehicleMode === 'plane') updatePlane(dt);
    else updateCar(dt);
    const finishDistance = trackLength * (gameMode === 'race' ? raceLapCount : 1);
    if (carProgress >= finishDistance) finishGame(true);
    else if (gameMode === 'race') updateRacers(dt);
  }
  renderer.render(scene, camera);
}
function bindControls() {
  const keyMap: Record<string, keyof InputState> = {
    ArrowUp: 'throttle', w: 'throttle', ArrowDown: 'brake', s: 'brake',
    ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', q: 'ascend', e: 'descend'
  };
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'c') cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (e.key.toLowerCase() === 'f') switchVehicleMode();
    if (e.key.toLowerCase() === 'r' && started) startGame(gameMode);
    const k = keyMap[e.key] ?? keyMap[e.key.toLowerCase()];
    if (k) input[k] = true;
  });
  addEventListener('keyup', e => { const k = keyMap[e.key] ?? keyMap[e.key.toLowerCase()]; if (k) input[k] = false; });
  document.querySelectorAll<HTMLButtonElement>('[data-control]').forEach(button => {
    const key = button.dataset.control as keyof InputState;
    const set = (value: boolean) => { input[key] = value; };
    button.addEventListener('pointerdown', () => set(true));
    button.addEventListener('pointerup', () => set(false));
    button.addEventListener('pointerleave', () => set(false));
    button.addEventListener('pointercancel', () => set(false));
  });
  document.querySelector('#camera')?.addEventListener('click', () => { cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase'; });
  document.querySelector('#vehicle-mode')?.addEventListener('click', switchVehicleMode);
}
function boot() {
  addLights(); createTrack(); createEnvironment(); bindControls(); createCar(); plane = createPlane(); scene.add(plane); renderGarage();
  document.querySelector('#loading')?.classList.add('done');
  document.querySelector('#practice')?.addEventListener('click', () => startGame('practice'));
  document.querySelector('#race')?.addEventListener('click', () => startGame('race'));
  document.querySelector('#credits-button')?.addEventListener('click', () => document.querySelector('#credits')?.classList.remove('hidden'));
  document.querySelector('#close-credits')?.addEventListener('click', () => document.querySelector('#credits')?.classList.add('hidden'));
  document.querySelector('#retry')?.addEventListener('click', () => startGame(gameMode));
  document.querySelector('#back-to-menu')?.addEventListener('click', () => {
    document.querySelector('#result')?.classList.add('hidden');
    document.querySelector('#hud')?.classList.add('hidden');
    document.querySelector('#touch')?.classList.add('hidden');
    document.querySelector('#hint')?.classList.add('hidden');
    document.querySelector('#menu')?.classList.remove('hidden');
  });
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
  animate();
}
boot();
