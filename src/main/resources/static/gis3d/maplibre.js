import { fetchNearby, origin } from './nearby.js';
import { showNodeDetails } from './node-details.js';

const results = document.querySelector('#results');
const status = document.querySelector('#status');
const mapStatus = document.querySelector('#map-status');
const overview = document.querySelector('#overview');
const tilt = document.querySelector('#tilt');
const entries = [];
let map;

function setMapMessage(message) {
    mapStatus.textContent = message;
    mapStatus.hidden = !message;
}

function select(entry) {
    for (const item of entries) {
        item.button.setAttribute('aria-pressed', String(item === entry));
        item.pin?.setAttribute('aria-pressed', String(item === entry));
    }
    showNodeDetails(entry?.node);
    if (entry) {
        document.querySelector('aside').scrollTop = 0;
        map?.flyTo({ center: [entry.node.lon, entry.node.lat], zoom: 17, pitch: 55, duration: 950 });
    }
}

function showAll() {
    select(null);
    if (!map || !entries.length) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const { node } of entries) bounds.extend([node.lon, node.lat]);
    map.fitBounds(bounds, { padding: 58, maxZoom: 15, pitch: 0, bearing: 0, duration: 500 });
}

function addLocation(node) {
    const shops = node.shop_info ?? [];
    const firstName = shops[0]?.shop_name || `위치 ${node.node_id}`;
    const label = shops.length > 1 ? `${firstName} 외 ${shops.length - 1}곳` : firstName;
    const button = document.createElement('button');
    const name = document.createElement('strong');
    name.textContent = label;
    const address = document.createElement('small');
    address.textContent = shops[0]?.road_address || `${node.lat.toFixed(5)}, ${node.lon.toFixed(5)}`;
    button.append(name, address);
    const row = document.createElement('li');
    row.append(button);
    results.append(row);
    const entry = { node, button };
    entries.push(entry);
    button.addEventListener('click', () => select(entry));
    if (map) {
        const pin = document.createElement('button');
        pin.className = 'shop-pin';
        pin.setAttribute('aria-label', label + ' 지도 핀');
        pin.title = label;
        pin.addEventListener('click', () => select(entry));
        new maplibregl.Marker({ element: pin }).setLngLat([node.lon, node.lat]).addTo(map);
        entry.pin = pin;
    }
}

function initMap() {
    map = new maplibregl.Map({
        container: 'map',
        style: 'https://tiles.openfreemap.org/styles/liberty',
        center: [origin.lon, origin.lat],
        zoom: 12,
        attributionControl: { compact: true },
        maxPitch : 85
    });
    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    map.on('error', () => setMapMessage('배경지도 일부를 불러오지 못했습니다.'));
    map.on('idle', () => { if (map.isStyleLoaded()) setMapMessage(''); });
    map.on('pitch', () => tilt.setAttribute('aria-pressed', String(map.getPitch() > 1)));
    tilt.disabled = false;
    tilt.addEventListener('click', () => {
        map.easeTo({ pitch: map.getPitch() > 1 ? 0 : 55, duration: 450 });
    });
}

try {
    initMap();
} catch (error) {
    setMapMessage('지도를 열 수 없습니다. 지도 연결과 WebGL 지원 여부를 확인하세요.');
    console.error(error);
}

overview.addEventListener('click', showAll);
try {
    const nodes = await fetchNearby();
    nodes.forEach(addLocation);
    status.textContent = nodes.length ? `검색된 위치 ${nodes.length}곳 · 선택하면 주변이 확대됩니다.` : '검색된 판매처가 없습니다.';
    overview.disabled = !nodes.length;
    showAll();
} catch (error) {
    status.textContent = error.message;
}
