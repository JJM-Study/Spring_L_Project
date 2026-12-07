import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildDistrict } from './district.js';
import { showNodeDetails } from './node-details.js';

import { origin, fetchNearby } from './nearby.js';
const view = document.querySelector('#view');
const status = document.querySelector('#status');
const districtButton = document.querySelector('#district');
const overviewButton = document.querySelector('#overview');
const credit = document.querySelector('#district-credit');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe6ece5);
const camera = new THREE.PerspectiveCamera(42, 1, 2, 100000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.localClippingEnabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const canvas = renderer.domElement;
view.appendChild(canvas);

const controls = new OrbitControls(camera, canvas);
controls.maxPolarAngle = Math.PI / 2 - 0.08;
scene.add(new THREE.HemisphereLight(0xffffff, 0xa6aea0, 2));
const sun = new THREE.DirectionalLight(0xfff4df, 2.2);
sun.position.set(-320, 520, 270);
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.autoUpdate = false;
sun.shadow.normalBias = 0.45;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 1400;
sun.shadow.camera.left = sun.shadow.camera.bottom = -460;
sun.shadow.camera.right = sun.shadow.camera.top = 460;
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, sun.target);

// Local plane in meters, with east along +X and north along -Z.
function toLocalPosition(node) {
    const radians = Math.PI / 180;
    const metersPerDegree = 6371000 * radians;
    const east = (node.lon - origin.lon) * metersPerDegree * Math.cos(origin.lat * radians);
    const north = (node.lat - origin.lat) * metersPerDegree;
    return new THREE.Vector3(east, 0, -north);
}

async function loadDistrict() {
    const response = await fetch(new URL('./dongdaemun.json', import.meta.url));
    if (!response.ok) throw new Error('동대문 모형을 불러올 수 없습니다.');
    return buildDistrict(await response.json(), toLocalPosition);
}

function render() {
    renderer.render(scene, camera);
}

function resize() {
    const { width, height } = view.getBoundingClientRect();
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
}

const pinMaterial = new THREE.MeshStandardMaterial({ color: 0xd25529 });
const selectedMaterial = new THREE.MeshStandardMaterial({ color: 0xd25529, emissive: 0x9b2c05 });
const stemMaterial = new THREE.MeshStandardMaterial({ color: 0x98503a });
const pinGeometry = new THREE.SphereGeometry(0.82, 20, 12);
const stemGeometry = new THREE.CylinderGeometry(0.18, 0.25, 1.9, 10);

function createMarker(node) {
    const pin = new THREE.Mesh(pinGeometry, pinMaterial);
    pin.position.y = 1.9;
    const stem = new THREE.Mesh(stemGeometry, stemMaterial);
    stem.position.y = 0.95;
    const marker = new THREE.Group();
    marker.add(stem, pin);
    scene.add(marker);
    return { node, marker, pin, position: toLocalPosition(node) };
}

function frameView(center, radius) {
    const vertical = THREE.MathUtils.degToRad(camera.fov / 2);
    const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
    const distance = radius * 1.08 / Math.sin(Math.min(vertical, horizontal));
    controls.target.copy(center);
    camera.position.set(0.28, 1.16, 0.86).normalize().multiplyScalar(distance).add(center);
    controls.minDistance = 7;
    controls.maxDistance = distance * 4;
    controls.update();
}

controls.addEventListener('change', render);
new ResizeObserver(resize).observe(view);
resize();

const [districtResult, nearbyResult] = await Promise.allSettled([loadDistrict(), fetchNearby()]);
const district = districtResult.status === 'fulfilled' ? districtResult.value : null;
const markers = nearbyResult.status === 'fulfilled' ? nearbyResult.value.map(createMarker) : [];
const districtMarkers = district ? markers.filter(({ position }) => district.contains(position)) : [];
const outsideCount = markers.length - districtMarkers.length;
const overviewRadius = Math.max(50, ...markers.map(({ position }) => position.length()));
const overview = new THREE.Group();
const searchCenter = new THREE.Mesh(
    new THREE.SphereGeometry(overviewRadius * 0.013),
    new THREE.MeshStandardMaterial({ color: 0x2866a1 })
);
searchCenter.position.y = overviewRadius * 0.013;
overview.add(searchCenter, new THREE.GridHelper(overviewRadius * 2.3, 24, 0x8bafa5, 0xc4d3cb));
scene.add(overview);
if (district) scene.add(district.group);

let visibleMarkers = [];
let selection;

function selectMarker(item) {
    if (selection) selection.pin.material = pinMaterial;
    selection = item;
    showNodeDetails(item?.node);
    if (item) item.pin.material = selectedMaterial;
    render();
}

document.querySelector('#close-node').addEventListener('click', () => selectMarker(null));

function showView(showDistrict) {
    selectMarker(null);
    overview.visible = !showDistrict;
    if (district) district.group.visible = showDistrict;
    sun.castShadow = showDistrict;
    districtButton.setAttribute('aria-pressed', String(showDistrict));
    overviewButton.setAttribute('aria-pressed', String(!showDistrict));
    credit.hidden = !showDistrict;

    visibleMarkers = showDistrict ? districtMarkers : markers;
    for (const item of markers) {
        const { marker, position } = item;
        marker.visible = !showDistrict || district.contains(position);
        marker.position.copy(position);
        marker.position.y = showDistrict && marker.visible ? district.groundOrRoofHeight(position) : 0;
        marker.scale.setScalar(showDistrict ? 8 : overviewRadius * 0.016);
    }
    resize();
    if (showDistrict) {
        sun.target.position.copy(district.center);
        sun.position.copy(district.center).add(new THREE.Vector3(-320, 520, 270));
        sun.shadow.needsUpdate = true;
        frameView(district.center, district.radius);
    } else {
        frameView(new THREE.Vector3(), overviewRadius);
    }
    if (nearbyResult.status === 'rejected') {
        status.textContent = nearbyResult.reason.message;
    } else if (!district) {
        status.textContent = `동대문 모형을 불러오지 못했습니다. · 검색된 위치 ${markers.length}곳`;
    } else if (showDistrict) {
        status.textContent = `동대문 모형 범위 안 ${districtMarkers.length}곳 · 범위 밖 ${outsideCount}곳`;
    } else {
        status.textContent = `검색된 위치 ${markers.length}곳 · 동대문 모형 범위 안 ${districtMarkers.length}곳`;
    }
    render();
}

const raycaster = new THREE.Raycaster();
let press;
canvas.addEventListener('pointerdown', event => {
    press = { x: event.clientX, y: event.clientY };
});
canvas.addEventListener('click', event => {
    if (!press || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) return;
    const bounds = canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
        (event.clientX - bounds.left) / bounds.width * 2 - 1,
        1 - (event.clientY - bounds.top) / bounds.height * 2
    );
    raycaster.setFromCamera(pointer, camera);
    const [hit] = raycaster.intersectObjects(visibleMarkers.map(({ marker }) => marker), true);
    selectMarker(hit && visibleMarkers.find(({ marker }) => marker === hit.object.parent));
});

districtButton.disabled = !district;
overviewButton.disabled = false;
if (nearbyResult.status === 'fulfilled') {
    districtButton.textContent = `동대문 모형 (${districtMarkers.length})`;
    overviewButton.textContent = `검색 결과 전체 (${markers.length})`;
}
districtButton.addEventListener('click', () => showView(true));
overviewButton.addEventListener('click', () => showView(false));
showView(Boolean(district) && outsideCount === 0);


window.debug = {
    THREE,
    camera

}
