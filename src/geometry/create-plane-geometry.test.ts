import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createPlaneGeometry } from './create-plane-geometry.ts';
import { VertexAttributeName } from './vertex-attribute-name.ts';

import {
    assertClose,
    assertArrayClose,
    readVertexVectors,
    readTriangles,
    computeFaceNormal,
} from '../testing/index.ts';

const INVALID_DIMENSIONS = Object.freeze([0, -1, Infinity, -Infinity, NaN]);

describe('createPlaneGeometry()', () => {
    it('places the vertices at the corners of a rectangle around the origin in the plane XZ', () => {
        const positions = readVertexVectors(createPlaneGeometry(2, 6), VertexAttributeName.POSITION);

        const corners = positions
            .map(({ x, y, z }) => [x, y, z])
            .sort((cornerA, cornerB) => cornerA[0] - cornerB[0] || cornerA[2] - cornerB[2]);

        assertArrayClose(corners.flat(), [-1, 0, -3, -1, 0, 3, 1, 0, -3, 1, 0, 3]);
    });

    it('gives every vertex the normal that points upward', () => {
        for (const { x, y, z } of readVertexVectors(createPlaneGeometry(2, 6), VertexAttributeName.NORMAL)) {
            assertArrayClose([x, y, z], [0, 1, 0]);
        }
    });

    it('turns the front face of every triangle upward', () => {
        for (const triangle of readTriangles(createPlaneGeometry(2, 6), VertexAttributeName.POSITION)) {
            const { x, y, z } = computeFaceNormal(triangle).normalize();

            assertArrayClose([x, y, z], [0, 1, 0]);
        }
    });

    it('covers the area of the rectangle', () => {
        let area = 0;

        for (const triangle of readTriangles(createPlaneGeometry(2, 6), VertexAttributeName.POSITION)) {
            area += computeFaceNormal(triangle).length / 2;
        }

        assertClose(area, 12);
    });

    it('shows the whole image with its top toward -Z', () => {
        const geometry = createPlaneGeometry(2, 6);
        const textureCoordinates = readVertexVectors(geometry, VertexAttributeName.UV);

        const corners = readVertexVectors(geometry, VertexAttributeName.POSITION)
            .map(({ x, z }, index) => [x, z, textureCoordinates[index].x, textureCoordinates[index].y])
            .sort((cornerA, cornerB) => cornerA[0] - cornerB[0] || cornerA[1] - cornerB[1]);

        assert.deepEqual(corners, [
            [-1, -3, 0, 0],
            [-1, 3, 0, 1],
            [1, -3, 1, 0],
            [1, 3, 1, 1],
        ]);
    });

    it('never mirrors an image on the front face of a triangle', () => {
        for (const triangle of readTriangles(createPlaneGeometry(2, 6), VertexAttributeName.UV)) {
            assert.ok(computeFaceNormal(triangle).z < 0);
        }
    });

    it('throws for a width that is not positive and finite', () => {
        for (const width of INVALID_DIMENSIONS) {
            assert.throws(() => createPlaneGeometry(width, 1), {
                name: 'RangeError',
                message: /^createPlaneGeometry: expected a positive and finite width, /,
            });
        }
    });

    it('throws for a depth that is not positive and finite', () => {
        for (const depth of INVALID_DIMENSIONS) {
            assert.throws(() => createPlaneGeometry(1, depth), {
                name: 'RangeError',
                message: /^createPlaneGeometry: expected a positive and finite depth, /,
            });
        }
    });
});
