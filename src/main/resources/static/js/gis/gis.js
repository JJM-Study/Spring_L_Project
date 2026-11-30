//const lon = document.getElementById('lon').valueAsNumber;
//const lat = document.getElementById('lat').valueAsNumber;

// 서울 중구 기준 TEST
const lat = 37.5636;
const lon = 126.9976;

const map = L.map('map');
const markers = L.layerGroup();


const btnNearby = document.getElementById('btn-nearby');


btnNearby.addEventListener("click", ()=> {
    leafletFlow(lat, lon, 19);
})

async function nearby() {

    const k = document.getElementById('nn-count').valueAsNumber;

    const response = await fetch("/gis/nearby", {
        method:"POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify ({
            k : k,
            lon : lon,
            lat : lat
        })
    });

    const data = await response.json();

    if (!response.ok) {
        console.log("HTTP 응답 코드:", response.status);
        console.log("에러 내용 : ", data);
        throw new Error("공간 검색 실패");
    }

    console.log(data);

    return data;
}

// 내 위치 주변 nearby 마커
function renderMakers(data, markers) {

    data.nearby_nodes.forEach(node => {
        L.marker([node.lat, node.lon])
        .addTo(markers);

    });

}


// 내 위치 마커
function renderMyMarker(lat, lon, markers) {
    console.log("renderMyMaker check : ", lat);
    try {


        // 내 위치는 render maker에 포함시킬까, 어떻게 할까 고민.
        // 내 위치 먼저 display (메소드1) -> nearby(메소드2) -> nearbyMaker(메소드3)

        const meMaker = L.marker([lat, lon]);

//        meMaker.addTo(map);
        meMaker.addTo(markers);


    } catch (e) {
        console.error(e);
    }

}


// leaf
async function leafletFlow(lat, lon, zoom) {

    map.setView([lat, lon], zoom);

    markers.clearLayers();

    markers.addTo(map);



    const titleLayer = new L.TileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
        maxZoom : 19,
        attribution : '&copy; Spatial Engine'
    });

    titleLayer.addTo(map);

    renderMyMarker(lat, lon, markers);

    const data = await nearby();

    renderMakers(data, markers);



}

leafletFlow(lat, lon, 19);