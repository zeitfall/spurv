import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from '../math/index.ts';

import { RenderDevice } from '../gpu/index.ts';

import {
    Geometry,
    VertexAttribute,
    VertexAttributeName,
    VertexFormat,
} from '../geometry/index.ts';

import {
    Material,
    NormalMaterial,
    StandardMaterial,
    type MaterialShaderDescriptor,
} from '../materials/index.ts';

import { RendererPreparePhase } from './renderer-prepare-phase.ts';
import { getToneMapperShader } from './tone-mapper-shaders.ts';
import { ToneMapper } from './tone-mapper.ts';

import type { RenderBatch, RenderFramePacket } from './types.ts';

import { assertArrayIdentical, createFakeGPUDevice } from '../testing/index.ts';

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

const POSITION_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    code: 'position',
    vertexStageEntryPoint: 'vertexStage',
    fragmentStageEntryPoint: 'fragmentStage',
    requiredAttributeNames: Object.freeze([VertexAttributeName.POSITION]),
    parametersByteSize: 0,
    sampledTextureCount: 0,
    requiresLights: false,
});

class PositionMaterial extends Material {
    override get shader() {
        return POSITION_SHADER;
    }
}

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const preparePhase = new RendererPreparePhase(renderDevice);

    return { preparePhase, ...fakeDevice };
}

function createTriangleGeometry() {
    const positionAttribute = new VertexAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], VertexFormat.FLOAT32X3);
    const normalAttribute = new VertexAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], VertexFormat.FLOAT32X3);
    const uvAttribute = new VertexAttribute([0, 0, 1, 0, 0, 1], VertexFormat.FLOAT32X2);

    return new Geometry()
        .setAttribute(VertexAttributeName.POSITION, positionAttribute)
        .setAttribute(VertexAttributeName.NORMAL, normalAttribute)
        .setAttribute(VertexAttributeName.UV, uvAttribute);
}

function createBatch(index: number, geometry: Geometry, material: Material) {
    const batch: RenderBatch = {
        index,
        geometry,
        material,
        updatedAtFrame: 0,
    };

    return batch;
}

