import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RenderDevice } from '../gpu/index.ts';

import {
    Geometry,
    VertexAttribute,
    VertexFormat,
} from '../geometry/index.ts';

import { RendererPreparePhaseGeometryCache } from './renderer-prepare-phase-geometry-cache.ts';

import { createFakeGPUDevice } from '../testing/index.ts';

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const geometryCache = new RendererPreparePhaseGeometryCache(renderDevice);

    return { geometryCache, ...fakeDevice };
}

function createPositionAttribute() {
    return new VertexAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], VertexFormat.FLOAT32X3);
}

describe('RendererPreparePhaseGeometryCache', () => {
    describe('updateOrCreateVertexBuffer()', () => {
        it('creates a vertex buffer that holds the components of the attribute', () => {
            const { geometryCache, buffers } = createSubject();

            const vertexBuffer = geometryCache.updateOrCreateVertexBuffer(createPositionAttribute());

            assert.equal(buffers.length, 1);
            assert.equal(vertexBuffer, buffers[0]);
            assert.equal(buffers[0].usage & GPUBufferUsage.VERTEX, GPUBufferUsage.VERTEX);
            assert.deepEqual([...new Float32Array(buffers[0].contents)], [0, 0, 0, 1, 0, 0, 0, 1, 0]);
        });

        it('returns the same vertex buffer and writes nothing for an unchanged attribute', () => {
            const { geometryCache, buffers, bufferWrites } = createSubject();
            const positionAttribute = createPositionAttribute();

            const vertexBufferA = geometryCache.updateOrCreateVertexBuffer(positionAttribute);
            const vertexBufferB = geometryCache.updateOrCreateVertexBuffer(positionAttribute);

            assert.equal(vertexBufferB, vertexBufferA);
            assert.equal(buffers.length, 1);
            assert.equal(bufferWrites.length, 1);
        });

        it('writes a changed attribute into the same vertex buffer', () => {
            const { geometryCache, buffers, bufferWrites } = createSubject();
            const positionAttribute = createPositionAttribute();

            const vertexBufferA = geometryCache.updateOrCreateVertexBuffer(positionAttribute);

            positionAttribute.setVertexFromArray(0, [5, 6, 7]);

            const vertexBufferB = geometryCache.updateOrCreateVertexBuffer(positionAttribute);

            assert.equal(vertexBufferB, vertexBufferA);
            assert.equal(buffers.length, 1);
            assert.equal(bufferWrites.length, 2);
            assert.deepEqual([...new Float32Array(buffers[0].contents)], [5, 6, 7, 1, 0, 0, 0, 1, 0]);
        });

        it('creates a vertex buffer for each attribute', () => {
            const { geometryCache, buffers } = createSubject();

            const vertexBufferA = geometryCache.updateOrCreateVertexBuffer(createPositionAttribute());
            const vertexBufferB = geometryCache.updateOrCreateVertexBuffer(createPositionAttribute());

            assert.equal(buffers.length, 2);
            assert.notEqual(vertexBufferB, vertexBufferA);
        });
    });

    describe('updateOrCreateIndexBuffer()', () => {
        it('returns null and creates no buffer for a geometry without indices', () => {
            const { geometryCache, buffers } = createSubject();

            const indexBuffer = geometryCache.updateOrCreateIndexBuffer(new Geometry());

            assert.equal(indexBuffer, null);
            assert.equal(buffers.length, 0);
        });

        it('creates one index buffer that holds the 16-bit indices of the geometry', () => {
            const { geometryCache, buffers } = createSubject();
            const geometry = new Geometry().setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));

            const indexBuffer = geometryCache.updateOrCreateIndexBuffer(geometry);

            assert.equal(buffers.length, 1);
            assert.equal(indexBuffer, buffers[0]);
            assert.equal(buffers[0].usage & GPUBufferUsage.INDEX, GPUBufferUsage.INDEX);
            assert.deepEqual([...new Uint16Array(buffers[0].contents)], [0, 1, 2, 2, 1, 0]);
        });

        it('creates one index buffer that holds the 32-bit indices of the geometry', () => {
            const { geometryCache, buffers } = createSubject();
            const geometry = new Geometry().setIndices(new Uint32Array([0, 1, 2]));

            geometryCache.updateOrCreateIndexBuffer(geometry);

            assert.equal(buffers.length, 1);
            assert.deepEqual([...new Uint32Array(buffers[0].contents)], [0, 1, 2]);
        });

        it('uploads 16-bit indices whose byte length is not a multiple of 4', () => {
            const { geometryCache, buffers } = createSubject();
            const geometry = new Geometry().setIndices(new Uint16Array([0, 1, 2]));

            geometryCache.updateOrCreateIndexBuffer(geometry);
            geometry.setIndices(new Uint16Array([2, 1, 0]));
            geometryCache.updateOrCreateIndexBuffer(geometry);

            assert.equal(buffers.length, 2);
            assert.equal(buffers[0].size, 8);
            assert.deepEqual([...new Uint16Array(buffers[0].contents, 0, 3)], [0, 1, 2]);
            assert.equal(buffers[1].size, 8);
            assert.deepEqual([...new Uint16Array(buffers[1].contents, 0, 3)], [2, 1, 0]);
        });

        it('returns the same index buffer for an unchanged geometry', () => {
            const { geometryCache, buffers } = createSubject();
            const geometry = new Geometry().setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));

            const indexBufferA = geometryCache.updateOrCreateIndexBuffer(geometry);
            const indexBufferB = geometryCache.updateOrCreateIndexBuffer(geometry);

            assert.equal(indexBufferB, indexBufferA);
            assert.equal(buffers.length, 1);
            assert.equal(buffers[0].destroyCount, 0);
        });

        it('replaces the index buffer once when the version of the geometry changes', () => {
            const { geometryCache, buffers } = createSubject();
            const geometry = new Geometry().setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));

            geometryCache.updateOrCreateIndexBuffer(geometry);
            geometry.setIndices(new Uint16Array([2, 1, 0, 0, 1, 2]));

            const indexBufferA = geometryCache.updateOrCreateIndexBuffer(geometry);
            const indexBufferB = geometryCache.updateOrCreateIndexBuffer(geometry);

            assert.equal(buffers.length, 2);
            assert.equal(buffers[0].destroyCount, 1);
            assert.equal(buffers[1].destroyCount, 0);
            assert.equal(indexBufferA, buffers[1]);
            assert.equal(indexBufferB, buffers[1]);
        });

        it('creates an index buffer for each geometry', () => {
            const { geometryCache, buffers } = createSubject();
            const geometryA = new Geometry().setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));
            const geometryB = new Geometry().setIndices(new Uint16Array([2, 1, 0, 0, 1, 2]));

            const indexBufferA = geometryCache.updateOrCreateIndexBuffer(geometryA);
            const indexBufferB = geometryCache.updateOrCreateIndexBuffer(geometryB);

            assert.equal(buffers.length, 2);
            assert.equal(indexBufferA, buffers[0]);
            assert.equal(indexBufferB, buffers[1]);
        });

        it('destroys the index buffer of a geometry that loses its indices', () => {
            const { geometryCache, buffers } = createSubject();
            const geometry = new Geometry().setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));

            geometryCache.updateOrCreateIndexBuffer(geometry);
            geometry.setIndices(null);

            const indexBufferA = geometryCache.updateOrCreateIndexBuffer(geometry);
            const indexBufferB = geometryCache.updateOrCreateIndexBuffer(geometry);

            assert.equal(indexBufferA, null);
            assert.equal(indexBufferB, null);
            assert.equal(buffers.length, 1);
            assert.equal(buffers[0].destroyCount, 1);
        });

        it('creates an index buffer for a geometry that gains indices again', () => {
            const { geometryCache, buffers } = createSubject();
            const geometry = new Geometry().setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));

            geometryCache.updateOrCreateIndexBuffer(geometry);
            geometry.setIndices(null);
            geometryCache.updateOrCreateIndexBuffer(geometry);
            geometry.setIndices(new Uint16Array([2, 1, 0, 0, 1, 2]));

            const indexBuffer = geometryCache.updateOrCreateIndexBuffer(geometry);

            assert.equal(buffers.length, 2);
            assert.equal(buffers[0].destroyCount, 1);
            assert.equal(indexBuffer, buffers[1]);
        });
    });
});
