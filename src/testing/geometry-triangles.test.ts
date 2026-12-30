import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector3 } from '../math/index.ts';

import {
    Geometry,
    VertexAttribute,
    VertexAttributeName,
    VertexFormat,
} from '../geometry/index.ts';

import { assertArrayClose } from './assert-close.ts';
import {
    readVertexVectors,
    readTriangles,
    computeFaceNormal,
} from './geometry-triangles.ts';

function createQuadGeometry() {
    const positions = [0, 0, 0, 2, 0, 0, 2, 3, 0, 0, 3, 0];

    return new Geometry()
        .setAttribute(VertexAttributeName.POSITION, new VertexAttribute(positions, VertexFormat.FLOAT32X3))
        .setIndices(new Uint16Array([0, 1, 2, 0, 2, 3]));
}

function flatten(vectors: readonly Vector3[]) {
    return vectors.flatMap(({ x, y, z }) => [x, y, z]);
}

describe('readVertexVectors()', () => {
    it('reads the attribute of every vertex in order', () => {
        const vectors = readVertexVectors(createQuadGeometry(), VertexAttributeName.POSITION);

        assert.deepEqual(flatten(vectors), [0, 0, 0, 2, 0, 0, 2, 3, 0, 0, 3, 0]);
    });

    it('reads a component that the attribute lacks as zero', () => {
        const geometry = new Geometry()
            .setAttribute(VertexAttributeName.UV, new VertexAttribute([1, 2, 3, 4], VertexFormat.FLOAT32X2));

        assert.deepEqual(flatten(readVertexVectors(geometry, VertexAttributeName.UV)), [1, 2, 0, 3, 4, 0]);
    });

    it('throws for a geometry without the attribute', () => {
        assert.throws(() => readVertexVectors(createQuadGeometry(), VertexAttributeName.NORMAL), {
            name: 'Error',
            message: /^readVertexVectors: /,
        });
    });
});

describe('readTriangles()', () => {
    it('reads the vertices of every triangle in the order of the indices', () => {
        const triangles = readTriangles(createQuadGeometry(), VertexAttributeName.POSITION);

        assert.equal(triangles.length, 2);
        assert.deepEqual(flatten(triangles[0]), [0, 0, 0, 2, 0, 0, 2, 3, 0]);
        assert.deepEqual(flatten(triangles[1]), [0, 0, 0, 2, 3, 0, 0, 3, 0]);
    });
});

describe('computeFaceNormal()', () => {
    it('points toward the side from which the vertices run counterclockwise', () => {
        const { x, y, z } = computeFaceNormal([new Vector3(0, 0, 0), new Vector3(2, 0, 0), new Vector3(2, 3, 0)]);

        assertArrayClose([x, y, z], [0, 0, 6]);
    });

    it('leaves the given positions unchanged', () => {
        const triangle: [Vector3, Vector3, Vector3] = [
            new Vector3(1, 0, 0),
            new Vector3(2, 0, 0),
            new Vector3(2, 3, 0),
        ];

        computeFaceNormal(triangle);

        assert.deepEqual(flatten(triangle), [1, 0, 0, 2, 0, 0, 2, 3, 0]);
    });
});
