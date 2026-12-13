import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

// ---------- Scene setup ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 40, 120);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 1.6, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// ---------- Lights ----------
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.7);
scene.add(hemi);

const dir = new THREE.DirectionalLight(0xffffff, 1.1);
dir.position.set(30, 50, 20);
dir.castShadow = true;
dir.shadow.mapSize.set(2048, 2048);
dir.shadow.camera.near = 1;
dir.shadow.camera.far = 120;
dir.shadow.camera.left = -50;
dir.shadow.camera.right = 50;
dir.shadow.camera.top = 50;
dir.shadow.camera.bottom = -50;
scene.add(dir);

// ---------- Ground ----------
const groundGeo = new THREE.PlaneGeometry(200, 200);
const groundMat = new THREE.MeshStandardMaterial({ color: 0x3a7d44, roughness: 0.9, metalness: 0.05 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ---------- Simple cover / map objects ----------
const boxMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.7 });
const boxes = [];

function addBox(x, z, w = 3, h = 2.5, d = 3) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, boxMat);
  mesh.position.set(x, h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  boxes.push(mesh);
  return mesh;
}

// Create a few cover pieces
addBox(-8, -6);
addBox(10, -4, 4, 1.5, 2);
addBox(-3, 12, 5, 3, 2);
addBox(15, 8, 2, 4, 2);
addBox(-15, 5, 3, 2, 6);
addBox(5, -15, 6, 1.8, 3);

// ---------- Player (simple capsule-like body) ----------
const player = new THREE.Group();
scene.add(player);

const bodyGeo = new THREE.CapsuleGeometry(0.35, 0.9, 4, 8);
const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2266cc });
const body = new THREE.Mesh(bodyGeo, bodyMat);
body.position.y = 0.9;
body.castShadow = true;
player.add(body);

// Simple “gun” visual
const gunGeo = new THREE.BoxGeometry(0.08, 0.08, 0.5);
const gunMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
const gun = new THREE.Mesh(gunGeo, gunMat);
gun.position.set(0.25, 1.1, -0.3);
player.add(gun);

// ---------- Controls ----------
const controls = new PointerLockControls(camera, document.body);
const blocker = document.getElementById('blocker');
const hitsEl = document.getElementById('hits');

blocker.addEventListener('click', () => controls.lock());
controls.addEventListener('lock', () => blocker.classList.add('hidden'));
controls.addEventListener('unlock', () => blocker.classList.remove('hidden'));

const keys = { w: false, a: false, s: false, d: false, space: false };
document.addEventListener('keydown', (e) => {
  const k = e.code.toLowerCase();
  if (k === 'keyw') keys.w = true;
  if (k === 'keya') keys.a = true;
  if (k === 'keys') keys.s = true;
  if (k === 'keyd') keys.d = true;
  if (k === 'space') keys.space = true;
});
document.addEventListener('keyup', (e) => {
  const k = e.code.toLowerCase();
  if (k === 'keyw') keys.w = false;
  if (k === 'keya') keys.a = false;
  if (k === 'keys') keys.s = false;
  if (k === 'keyd') keys.d = false;
  if (k === 'space') keys.space = false;
});

// ---------- Movement state ----------
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
let canJump = false;
const playerHeight = 1.6;
const moveSpeed = 12;
const jumpStrength = 10;
const gravity = 28;

// Keep camera behind player (third-person-ish offset)
const cameraOffset = new THREE.Vector3(0, 1.8, 4);

// ---------- Shooting ----------
let hits = 0;
const raycaster = new THREE.Raycaster();
const shootCooldown = 0.25;
let lastShot = 0;

document.addEventListener('mousedown', (e) => {
  if (!controls.isLocked || e.button !== 0) return;
  const now = performance.now() / 1000;
  if (now - lastShot < shootCooldown) return;
  lastShot = now;

  // Shoot from camera center
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const intersects = raycaster.intersectObjects(boxes);

  if (intersects.length > 0) {
    hits++;
    hitsEl.textContent = hits;

    // Simple visual feedback – flash the hit box
    const hit = intersects[0].object;
    const original = hit.material.color.clone();
    hit.material.color.set(0xff3333);
    setTimeout(() => hit.material.color.copy(original), 120);
  }
});

// ---------- Resize ----------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Animation loop ----------
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);

  if (controls.isLocked) {
    // Horizontal movement
    velocity.x -= velocity.x * 8.0 * delta;
    velocity.z -= velocity.z * 8.0 * delta;

    direction.z = Number(keys.w) - Number(keys.s);
    direction.x = Number(keys.d) - Number(keys.a);
    direction.normalize();

    if (keys.w || keys.s) velocity.z -= direction.z * moveSpeed * delta;
    if (keys.a || keys.d) velocity.x -= direction.x * moveSpeed * delta;

    controls.moveRight(-velocity.x * delta);
    controls.moveForward(-velocity.z * delta);

    // Gravity + jump
    velocity.y -= gravity * delta;
    controls.getObject().position.y += velocity.y * delta;

    if (controls.getObject().position.y < playerHeight) {
      velocity.y = 0;
      controls.getObject().position.y = playerHeight;
      canJump = true;
    }

    if (keys.space && canJump) {
      velocity.y = jumpStrength;
      canJump = false;
    }

    // Sync player body to camera position (simple third-person follow)
    const camPos = controls.getObject().position;
    player.position.set(camPos.x, 0, camPos.z);

    // Face the direction the camera is looking (yaw only)
    const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    player.rotation.y = euler.y;
  }

  renderer.render(scene, camera);
}

animate();
