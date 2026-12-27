import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from '../math/index.ts';

import { RenderDevice } from '../gpu/index.ts';

import { RendererPreparePhaseInstanceResources } from './renderer-prepare-phase-instance-resources.ts';
import { ToneMapper } from './tone-mapper.ts';

import type { RenderFramePacket } from './types.ts';

import { createFakeGPUDevice } from '../testing/index.ts';

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const instanceResources = new RendererPreparePhaseInstanceResources(renderDevice);

    return { instanceResources, ...fakeDevice };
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

describe('RendererPreparePhaseInstanceResources', () => {
    describe('bindGroupLayout', () => {
        it('makes the storage buffer visible to the vertex stage', () => {
            const { instanceResources, bindGroupLayouts } = createSubject();

            assert.equal(instanceResources.bindGroupLayout, bindGroupLayouts[0]);
            assert.deepEqual(bindGroupLayouts[0].entries, [
                { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
            ]);
        });
    });

    describe('bindGroup', () => {
        it('holds a storage buffer for the matrices of 64 instances', () => {
            const { instanceResources, buffers, bindGroupLayouts, bindGroups } = createSubject();

            assert.equal(buffers.length, 1);
            assert.equal(buffers[0].usage & GPUBufferUsage.STORAGE, GPUBufferUsage.STORAGE);
            assert.equal(buffers[0].size, 4096);
            assert.equal(instanceResources.bindGroup, bindGroups[0]);
            assert.equal(bindGroups[0].layout, bindGroupLayouts[0]);
            assert.equal(bindGroups[0].entries.length, 1);
            assert.equal(bindGroups[0].entries[0].binding, 0);
            assert.equal(bindGroups[0].entries[0].resource, buffers[0]);
        });
    });

    describe('update()', () => {
        it('writes the world matrices of the instances into the storage buffer on every call', () => {
            const { instanceResources, buffers, bufferWrites } = createSubject();
            const framePacket = createFramePacket();

            instanceResources.update(framePacket);
            bufferWrites.length = 0;
            instanceResources.update(framePacket);

            assert.equal(bufferWrites.length, 1);
            assert.equal(bufferWrites[0].buffer, buffers[0]);
            assert.equal(bufferWrites[0].bufferOffset, 0);
            assert.equal(bufferWrites[0].data, framePacket.instanceWorldMatrixArray);
        });

        it('keeps the storage buffer and the bind group while the array keeps its size', () => {
            const { instanceResources, buffers, bindGroups } = createSubject();

            instanceResources.update(createFramePacket());
            instanceResources.update(createFramePacket());

            assert.equal(buffers.length, 1);
            assert.equal(buffers[0].destroyCount, 0);
            assert.equal(bindGroups.length, 1);
            assert.equal(instanceResources.bindGroup, bindGroups[0]);
        });

        it('replaces the storage buffer and the bind group when the array grows', () => {
            const { instanceResources, buffers, bufferWrites, bindGroupLayouts, bindGroups } = createSubject();
            const framePacket = createFramePacket();

            framePacket.instanceWorldMatrixArray = new Float32Array(16 * 128);

            instanceResources.update(framePacket);

            assert.equal(buffers.length, 2);
            assert.equal(buffers[0].destroyCount, 1);
            assert.equal(buffers[1].destroyCount, 0);
            assert.equal(buffers[1].size, 8192);
            assert.equal(bufferWrites.length, 1);
            assert.equal(bufferWrites[0].buffer, buffers[1]);
            assert.equal(bindGroups.length, 2);
            assert.equal(instanceResources.bindGroup, bindGroups[1]);
            assert.equal(bindGroups[1].layout, bindGroupLayouts[0]);
            assert.equal(bindGroups[1].entries[0].resource, buffers[1]);
        });

        it('keeps the replaced storage buffer and its bind group while the array keeps its new size', () => {
            const { instanceResources, buffers, bindGroups } = createSubject();
            const framePacket = createFramePacket();

            framePacket.instanceWorldMatrixArray = new Float32Array(16 * 128);

            instanceResources.update(framePacket);
            instanceResources.update(framePacket);

            assert.equal(buffers.length, 2);
            assert.equal(buffers[1].destroyCount, 0);
            assert.equal(bindGroups.length, 2);
            assert.equal(instanceResources.bindGroup, bindGroups[1]);
        });
    });
});
