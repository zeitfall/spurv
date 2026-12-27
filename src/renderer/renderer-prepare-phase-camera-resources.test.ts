import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from '../math/index.ts';

import { RenderDevice } from '../gpu/index.ts';

import { RendererPreparePhaseCameraResources } from './renderer-prepare-phase-camera-resources.ts';
import { ToneMapper } from './tone-mapper.ts';

import type { RenderFramePacket } from './types.ts';

import { createFakeGPUDevice } from '../testing/index.ts';

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const cameraResources = new RendererPreparePhaseCameraResources(renderDevice);

    return { cameraResources, ...fakeDevice };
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

describe('RendererPreparePhaseCameraResources', () => {
    describe('bindGroupLayout', () => {
        it('makes the uniform buffer visible to the vertex stage and to the fragment stage', () => {
            const { cameraResources, bindGroupLayouts } = createSubject();

            assert.equal(cameraResources.bindGroupLayout, bindGroupLayouts[0]);
            assert.deepEqual(bindGroupLayouts[0].entries, [
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                    buffer: { type: 'uniform' },
                },
            ]);
        });
    });

    describe('bindGroup', () => {
        it('holds a uniform buffer of 80 bytes', () => {
            const { cameraResources, buffers, bindGroupLayouts, bindGroups } = createSubject();

            assert.equal(buffers.length, 1);
            assert.equal(buffers[0].usage & GPUBufferUsage.UNIFORM, GPUBufferUsage.UNIFORM);
            assert.equal(buffers[0].size, 80);
            assert.equal(cameraResources.bindGroup, bindGroups[0]);
            assert.equal(bindGroups[0].layout, bindGroupLayouts[0]);
            assert.equal(bindGroups[0].entries.length, 1);
            assert.equal(bindGroups[0].entries[0].binding, 0);
            assert.equal(bindGroups[0].entries[0].resource, buffers[0]);
        });
    });

    describe('update()', () => {
        it('writes the uniform array of the camera into the uniform buffer on every call', () => {
            const { cameraResources, buffers, bufferWrites } = createSubject();
            const framePacket = createFramePacket();

            cameraResources.update(framePacket);
            bufferWrites.length = 0;
            cameraResources.update(framePacket);

            assert.equal(bufferWrites.length, 1);
            assert.equal(bufferWrites[0].buffer, buffers[0]);
            assert.equal(bufferWrites[0].bufferOffset, 0);
            assert.equal(bufferWrites[0].data, framePacket.cameraUniformArray);
        });

        it('keeps the uniform buffer and the bind group', () => {
            const { cameraResources, buffers, bindGroups } = createSubject();

            cameraResources.update(createFramePacket());
            cameraResources.update(createFramePacket());

            assert.equal(buffers.length, 1);
            assert.equal(bindGroups.length, 1);
            assert.equal(cameraResources.bindGroup, bindGroups[0]);
        });
    });
});
