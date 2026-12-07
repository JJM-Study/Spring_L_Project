import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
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
let debugView;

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
    debugView?.updateHelpers();
    renderer.render(scene, camera);
    debugView?.updateMetrics();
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

function frameGeometry(radius) {
    const vertical = THREE.MathUtils.degToRad(camera.fov / 2);
    const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
    const distance = radius * 1.08 / Math.sin(Math.min(vertical, horizontal));
    return { vertical, horizontal, distance };
}

function frameView(center, radius) {
    const { distance } = frameGeometry(radius);
    controls.target.copy(center);
    camera.position.set(0.28, 1.16, 0.86).normalize().multiplyScalar(distance).add(center);
    controls.minDistance = 7;
    controls.maxDistance = distance * 4;
    debugView?.setFrame(center, radius);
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
debugView = createDebugView();
showView(Boolean(district) && outsideCount === 0);

function createDebugView() {
    const panel = document.createElement('div');
    Object.assign(panel.style, {
        position: 'absolute', top: '8px', right: '8px', zIndex: '1',
        maxWidth: 'calc(100% - 16px)', maxHeight: 'calc(100% - 16px)', overflow: 'auto'
    });
    view.appendChild(panel);
    const gui = new GUI({ title: 'Three.js 실험실', container: panel, width: 290 });

    const originAxes = new THREE.AxesHelper(100);
    const targetAxes = new THREE.AxesHelper(35);
    const radiusSphere = new THREE.Mesh(
        new THREE.SphereGeometry(1, 24, 16),
        new THREE.MeshBasicMaterial({ color: 0x2871ae, wireframe: true, transparent: true, opacity: 0.3, depthWrite: false })
    );
    const lightHelper = new THREE.DirectionalLightHelper(sun, 30);
    const helpers = [originAxes, targetAxes, radiusSphere, lightHelper];
    for (const helper of helpers) helper.visible = false;
    scene.add(...helpers);

    const center = new THREE.Vector3();
    const frame = { radius: 50 };
    const actions = {
        applyFrame() {
            frameView(center, frame.radius);
            render();
        },
        loadExample() {
            center.set(3, 0, -5);
            frame.radius = 50;
            actions.applyFrame();
        },
        resetView() {
            camera.fov = 42;
            showView(Boolean(district?.group.visible));
        }
    };

    const frameFolder = gui.addFolder('frameView() 입력값 (m)');
    for (const axis of ['x', 'y', 'z']) {
        frameFolder.add(center, axis).name(`center.${axis}`).listen().onChange(render);
    }
    frameFolder.add(frame, 'radius').min(1).listen().onChange(render);
    frameFolder.add(actions, 'applyFrame').name('frameView() 실행');
    frameFolder.add(actions, 'loadExample').name('예제 (3, 0, -5), 50 m');
    frameFolder.add(actions, 'resetView').name('현재 보기 기본 카메라 복원');

    function updateCamera() {
        if (!controls.update()) render();
    }

    const cameraFolder = gui.addFolder('카메라와 OrbitControls').close();
    for (const axis of ['x', 'y', 'z']) {
        cameraFolder.add(camera.position, axis).name(`position.${axis}`).listen().onChange(updateCamera);
        cameraFolder.add(controls.target, axis).name(`target.${axis}`).listen().onChange(updateCamera);
    }
    cameraFolder.add(camera, 'fov', 10, 120, 1).name('세로 시야각 (°)').listen().onChange(() => {
        camera.updateProjectionMatrix();
        render();
    });

    const helpersFolder = gui.addFolder('공간 시각화').close();
    helpersFolder.add(originAxes, 'visible').name('원점 XYZ 축').onChange(render);
    helpersFolder.add(targetAxes, 'visible').name('카메라 target 축').onChange(render);
    helpersFolder.add(radiusSphere, 'visible').name('frameView 입력 반지름 구').onChange(render);
    helpersFolder.add(lightHelper, 'visible').name('조명 방향').onChange(render);
    if (district) {
        const buildingMaterials = new Set();
        district.group.traverse(object => {
            if (object.geometry?.type !== 'ExtrudeGeometry') return;
            for (const material of [object.material].flat()) buildingMaterials.add(material);
        });
        helpersFolder.add({ wireframe: false }, 'wireframe').name('건물 와이어프레임').onChange(enabled => {
            for (const material of buildingMaterials) material.wireframe = enabled;
            render();
        });
    }

    function updateLighting() {
        sun.shadow.needsUpdate = true;
        render();
    }

    const lightFolder = gui.addFolder('DirectionalLight').close();
    for (const axis of ['x', 'y', 'z']) {
        lightFolder.add(sun.position, axis).name(`position.${axis}`).listen().onChange(updateLighting);
    }
    lightFolder.add(sun, 'intensity', 0, 6, 0.1).name('밝기').onChange(render);
    lightFolder.add(sun, 'castShadow').name('그림자').listen().onChange(updateLighting);

    const metrics = {
        verticalHalfFov: '', horizontalHalfFov: '', framingDistance: '', targetDistance: '', calls: 0, triangles: 0
    };
    const metricsFolder = gui.addFolder('계산 결과 및 렌더링 지표').close();
    metricsFolder.add(metrics, 'verticalHalfFov').name('세로 반시야각 (°)').listen().disable();
    metricsFolder.add(metrics, 'horizontalHalfFov').name('가로 반시야각 (°)').listen().disable();
    metricsFolder.add(metrics, 'framingDistance').name('입력값 기준 거리 (m)').listen().disable();
    metricsFolder.add(metrics, 'targetDistance').name('실제 target 거리 (m)').listen().disable();
    metricsFolder.add(metrics, 'calls').name('Draw calls').listen().disable();
    metricsFolder.add(metrics, 'triangles').name('Triangles').listen().disable();

    return {
        setFrame(nextCenter, radius) {
            center.copy(nextCenter);
            frame.radius = radius;
        },
        updateHelpers() {
            targetAxes.position.copy(controls.target);
            radiusSphere.position.copy(center);
            radiusSphere.scale.setScalar(frame.radius);
            if (lightHelper.visible) lightHelper.update();
        },
        updateMetrics() {
            const { vertical, horizontal, distance } = frameGeometry(frame.radius);
            metrics.verticalHalfFov = THREE.MathUtils.radToDeg(vertical).toFixed(2);
            metrics.horizontalHalfFov = THREE.MathUtils.radToDeg(horizontal).toFixed(2);
            metrics.framingDistance = distance.toFixed(2);
            metrics.targetDistance = camera.position.distanceTo(controls.target).toFixed(2);
            metrics.calls = renderer.info.render.calls;
            metrics.triangles = renderer.info.render.triangles;
        }
    };
}

window.debug = {
    THREE,
    scene,
    camera,
    controls,
    district,
    markers,
    renderer,
    sun,
    frameView,
    render
};
