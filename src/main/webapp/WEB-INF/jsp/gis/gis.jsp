<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>

<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css">

<link rel="stylesheet" href="/css/gis/gis.css">

<section class="container mt-4">
    <p>GIS</p>
    <a href="<c:url value='/gis3d/maplibre.html'/>">판매처 입체 지도</a>

    <button type="button" id="btn-nearby">
        Search
    </button>

    <div class="div-input-coordi">
        <label for="nn-count">검색 개수</label>
        <input type="number" id="nn-count" min="1" step="1" value="5">
    </div>

    <div id='map' class="div-map-container" style="height: 600px;">
    </div>

</section>


<script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"></script>

<script src="/js/gis/gis.js"></script>
