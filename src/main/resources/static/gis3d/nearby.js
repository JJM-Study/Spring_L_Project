export const origin = { lat: 37.5636, lon: 126.9976 };

export async function fetchNearby() {
    const response = await fetch('../gis/nearby', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...origin, k: 5 })
    });
    if (!response.ok) throw new Error('상점 조회 실패 (HTTP ' + response.status + ')');
    const { nearby_nodes } = await response.json();
    return (nearby_nodes ?? []).filter(node => Number.isFinite(node.lat) && Number.isFinite(node.lon));
}