function createFramePacket(batches: RenderBatch[]) {
    const framePacket: RenderFramePacket = {
        clearColor: new Color(),
        msaaSampleCount: 1,
        toneMapper: ToneMapper.PBR_NEUTRAL,
        cameraUniformArray: new Float32Array(20),
        instanceCount: batches.length,
        instanceWorldMatrixArray: new Float32Array(16 * 64),
        instanceIndexToBatchIndex: batches.map((batch) => batch.index),
        batches,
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

function findFakeObject<T>(fakeObjects: T[], gpuObject: unknown) {
    const fakeObject = fakeObjects.find((candidate) => Object.is(candidate, gpuObject)) ?? null;

    assert.ok(fakeObject);

    return fakeObject;
}

describe('RendererPreparePhase', () => {
    describe('execute()', () => {
        it('returns the same frame resources on every call', () => {
            const { preparePhase } = createSubject();
            const framePacket = createFramePacket([]);

            const frameResourcesA = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);
            const frameResourcesB = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(frameResourcesA, frameResourcesB);
        });

        it('provides the views of the textures and the bind group of the HDR texture for each canvas size', () => {
            const { preparePhase, textures, bindGroups } = createSubject();
            const framePacket = createFramePacket([]);

            for (const canvasWidth of [800, 400]) {
                const frameResources = preparePhase.execute(framePacket, canvasWidth, 300);

                const liveTextures = textures.filter((texture) => texture.destroyCount === 0);
                const [hdrTexture] = liveTextures.filter((texture) => texture.format === 'rgba16float');
                const [depthTexture] = liveTextures.filter((texture) => texture.format === 'depth32float');
                const hdrTextureBindGroup = findFakeObject(bindGroups, frameResources.hdrTextureBindGroup);

                assert.equal(hdrTexture.width, canvasWidth);
                assert.equal(hdrTexture.height, 300);
                assert.equal(depthTexture.width, canvasWidth);
                assert.equal(depthTexture.height, 300);
                assert.equal(frameResources.hdrTextureView, hdrTexture.view);
                assert.equal(frameResources.depthTextureView, depthTexture.view);
                assert.equal(hdrTextureBindGroup.entries[0].resource, hdrTexture.view);
            }
        });

        it('provides the view of the MSAA texture only for an MSAA sample count above 1', () => {
            const { preparePhase, textures } = createSubject();
            const framePacket = createFramePacket([]);

            for (const msaaSampleCount of [1, 4, 1]) {
                framePacket.msaaSampleCount = msaaSampleCount;

                const { msaaTextureView } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

                const msaaTexture = textures.find((texture) => {
                    return texture.format === 'rgba16float' && texture.sampleCount === 4 && texture.destroyCount === 0;
                }) ?? null;

                if (msaaSampleCount === 1) {
                    assert.equal(msaaTextureView, null);
                    assert.equal(msaaTexture, null);
                }
                else {
                    assert.ok(msaaTexture);
                    assert.equal(msaaTextureView, msaaTexture.view);
                }
            }
        });

        it('gives the render pipeline of a batch the MSAA sample count of each frame', () => {
            const { preparePhase, renderPipelines } = createSubject();
            const framePacket = createFramePacket([createBatch(0, createTriangleGeometry(), new NormalMaterial())]);

            for (const msaaSampleCount of [4, 1, 4]) {
                framePacket.msaaSampleCount = msaaSampleCount;

                const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

                const { descriptor } = findFakeObject(renderPipelines, batchRecords[0].renderPipeline);

                assert.deepEqual(descriptor.multisample, { count: msaaSampleCount });
            }
        });

        it('writes the camera, the instances, and the lights into the buffers of their bind groups', () => {
            const { preparePhase, bufferWrites, bindGroups } = createSubject();
            const framePacket = createFramePacket([]);

            const frameResources = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const cameraBindGroup = findFakeObject(bindGroups, frameResources.cameraBindGroup);
            const instanceBindGroup = findFakeObject(bindGroups, frameResources.instanceBindGroup);
            const lightBindGroup = findFakeObject(bindGroups, frameResources.lightBindGroup);

            const cameraWrite = bufferWrites.find((write) => write.data === framePacket.cameraUniformArray);
            const instanceWrite = bufferWrites.find((write) => write.data === framePacket.instanceWorldMatrixArray);
            const pointLightWrite = bufferWrites.find((write) => write.data === framePacket.pointLightArray);

            assert.ok(cameraWrite);
            assert.ok(instanceWrite);
            assert.ok(pointLightWrite);
            assert.equal(cameraBindGroup.entries[0].resource, cameraWrite.buffer);
            assert.equal(instanceBindGroup.entries[0].resource, instanceWrite.buffer);
            assert.equal(lightBindGroup.entries[2].resource, pointLightWrite.buffer);
        });

        it('keeps the bind groups while the arrays of the frame packet keep their sizes', () => {
            const { preparePhase, bindGroups } = createSubject();
            const framePacket = createFramePacket([]);

            const { cameraBindGroup, instanceBindGroup, lightBindGroup } = preparePhase.execute(
                framePacket,
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            );

            const bindGroupCount = bindGroups.length;
            const frameResources = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(frameResources.cameraBindGroup, cameraBindGroup);
            assert.equal(frameResources.instanceBindGroup, instanceBindGroup);
            assert.equal(frameResources.lightBindGroup, lightBindGroup);
            assert.equal(bindGroups.length, bindGroupCount);
        });

        it('replaces only the bind group of the instances when their array grows', () => {
            const { preparePhase, buffers, bindGroups } = createSubject();
            const framePacket = createFramePacket([]);

            const { cameraBindGroup, instanceBindGroup, lightBindGroup } = preparePhase.execute(
                framePacket,
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            );

            framePacket.instanceWorldMatrixArray = new Float32Array(16 * 128);

            const frameResources = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { entries } = findFakeObject(bindGroups, frameResources.instanceBindGroup);
            const instanceBuffer = findFakeObject(buffers, entries[0].resource);

            assert.notEqual(frameResources.instanceBindGroup, instanceBindGroup);
            assert.equal(instanceBuffer.destroyCount, 0);
            assert.equal(frameResources.cameraBindGroup, cameraBindGroup);
            assert.equal(frameResources.lightBindGroup, lightBindGroup);
        });

        it('replaces only the bind group of the lights when the array of one kind grows', () => {
            const { preparePhase, buffers, bindGroups } = createSubject();
            const framePacket = createFramePacket([]);

            const { cameraBindGroup, instanceBindGroup, lightBindGroup } = preparePhase.execute(
                framePacket,
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            );

            framePacket.spotLightArray = new Float32Array(16 * 16);

            const frameResources = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { entries } = findFakeObject(bindGroups, frameResources.lightBindGroup);
            const spotLightBuffer = findFakeObject(buffers, entries[3].resource);

            assert.notEqual(frameResources.lightBindGroup, lightBindGroup);
            assert.equal(spotLightBuffer.destroyCount, 0);
            assert.equal(frameResources.cameraBindGroup, cameraBindGroup);
            assert.equal(frameResources.instanceBindGroup, instanceBindGroup);
        });

        it('provides the render pipeline of the tone mapper of the frame packet', () => {
            const { preparePhase, shaderModules, bindGroups, pipelineLayouts, renderPipelines } = createSubject();
            const framePacket = createFramePacket([]);

            for (const toneMapper of [ToneMapper.ACES, ToneMapper.AGX, ToneMapper.ACES]) {
                framePacket.toneMapper = toneMapper;

                const frameResources = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

                const { descriptor } = findFakeObject(renderPipelines, frameResources.toneMappingRenderPipeline);
                const shaderModule = findFakeObject(shaderModules, descriptor.vertex.module);
                const pipelineLayout = findFakeObject(pipelineLayouts, descriptor.layout);
                const hdrTextureBindGroup = findFakeObject(bindGroups, frameResources.hdrTextureBindGroup);

                assert.equal(shaderModule.code, getToneMapperShader(toneMapper).code);
                assertArrayIdentical(pipelineLayout.bindGroupLayouts, [hdrTextureBindGroup.layout]);
            }

            assert.equal(renderPipelines.length, 2);
        });

        it('lays out the render pipeline of a batch with the layouts of the bind groups that a pass binds', () => {
            const { preparePhase, bindGroups, pipelineLayouts, renderPipelines } = createSubject();
            const batch = createBatch(0, createTriangleGeometry(), new StandardMaterial());

            const frameResources = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const [{ renderPipeline, materialBindGroup }] = frameResources.batchRecords;
            const { descriptor } = findFakeObject(renderPipelines, renderPipeline);
            const pipelineLayout = findFakeObject(pipelineLayouts, descriptor.layout);

            assertArrayIdentical(pipelineLayout.bindGroupLayouts, [
                findFakeObject(bindGroups, frameResources.cameraBindGroup).layout,
                findFakeObject(bindGroups, frameResources.instanceBindGroup).layout,
                findFakeObject(bindGroups, materialBindGroup).layout,
                findFakeObject(bindGroups, frameResources.lightBindGroup).layout,
            ]);
        });

        it('stores the record of each batch at the index of that batch', () => {
            const { preparePhase } = createSubject();
            const batchA = createBatch(0, createTriangleGeometry(), new NormalMaterial());
            const batchB = createBatch(1, createTriangleGeometry(), new PositionMaterial());

            const { batchRecords } = preparePhase.execute(
                createFramePacket([batchA, batchB]),
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            );

            assert.equal(batchRecords.length, 2);
            assert.equal(batchRecords[0].vertexBuffers.length, 2);
            assert.equal(batchRecords[1].vertexBuffers.length, 1);
        });

        it('retains the record of a batch between frames and drops the records of absent batches', () => {
            const { preparePhase } = createSubject();
            const material = new NormalMaterial();
            const batchA = createBatch(0, createTriangleGeometry(), material);
            const batchB = createBatch(1, createTriangleGeometry(), material);

            const framePacketA = createFramePacket([batchA, batchB]);

            const batchRecordB = preparePhase.execute(framePacketA, CANVAS_WIDTH, CANVAS_HEIGHT).batchRecords[1];

            batchB.index = 0;

            const framePacketB = createFramePacket([batchB]);

            const { batchRecords } = preparePhase.execute(framePacketB, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(batchRecords.length, 1);
            assert.equal(batchRecords[0], batchRecordB);
        });

        it('collects the vertex buffers of the attributes that the shader requires, in the required order', () => {
            const { preparePhase, buffers } = createSubject();
            const batch = createBatch(0, createTriangleGeometry(), new NormalMaterial());

            const { batchRecords } = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const vertexBuffers = buffers.filter((buffer) => (buffer.usage & GPUBufferUsage.VERTEX) !== 0);

            assert.equal(vertexBuffers.length, 2);
            assertArrayIdentical(batchRecords[0].vertexBuffers, vertexBuffers);
            assert.deepEqual([...new Float32Array(vertexBuffers[0].contents)], [0, 0, 0, 1, 0, 0, 0, 1, 0]);
            assert.deepEqual([...new Float32Array(vertexBuffers[1].contents)], [0, 0, 1, 0, 0, 1, 0, 0, 1]);
        });

        it('shares the buffers and the bind groups between the batches of one geometry or one material', () => {
            const { preparePhase } = createSubject();
            const geometry = createTriangleGeometry().setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));
            const material = new StandardMaterial();
            const batchA = createBatch(0, geometry, material);
            const batchB = createBatch(1, geometry, new PositionMaterial());
            const batchC = createBatch(2, createTriangleGeometry(), material);

            const { batchRecords } = preparePhase.execute(
                createFramePacket([batchA, batchB, batchC]),
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            );

            assert.equal(batchRecords[1].vertexBuffers[0], batchRecords[0].vertexBuffers[0]);
            assert.equal(batchRecords[1].indexBuffer, batchRecords[0].indexBuffer);
            assert.equal(batchRecords[1].materialBindGroup, null);
            assert.notEqual(batchRecords[2].vertexBuffers[0], batchRecords[0].vertexBuffers[0]);
            assert.equal(batchRecords[2].materialBindGroup, batchRecords[0].materialBindGroup);
            assert.equal(batchRecords[2].renderPipeline, batchRecords[0].renderPipeline);
        });

        it('updates the record of a batch when an attribute is replaced by an attribute of another format', () => {
            const { preparePhase } = createSubject();
            const geometry = createTriangleGeometry();
            const framePacket = createFramePacket([createBatch(0, geometry, new NormalMaterial())]);

            const { renderPipeline, vertexBuffers } = preparePhase.execute(
                framePacket,
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            ).batchRecords[0];

            const flatPositionAttribute = new VertexAttribute([0, 0, 1, 0, 0, 1], VertexFormat.FLOAT32X2);

            geometry.setAttribute(VertexAttributeName.POSITION, flatPositionAttribute);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.notEqual(batchRecords[0].renderPipeline, renderPipeline);
            assert.notEqual(batchRecords[0].vertexBuffers[0], vertexBuffers[0]);
            assert.equal(batchRecords[0].vertexBuffers[1], vertexBuffers[1]);
        });

        it('gives each batch the render pipeline of the shader of its material', () => {
            const { preparePhase, shaderModules, renderPipelines } = createSubject();
            const geometry = createTriangleGeometry();
            const batchA = createBatch(0, geometry, new NormalMaterial());
            const batchB = createBatch(1, geometry, new PositionMaterial());

            const { batchRecords } = preparePhase.execute(
                createFramePacket([batchA, batchB]),
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            );

            for (const batch of [batchA, batchB]) {
                const { descriptor } = findFakeObject(renderPipelines, batchRecords[batch.index].renderPipeline);
                const shaderModule = findFakeObject(shaderModules, descriptor.vertex.module);

                assert.equal(shaderModule.code, batch.material.shader.code);
            }
        });

        it('updates the record of a batch when the indices of its geometry are replaced', () => {
            const { preparePhase, buffers } = createSubject();
            const geometry = createTriangleGeometry().setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));
            const framePacket = createFramePacket([createBatch(0, geometry, new NormalMaterial())]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);
            geometry.setIndices(new Uint32Array([2, 1, 0]));

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const indexBuffer = findFakeObject(buffers, batchRecords[0].indexBuffer);

            assert.equal(indexBuffer.destroyCount, 0);
            assert.deepEqual([...new Uint32Array(indexBuffer.contents)], [2, 1, 0]);
            assert.equal(batchRecords[0].indexFormat, 'uint32');
            assert.equal(batchRecords[0].drawCount, 3);
        });

        it('writes a changed attribute of a retained batch in the next frame', () => {
            const { preparePhase, buffers } = createSubject();
            const geometry = createTriangleGeometry();
            const framePacket = createFramePacket([createBatch(0, geometry, new PositionMaterial())]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const positionAttribute = geometry.getAttribute(VertexAttributeName.POSITION);

            assert.ok(positionAttribute);

            positionAttribute.setVertexFromArray(0, [5, 6, 7]);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const vertexBuffer = findFakeObject(buffers, batchRecords[0].vertexBuffers[0]);

            assert.deepEqual([...new Float32Array(vertexBuffer.contents)], [5, 6, 7, 1, 0, 0, 0, 1, 0]);
        });

        it('writes the changed parameters of the material of a retained batch in the next frame', () => {
            const { preparePhase, buffers, bindGroups } = createSubject();
            const material = new StandardMaterial();
            const framePacket = createFramePacket([createBatch(0, createTriangleGeometry(), material)]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);
            material.setRoughness(0.25);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { entries } = findFakeObject(bindGroups, batchRecords[0].materialBindGroup);
            const parametersBuffer = findFakeObject(buffers, entries[0].resource);

            assert.equal(new Float32Array(parametersBuffer.contents)[4], 0.25);
        });

        it('draws a geometry without indices by the number of its vertices', () => {
            const { preparePhase } = createSubject();
            const batch = createBatch(0, createTriangleGeometry(), new NormalMaterial());

            const { batchRecords } = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(batchRecords[0].indexBuffer, null);
            assert.equal(batchRecords[0].indexFormat, null);
            assert.equal(batchRecords[0].drawCount, 3);
        });

        it('draws a geometry with 16-bit indices by the number of its indices', () => {
            const { preparePhase, buffers } = createSubject();
            const geometry = createTriangleGeometry().setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));
            const batch = createBatch(0, geometry, new NormalMaterial());

            const { batchRecords } = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const [indexBuffer] = buffers.filter((buffer) => (buffer.usage & GPUBufferUsage.INDEX) !== 0);

            assert.equal(batchRecords[0].indexBuffer, indexBuffer);
            assert.equal(batchRecords[0].indexFormat, 'uint16');
            assert.equal(batchRecords[0].drawCount, 6);
        });

        it('draws a geometry with 32-bit indices in the format of those indices', () => {
            const { preparePhase } = createSubject();
            const geometry = createTriangleGeometry().setIndices(new Uint32Array([0, 1, 2]));
            const batch = createBatch(0, geometry, new NormalMaterial());

            const { batchRecords } = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(batchRecords[0].indexFormat, 'uint32');
            assert.equal(batchRecords[0].drawCount, 3);
        });

        it('draws a geometry that loses its indices by the number of its vertices', () => {
            const { preparePhase } = createSubject();
            const geometry = createTriangleGeometry().setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));
            const framePacket = createFramePacket([createBatch(0, geometry, new NormalMaterial())]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);
            geometry.setIndices(null);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(batchRecords[0].indexBuffer, null);
            assert.equal(batchRecords[0].indexFormat, null);
            assert.equal(batchRecords[0].drawCount, 3);
        });

        it('throws an Error for a geometry that lacks an attribute that the shader requires', () => {
            const { preparePhase } = createSubject();
            const positionAttribute = new VertexAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], VertexFormat.FLOAT32X3);
            const geometry = new Geometry().setAttribute(VertexAttributeName.POSITION, positionAttribute);
            const framePacket = createFramePacket([createBatch(0, geometry, new NormalMaterial())]);

            assert.throws(() => preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT), {
                name: 'Error',
                message: 'RendererPreparePhase.execute: expected a geometry with the attribute NORMAL, received a geometry without it.',
            });
        });
    });
});
