import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from '../math/index.ts';

import { RenderDevice } from '../gpu/index.ts';

import { RendererPreparePhaseLightResources } from './renderer-prepare-phase-light-resources.ts';
import { ToneMapper } from './tone-mapper.ts';

import type { RenderFramePacket } from './types.ts';

import { assertArrayIdentical, createFakeGPUDevice } from '../testing/index.ts';

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const lightResources = new RendererPreparePhaseLightResources(renderDevice);

    return { lightResources, ...fakeDevice };
}

function createFramePacket() {
    const framePacket: RenderFramePacket = {
        clearColor: new Color(),
        msaaSampleCount: 1,
        toneMapper: ToneMapper.PBR_NEUTRAL,
        cameraUniformArray: new Float32Array(20),
        instanceCount: 0,
        instanceWorldMatrixArray: new Float32Array(16 * 64),
        instanceIndexToBatchIndex: [],
        batches: [],
        ambientLuminance: new Color(),
        directionalLightCount: 0,
        directionalLightArray: new Float32Array(8 * 8),
        pointLightCount: 0,
        pointLightArray: new Float32Array(8 * 8),
        spotLightCount: 0,
        spotLightArray: new Float32Array(16 * 8),
    };

    return framePacket;
}

describe('RendererPreparePhaseLightResources', () => {
    describe('bindGroupLayout', () => {
        it('makes the uniform buffer and the three storage buffers visible to the fragment stage', () => {
            const { lightResources, bindGroupLayouts } = createSubject();

            assert.equal(lightResources.bindGroupLayout, bindGroupLayouts[0]);
            assert.deepEqual(bindGroupLayouts[0].entries, [
                { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
                { binding: 1, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
                { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
                { binding: 3, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
            ]);
        });
    });

    describe('bindGroup', () => {
        it('holds a uniform buffer of 32 bytes and a storage buffer for 8 lights of each kind', () => {
            const { lightResources, buffers, bindGroupLayouts, bindGroups } = createSubject();
            const storageBuffers = buffers.slice(1);

            assert.equal(buffers[0].usage & GPUBufferUsage.UNIFORM, GPUBufferUsage.UNIFORM);
            assert.ok(storageBuffers.every((buffer) => (buffer.usage & GPUBufferUsage.STORAGE) !== 0));
            assert.deepEqual(buffers.map((buffer) => buffer.size), [32, 256, 256, 512]);
            assert.equal(lightResources.bindGroup, bindGroups[0]);
            assert.equal(bindGroups[0].layout, bindGroupLayouts[0]);
            assert.deepEqual(bindGroups[0].entries.map((entry) => entry.binding), [0, 1, 2, 3]);
            assertArrayIdentical(bindGroups[0].entries.map((entry) => entry.resource), buffers);
        });
    });

    describe('update()', () => {
        it('writes the luminance of the ambient lights as floats before the numbers of the lights', () => {
            const { lightResources, buffers } = createSubject();
            const framePacket = createFramePacket();

            framePacket.ambientLuminance.set(0.25, 1.5, 2.75);

            lightResources.update(framePacket);

            assert.deepEqual([...new Float32Array(buffers[0].contents, 0, 3)], [0.25, 1.5, 2.75]);
        });

        it('writes the numbers of the directional, the point, and the spot lights as integers', () => {
            const { lightResources, buffers } = createSubject();
            const framePacket = createFramePacket();

            framePacket.directionalLightCount = 3;
            framePacket.pointLightCount = 5;
            framePacket.spotLightCount = 7;

            lightResources.update(framePacket);

            assert.deepEqual([...new Uint32Array(buffers[0].contents)], [0, 0, 0, 3, 5, 7, 0, 0]);
        });

        it('writes the metadata on every call', () => {
            const { lightResources, buffers } = createSubject();
            const framePacket = createFramePacket();

            lightResources.update(framePacket);
            framePacket.ambientLuminance.set(0.25, 1.5, 2.75);
            framePacket.directionalLightCount = 3;
            lightResources.update(framePacket);

            assert.deepEqual([...new Float32Array(buffers[0].contents, 0, 3)], [0.25, 1.5, 2.75]);
            assert.equal(new Uint32Array(buffers[0].contents)[3], 3);
        });

        it('writes the lights of each kind into their storage buffer on every call', () => {
            const { lightResources, buffers, bufferWrites } = createSubject();
            const framePacket = createFramePacket();

            lightResources.update(framePacket);
            bufferWrites.length = 0;
            lightResources.update(framePacket);

            const storageBufferWrites = bufferWrites.filter((write) => write.buffer !== buffers[0]);

            assertArrayIdentical(storageBufferWrites.map((write) => write.buffer), buffers.slice(1));
            assertArrayIdentical(storageBufferWrites.map((write) => write.data), [
                framePacket.directionalLightArray,
                framePacket.pointLightArray,
                framePacket.spotLightArray,
            ]);
            assert.deepEqual(storageBufferWrites.map((write) => write.bufferOffset), [0, 0, 0]);
        });

        it('keeps the buffers and the bind group while the arrays keep their sizes', () => {
            const { lightResources, buffers, bindGroups } = createSubject();

            lightResources.update(createFramePacket());
            lightResources.update(createFramePacket());

            assert.equal(buffers.length, 4);
            assert.ok(buffers.every((buffer) => buffer.destroyCount === 0));
            assert.equal(bindGroups.length, 1);
            assert.equal(lightResources.bindGroup, bindGroups[0]);
        });

        it('replaces the bind group and only the buffer of the directional lights when their array grows', () => {
            const { lightResources, buffers, bindGroups } = createSubject();
            const framePacket = createFramePacket();

            framePacket.directionalLightArray = new Float32Array(8 * 16);

            lightResources.update(framePacket);

            assert.equal(buffers.length, 5);
            assert.deepEqual(buffers.map((buffer) => buffer.destroyCount), [0, 1, 0, 0, 0]);
            assert.equal(buffers[4].size, 512);
            assert.equal(lightResources.bindGroup, bindGroups[1]);
            assertArrayIdentical(
                bindGroups[1].entries.map((entry) => entry.resource),
                [buffers[0], buffers[4], buffers[2], buffers[3]],
            );
        });

        it('replaces the bind group and only the buffer of the point lights when their array grows', () => {
            const { lightResources, buffers, bindGroups } = createSubject();
            const framePacket = createFramePacket();

            framePacket.pointLightArray = new Float32Array(8 * 16);

            lightResources.update(framePacket);

            assert.equal(buffers.length, 5);
            assert.deepEqual(buffers.map((buffer) => buffer.destroyCount), [0, 0, 1, 0, 0]);
            assert.equal(buffers[4].size, 512);
            assert.equal(lightResources.bindGroup, bindGroups[1]);
            assertArrayIdentical(
                bindGroups[1].entries.map((entry) => entry.resource),
                [buffers[0], buffers[1], buffers[4], buffers[3]],
            );
        });

        it('replaces the bind group and only the buffer of the spot lights when their array grows', () => {
            const { lightResources, buffers, bindGroups } = createSubject();
            const framePacket = createFramePacket();

            framePacket.spotLightArray = new Float32Array(16 * 16);

            lightResources.update(framePacket);

            assert.equal(buffers.length, 5);
            assert.deepEqual(buffers.map((buffer) => buffer.destroyCount), [0, 0, 0, 1, 0]);
            assert.equal(buffers[4].size, 1024);
            assert.equal(lightResources.bindGroup, bindGroups[1]);
            assertArrayIdentical(
                bindGroups[1].entries.map((entry) => entry.resource),
                [buffers[0], buffers[1], buffers[2], buffers[4]],
            );
        });

        it('keeps the replaced buffers and the new bind group while the arrays keep their new sizes', () => {
            const { lightResources, buffers, bindGroups } = createSubject();
            const framePacket = createFramePacket();

            framePacket.directionalLightArray = new Float32Array(8 * 16);
            framePacket.pointLightArray = new Float32Array(8 * 16);
            framePacket.spotLightArray = new Float32Array(16 * 16);

            lightResources.update(framePacket);
            lightResources.update(framePacket);

            assert.equal(buffers.length, 7);
            assert.equal(bindGroups.length, 2);
            assert.equal(lightResources.bindGroup, bindGroups[1]);
        });

        it('writes the lights of every kind and creates one bind group when all arrays grow at once', () => {
            const { lightResources, buffers, bufferWrites, bindGroups } = createSubject();
            const framePacket = createFramePacket();

            framePacket.directionalLightArray = new Float32Array(8 * 16);
            framePacket.pointLightArray = new Float32Array(8 * 16);
            framePacket.spotLightArray = new Float32Array(16 * 16);

            lightResources.update(framePacket);

            assert.equal(buffers.length, 7);
            assertArrayIdentical(bufferWrites.map((write) => write.buffer), [buffers[0], ...buffers.slice(4)]);
            assert.equal(bindGroups.length, 2);
            assert.equal(lightResources.bindGroup, bindGroups[1]);
            assertArrayIdentical(
                bindGroups[1].entries.map((entry) => entry.resource),
                [buffers[0], ...buffers.slice(4)],
            );
        });
    });
});
