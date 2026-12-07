import * as THREE from 'three';

const roadWidths = {
    primary: 18, primary_link: 7, secondary: 12, secondary_link: 6,
    tertiary: 8, unclassified: 6, residential: 5, living_street: 4,
    pedestrian: 4, service: 3, footway: 1.6, steps: 1.6
};

export function buildDistrict(data, toLocalPosition) {
    const group = new THREE.Group();
    const { south, west, north, east } = data.bounds;
    const southwest = toLocalPosition({ lat: south, lon: west });
    const northeast = toLocalPosition({ lat: north, lon: east });
    const center = southwest.clone().lerp(northeast, 0.5);
    const width = northeast.x - southwest.x;
    const depth = southwest.z - northeast.z;
    const edges = [
        new THREE.Plane(new THREE.Vector3(1, 0, 0), -southwest.x),
        new THREE.Plane(new THREE.Vector3(-1, 0, 0), northeast.x),
        new THREE.Plane(new THREE.Vector3(0, 0, 1), -northeast.z),
        new THREE.Plane(new THREE.Vector3(0, 0, -1), southwest.z)
    ];

    const ground = new THREE.Mesh(
        new THREE.BoxGeometry(width, 8, depth),
        new THREE.MeshStandardMaterial({ color: 0xd6dcca })
    );
    ground.position.copy(center);
    ground.position.y = -4;
    ground.receiveShadow = true;
    group.add(ground);

    function material(color) {
        return new THREE.MeshStandardMaterial({ color, clippingPlanes: edges, clipShadows: true });
    }

    function localPoints(coordinates) {
        return coordinates.map(([lon, lat]) => toLocalPosition({ lon, lat }));
    }

    function shapePoints(coordinates) {
        return localPoints(coordinates).map(point => new THREE.Vector2(point.x, -point.z));
    }

    function footprint({ coordinates, holes = [] }) {
        const shape = new THREE.Shape(shapePoints(coordinates));
        shape.holes = holes.map(hole => new THREE.Path(shapePoints(hole)));
        return shape;
    }

    const landscapeMaterials = { green: material(0x92ae83), water: material(0x78afc6) };
    for (const area of data.landscape) {
        const mesh = new THREE.Mesh(new THREE.ShapeGeometry(footprint(area)), landscapeMaterials[area.kind]);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.04;
        mesh.receiveShadow = true;
        group.add(mesh);
    }

    const pavedRoads = [];
    const paths = [];
    for (const road of data.roads) {
        const roadWidth = roadWidths[road.kind] ?? 3;
        const positions = roadWidth >= 5 ? pavedRoads : paths;
        const elevation = roadWidth >= 5 ? 0.12 : 0.08;
        const points = localPoints(road.coordinates);

        for (let index = 1; index < points.length; index++) {
            const start = points[index - 1];
            const end = points[index];
            const direction = end.clone().sub(start);
            if (direction.lengthSq() === 0) continue;
            direction.normalize().multiplyScalar(roadWidth / 2);
            const offset = new THREE.Vector3(-direction.z, 0, direction.x);
            const a = start.clone().sub(direction).add(offset);
            const b = start.clone().sub(direction).sub(offset);
            const c = end.clone().add(direction).add(offset);
            const d = end.clone().add(direction).sub(offset);
            for (const point of [a, c, b, b, c, d]) {
                positions.push(point.x, elevation, point.z);
            }
        }
    }

    for (const [positions, color] of [[pavedRoads, 0x7d8d91], [paths, 0xc1bcae]]) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.computeVertexNormals();
        const surface = material(color);
        surface.side = THREE.DoubleSide;
        const mesh = new THREE.Mesh(geometry, surface);
        mesh.receiveShadow = true;
        group.add(mesh);
    }

    const roof = material(0xeae3d5);
    const walls = [material(0xc7bba9), material(0xb5bbc0), material(0xbeb4a8)];
    const buildings = data.buildings.map((building, index) => {
        const geometry = new THREE.ExtrudeGeometry(footprint(building), {
            depth: building.height, bevelEnabled: false
        });
        const mesh = new THREE.Mesh(geometry, [roof, walls[index % walls.length]]);
        mesh.rotation.x = -Math.PI / 2;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    });

    group.updateMatrixWorld(true);
    const roofRay = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    return {
        group,
        center,
        radius: Math.hypot(width, depth) / 2,
        contains({ x, z }) {
            return x >= southwest.x && x <= northeast.x && z >= northeast.z && z <= southwest.z;
        },
        groundOrRoofHeight({ x, z }) {
            roofRay.ray.origin.set(x, 1000, z);
            return roofRay.intersectObjects(buildings, false)[0]?.point.y ?? 0;
        }
    };
}
