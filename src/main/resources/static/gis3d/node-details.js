const panel = document.querySelector('#node-details');
const summary = document.querySelector('#node-summary');
const list = document.querySelector('#node-shops');
const mapLink = document.querySelector('#node-map');

export function showNodeDetails(node) {
    panel.hidden = !node;
    list.replaceChildren();
    if (!node) return;

    const shops = node.shop_info ?? [];
    const { lat, lon } = node;
    const fields = [`노드 ${node.node_id}`, `위도 ${lat.toFixed(6)}, 경도 ${lon.toFixed(6)}`];
    const mapUrl = new URL('https://www.openstreetmap.org/');
    mapUrl.search = new URLSearchParams({ mlat: lat, mlon: lon });
    mapUrl.hash = `map=19/${lat}/${lon}`;
    mapLink.href = mapUrl.href;
    if (Number.isFinite(node.distance)) fields.push(`검색 중심에서 ${node.distance.toFixed(2)} km`);
    fields.push(shops.length ? `판매처 ${shops.length}곳` : '연결된 판매처 정보가 없습니다.');
    summary.textContent = fields.join(' · ');
    for (const shop of shops) {
        const row = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = shop.shop_name || '이름 미등록';
        const address = document.createElement('div');
        address.textContent = shop.road_address || '주소 미등록';
        row.append(name, address);
        if (shop.location_id != null) row.append(`판매처 ID ${shop.location_id}`);
        list.append(row);
    }
}
