import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createBoxGeometry } from './create-box-geometry.ts';
import { VertexAttributeName } from './vertex-attribute-name.ts';

import {
    assertClose,
    assertArrayClose,
    readVertexVectors,
    readTriangles,
    computeFaceNormal,
} from '../testing/index.ts';

const INVALID_DIMENSIONS = Object.freeze([0, -1, Infinity, -Infinity, NaN]);

describe('createBoxGeometry()', () => {
    it('places three vertices at each corner of a box around the origin', () => {
        const positions = readVertexVectors(createBoxGeometry(2, 4, 6), VertexAttributeName.POSITION);

        const cornerVertexCounts = new Map<string, number>();

        for (const { x, y, z } of positions) {
            const corner = `${Math.sign(x)},${Math.sign(y)},${Math.sign(z)}`;

            assertArrayClose([Math.abs(x), Math.abs(y), Math.abs(z)], [1, 2, 3]);
            cornerVertexCounts.set(corner, (cornerVertexCounts.get(corner) ?? 0) + 1);
        }

        assert.deepEqual([...cornerVertexCounts.values()], [3, 3, 3, 3, 3, 3, 3, 3]);
    });

    it('turns the front face of every triangle in the direction of the normals of its vertices', () => {
        const geometry = createBoxGeometry(2, 4, 6);
        const normalTriangles = readTriangles(geometry, VertexAttributeName.NORMAL);

        for (const [index, triangle] of readTriangles(geometry, VertexAttributeName.POSITION).entries()) {
            const faceNormal = computeFaceNormal(triangle).normalize();

            for (const { x, y, z } of normalTriangles[index]) {
                assertArrayClose([x, y, z], [faceNormal.x, faceNormal.y, faceNormal.z]);
            }
        }
    });

    it('turns the front face of every triangle away from the origin', () => {
        for (const triangle of readTriangles(createBoxGeometry(2, 4, 6), VertexAttributeName.POSITION)) {
            assert.ok(computeFaceNormal(triangle).dot(triangle[0]) > 0);
        }
    });

    it('covers the surface of the box', () => {
        let area = 0;

        for (const triangle of readTriangles(createBoxGeometry(2, 4, 6), VertexAttributeName.POSITION)) {
            area += computeFaceNormal(triangle).length / 2;
        }

        assertClose(area, 88);
    });

    it('encloses the volume of the box', () => {
        let volume = 0;

        for (const triangle of readTriangles(createBoxGeometry(2, 4, 6), VertexAttributeName.POSITION)) {
            volume += computeFaceNormal(triangle).dot(triangle[0]) / 6;
        }

        assertClose(volume, 48);
    });

    it('throws for a width that is not positive and finite', () => {
        for (const width of INVALID_DIMENSIONS) {
            assert.throws(() => createBoxGeometry(width, 1, 1), {
                name: 'RangeError',
                message: /^createBoxGeometry: expected a positive and finite width, /,
            });
        }
    });

    it('throws for a height that is not positive and finite', () => {
        for (const height of INVALID_DIMENSIONS) {
            assert.throws(() => createBoxGeometry(1, height, 1), {
                name: 'RangeError',
                message: /^createBoxGeometry: expected a positive and finite height, /,
            });
        }
    });

    it('throws for a depth that is not positive and finite', () => {
        for (const depth of INVALID_DIMENSIONS) {
            assert.throws(() => createBoxGeometry(1, 1, depth), {
                name: 'RangeError',
                message: /^createBoxGeometry: expected a positive and finite depth, /,
            });
        }
    });
});
