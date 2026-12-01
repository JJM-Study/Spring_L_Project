//const lon = document.getElementById('lon').valueAsNumber;
//const lat = document.getElementById('lat').valueAsNumber;

// 서울 중구 기준 TEST
const lat = 37.5636;
const lon = 126.9976;

const map = L.map('map');
const markers = L.layerGroup();


const btnNearby = document.getElementById('btn-nearby');
let selectedMarker;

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
function renderNearbyMakers(data, markers) {


    data.nearby_nodes.forEach(node => {

        selectedMarker = null;

        const marker = L.marker([node.lat, node.lon]);

        marker.addTo(markers);

        marker.getElement().classList.add('nearby-marker');

        const content = document.createElement('div');

        content.style.whiteSpace = 'pre';

        content.textContent = `${node.shop_info[0]?.shop_name}\n${node.distance.toFixed(2)} km`;

        marker.bindTooltip(content);


        marker.bindPopup(content.cloneNode(true), {
               closeOnClick : false,
               autoClose: true
        });



        marker.on('popupopen',() => {
        // 클릭 시에 목적지에 대한 distance 보이게 하고, 줌인 하고.
        // nearby_locations -> distance_km
        // Digital E-commerce에서 nearby 반환 시 external_id에 맞춰서 위치 기타 정보 가져오게 하고.

            marker.unbindTooltip();

            marker.getElement().classList.add('selected-marker');


            selectedMarker = marker;
//            marker.bindPopup(content.cloneNode(true));
//
//                    console.log("selectedMarker :", selectedMarker);


        });

        marker.on('popupclose', () => {

        selectedMarker.getElement().classList.remove('selected-marker');

        marker.bindTooltip(content);

        if (selectedMarker == marker) {
                selectedMarker = null;
        }
    })

//        marker.on('dbClick',() => {
////             map.setView(marker.getLatLng(), 30);
//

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

//    myIcon = L.icon({
//        iconUri: '',
//
//    })

    map.setView([lat, lon], zoom);

    markers.clearLayers();

    markers.addTo(map);



    const titleLayer = new L.TileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
        maxNativeZoom: 19,
        maxZoom : 30,
        attribution : '&copy; Spatial Engine'
    });

    titleLayer.addTo(map);

    renderMyMarker(lat, lon, markers);

    const data = await nearby();

    renderNearbyMakers(data, markers);



}

leafletFlow(lat, lon, 19);