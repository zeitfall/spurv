import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSphereGeometry } from './create-sphere-geometry.ts';
import { getGeometryIndexArray } from './geometry-index-arrays.ts';
import { VertexAttributeName } from './vertex-attribute-name.ts';

import {
    assertClose,
    assertArrayClose,
    readVertexVectors,
    readTriangles,
    computeFaceNormal,
} from '../testing/index.ts';

const FLOAT32_TOLERANCE = 1e-6;

const INVALID_RADII = Object.freeze([0, -1, Infinity, -Infinity, NaN]);
const INVALID_LONGITUDE_SEGMENT_COUNTS = Object.freeze([2, 0, -3, 3.5, Infinity, NaN]);
const INVALID_LATITUDE_SEGMENT_COUNTS = Object.freeze([1, 0, -2, 2.5, Infinity, NaN]);

function computeVolume(radius: number, longitudeSegmentCount: number, latitudeSegmentCount: number) {
    const geometry = createSphereGeometry(radius, longitudeSegmentCount, latitudeSegmentCount);

    let volume = 0;

    for (const triangle of readTriangles(geometry, VertexAttributeName.POSITION)) {
        volume += computeFaceNormal(triangle).dot(triangle[0]) / 6;
    }

    return volume;
}

describe('createSphereGeometry()', () => {
    it('places every vertex at the distance of the radius from the origin', () => {
        for (const position of readVertexVectors(createSphereGeometry(2, 32, 16), VertexAttributeName.POSITION)) {
            assertClose(position.length, 2, FLOAT32_TOLERANCE);
        }
    });

    it('gives every vertex the normal of unit length that points away from the origin', () => {
        const geometry = createSphereGeometry(2, 32, 16);
        const positions = readVertexVectors(geometry, VertexAttributeName.POSITION);

        for (const [index, { x, y, z }] of readVertexVectors(geometry, VertexAttributeName.NORMAL).entries()) {
            const position = positions[index];

            assertArrayClose([x, y, z], [position.x / 2, position.y / 2, position.z / 2], FLOAT32_TOLERANCE);
        }
    });

    it('divides the turn around the Y axis and the turn from pole to pole into the given numbers of segments', () => {
        const positions = readVertexVectors(createSphereGeometry(1, 5, 3), VertexAttributeName.POSITION);

        const heights = positions.map(({ y }) => y);

        assertArrayClose(heights, [
            1, 1, 1, 1, 1, 1,
            0.5, 0.5, 0.5, 0.5, 0.5, 0.5,
            -0.5, -0.5, -0.5, -0.5, -0.5, -0.5,
            -1, -1, -1, -1, -1, -1,
        ], FLOAT32_TOLERANCE);
    });

    it('turns the front face of every triangle away from the origin', () => {
        for (const triangle of readTriangles(createSphereGeometry(2, 32, 16), VertexAttributeName.POSITION)) {
            assert.ok(computeFaceNormal(triangle).dot(triangle[0]) > 0);
        }
    });

    it('creates an octahedron from four segments around the Y axis and two segments from pole to pole', () => {
        assert.equal(createSphereGeometry(3, 4, 2).indexCount, 24);
        assertClose(computeVolume(3, 4, 2), 36, 1e-4);
    });

    it('encloses almost the volume of a sphere', () => {
        assertClose(computeVolume(1, 32, 16), 4 / 3 * Math.PI, 0.1);
    });

    it('accepts the smallest numbers of segments', () => {
        assert.equal(createSphereGeometry(1, 3, 2).indexCount, 18);
    });

    it('begins and ends each row between the poles at -Z', () => {
        const positions = readVertexVectors(createSphereGeometry(1, 4, 2), VertexAttributeName.POSITION);

        for (const { x, y, z } of [positions[5], positions[9]]) {
            assertArrayClose([x, y, z], [0, 0, -1], FLOAT32_TOLERANCE);
        }
    });

    it('shows the image once around the Y axis with its center toward +Z', () => {
        const geometry = createSphereGeometry(1, 4, 2);
        const positions = readVertexVectors(geometry, VertexAttributeName.POSITION);
        const textureCoordinates = readVertexVectors(geometry, VertexAttributeName.UV);

        const equatorVertices = positions.slice(5, 10).map(({ x, z }, index) => {
            const { x: u, y: v } = textureCoordinates[5 + index];

            return [x, z, u, v];
        });

        assertArrayClose(equatorVertices.flat(), [
            0, -1, 0, 0.5,
            -1, 0, 0.25, 0.5,
            0, 1, 0.5, 0.5,
            1, 0, 0.75, 0.5,
            0, -1, 1, 0.5,
        ], FLOAT32_TOLERANCE);
    });

    it('places the top edge of the image at the pole +Y and the bottom edge at the pole -Y', () => {
        const geometry = createSphereGeometry(1, 5, 3);
        const textureCoordinates = readVertexVectors(geometry, VertexAttributeName.UV);

        for (const [index, { y }] of readVertexVectors(geometry, VertexAttributeName.POSITION).entries()) {
            if (Math.abs(y) === 1) {
                assert.equal(textureCoordinates[index].y, y === 1 ? 0 : 1);
            }
        }
    });

    it('gives the vertex of each triangle at a pole the U coordinate of the center of the triangle', () => {
        const geometry = createSphereGeometry(1, 5, 3);
        const textureCoordinateTriangles = readTriangles(geometry, VertexAttributeName.UV);

        let poleTriangleCount = 0;

        for (const [index, triangle] of readTriangles(geometry, VertexAttributeName.POSITION).entries()) {
            const poleVertexIndex = triangle.findIndex(({ y }) => Math.abs(y) === 1);

            if (poleVertexIndex === -1) {
                continue;
            }

            const [poleVertex] = textureCoordinateTriangles[index].splice(poleVertexIndex, 1);
            const [vertexA, vertexB] = textureCoordinateTriangles[index];

            assertClose(poleVertex.x, (vertexA.x + vertexB.x) / 2, FLOAT32_TOLERANCE);
            poleTriangleCount++;
        }

        assert.equal(poleTriangleCount, 10);
    });

    it('gives the vertex of a pole that belongs to no triangle the U coordinate 1 at +Y and 0 at -Y', () => {
        const textureCoordinates = readVertexVectors(createSphereGeometry(1, 4, 2), VertexAttributeName.UV);

        assert.equal(textureCoordinates[4].x, 1);
        assert.equal(textureCoordinates[10].x, 0);
    });

    it('never mirrors an image on the front face of a triangle', () => {
        for (const triangle of readTriangles(createSphereGeometry(2, 32, 16), VertexAttributeName.UV)) {
            assert.ok(computeFaceNormal(triangle).z < 0);
        }
    });

    it('stores the indices of at most 65536 vertices in 16 bits', () => {
        const geometry = createSphereGeometry(1, 255, 255);

        assert.equal(geometry.vertexCount, 65536);
        assert.ok(getGeometryIndexArray(geometry) instanceof Uint16Array);
    });

    it('stores the indices of more than 65536 vertices in 32 bits', () => {
        const geometry = createSphereGeometry(1, 256, 255);

        assert.equal(geometry.vertexCount, 65792);
        assert.ok(getGeometryIndexArray(geometry) instanceof Uint32Array);
    });

    it('throws for a radius that is not positive and finite', () => {
        for (const radius of INVALID_RADII) {
            assert.throws(() => createSphereGeometry(radius, 32, 16), {
                name: 'RangeError',
                message: /^createSphereGeometry: expected a positive and finite radius, /,
            });
        }
    });

    it('throws for a longitude segment count that is not an integer of at least 3', () => {
        for (const longitudeSegmentCount of INVALID_LONGITUDE_SEGMENT_COUNTS) {
            assert.throws(() => createSphereGeometry(1, longitudeSegmentCount, 16), {
                name: 'RangeError',
                message: /^createSphereGeometry: expected an integer longitudeSegmentCount of at least 3, /,
            });
        }
    });

    it('throws for a latitude segment count that is not an integer of at least 2', () => {
        for (const latitudeSegmentCount of INVALID_LATITUDE_SEGMENT_COUNTS) {
            assert.throws(() => createSphereGeometry(1, 32, latitudeSegmentCount), {
                name: 'RangeError',
                message: /^createSphereGeometry: expected an integer latitudeSegmentCount of at least 2, /,
            });
        }
    });
});
