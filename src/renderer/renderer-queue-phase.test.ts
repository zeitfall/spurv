import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from '../math/index.ts';

import { RendererQueuePhase } from './renderer-queue-phase.ts';
import { ToneMapper } from './tone-mapper.ts';

import type {
    RenderFramePacket,
    RenderFrameResources,
    RenderFrameDrawList,
} from './types.ts';

function createRenderPipeline() {
    return {} as unknown as GPURenderPipeline;
}

function createFramePacket(instanceIndexToBatchIndex: number[]) {
    const framePacket: RenderFramePacket = {
        clearColor: new Color(),
        msaaSampleCount: 1,
        toneMapper: ToneMapper.PBR_NEUTRAL,
        cameraUniformArray: new Float32Array(20),
        instanceCount: instanceIndexToBatchIndex.length,
        instanceWorldMatrixArray: new Float32Array(16 * instanceIndexToBatchIndex.length),
        instanceIndexToBatchIndex,
        batches: [],
        ambientLuminance: new Color(),
        directionalLightCount: 0,
        directionalLightArray: new Float32Array(64),
        pointLightCount: 0,
        pointLightArray: new Float32Array(64),
        spotLightCount: 0,
        spotLightArray: new Float32Array(128),
    };

    return framePacket;
}

function createFrameResources(batchRenderPipelines: GPURenderPipeline[]) {
    const frameResources: RenderFrameResources = {
        msaaTextureView: null,
        hdrTextureView: {} as unknown as GPUTextureView,
        hdrTextureBindGroup: {} as unknown as GPUBindGroup,
        depthTextureView: {} as unknown as GPUTextureView,
        cameraBindGroup: {} as unknown as GPUBindGroup,
        instanceBindGroup: {} as unknown as GPUBindGroup,
        batchRecords: batchRenderPipelines.map((renderPipeline) => ({
            renderPipeline,
            materialBindGroup: null,
            vertexBuffers: [],
            indexBuffer: null,
            indexFormat: null,
            drawCount: 0,
        })),
        lightsBindGroup: {} as unknown as GPUBindGroup,
        toneMappingRenderPipeline: createRenderPipeline(),
    };

    return frameResources;
}

function readDraws(frameDrawList: RenderFrameDrawList) {
    return {
        instanceIndices: frameDrawList.drawIndexToInstanceIndex.slice(0, frameDrawList.drawCount),
        batchIndices: frameDrawList.drawIndexToBatchIndex.slice(0, frameDrawList.drawCount),
    };
}

describe('RendererQueuePhase', () => {
    describe('execute()', () => {
        it('returns the same frame draw list on every call', () => {
            const queuePhase = new RendererQueuePhase();
            const framePacket = createFramePacket([]);
            const frameResources = createFrameResources([]);

            const frameDrawListA = queuePhase.execute(framePacket, frameResources);
            const frameDrawListB = queuePhase.execute(framePacket, frameResources);

            assert.equal(frameDrawListA, frameDrawListB);
        });

        it('reports no draws for a frame without instances', () => {
            const queuePhase = new RendererQueuePhase();

            const frameDrawList = queuePhase.execute(createFramePacket([]), createFrameResources([]));

            assert.equal(frameDrawList.drawCount, 0);
        });

        it('lists one draw for each instance', () => {
            const queuePhase = new RendererQueuePhase();
            const renderPipelineA = createRenderPipeline();
            const renderPipelineB = createRenderPipeline();

            const frameDrawList = queuePhase.execute(
                createFramePacket([0, 1, 1, 0, 1]),
                createFrameResources([renderPipelineA, renderPipelineB]),
            );

            assert.equal(frameDrawList.drawCount, 5);
        });

        it('keeps the instances of one batch in the order of their indices', () => {
            const queuePhase = new RendererQueuePhase();
            const renderPipeline = createRenderPipeline();

            const frameDrawList = queuePhase.execute(
                createFramePacket([0, 0, 0]),
                createFrameResources([renderPipeline]),
            );

            assert.deepEqual(readDraws(frameDrawList), {
                instanceIndices: [0, 1, 2],
                batchIndices: [0, 0, 0],
            });
        });

        it('places the batches of one render pipeline next to each other', () => {
            const queuePhase = new RendererQueuePhase();
            const renderPipelineA = createRenderPipeline();
            const renderPipelineB = createRenderPipeline();

            const frameDrawList = queuePhase.execute(
                createFramePacket([0, 1, 2]),
                createFrameResources([renderPipelineA, renderPipelineB, renderPipelineA]),
            );

            assert.deepEqual(readDraws(frameDrawList), {
                instanceIndices: [0, 2, 1],
                batchIndices: [0, 2, 1],
            });
        });

        it('places the instances of one batch next to each other within their render pipeline', () => {
            const queuePhase = new RendererQueuePhase();
            const renderPipelineA = createRenderPipeline();
            const renderPipelineB = createRenderPipeline();

            const frameDrawList = queuePhase.execute(
                createFramePacket([0, 1, 2, 0]),
                createFrameResources([renderPipelineA, renderPipelineB, renderPipelineA]),
            );

            assert.deepEqual(readDraws(frameDrawList), {
                instanceIndices: [0, 3, 2, 1],
                batchIndices: [0, 0, 2, 1],
            });
        });

        it('orders the render pipelines by the first batch that uses each of them', () => {
            const queuePhase = new RendererQueuePhase();
            const renderPipelineA = createRenderPipeline();
            const renderPipelineB = createRenderPipeline();

            const frameDrawList = queuePhase.execute(
                createFramePacket([1, 0, 1]),
                createFrameResources([renderPipelineB, renderPipelineA]),
            );

            assert.deepEqual(readDraws(frameDrawList), {
                instanceIndices: [1, 0, 2],
                batchIndices: [0, 1, 1],
            });
        });

        it('orders the batches of one render pipeline by their indices', () => {
            const queuePhase = new RendererQueuePhase();
            const renderPipeline = createRenderPipeline();

            const frameDrawList = queuePhase.execute(
                createFramePacket([1, 0, 1, 0]),
                createFrameResources([renderPipeline, renderPipeline]),
            );

            assert.deepEqual(readDraws(frameDrawList), {
                instanceIndices: [1, 3, 0, 2],
                batchIndices: [0, 0, 1, 1],
            });
        });

        it('lists only the draws of the current frame after a frame with more instances', () => {
            const queuePhase = new RendererQueuePhase();
            const renderPipelineA = createRenderPipeline();
            const renderPipelineB = createRenderPipeline();

            queuePhase.execute(
                createFramePacket([0, 1, 2, 0]),
                createFrameResources([renderPipelineA, renderPipelineB, renderPipelineA]),
            );

            const frameDrawList = queuePhase.execute(
                createFramePacket([1, 0]),
                createFrameResources([renderPipelineA, renderPipelineB]),
            );

            assert.deepEqual(readDraws(frameDrawList), {
                instanceIndices: [1, 0],
                batchIndices: [0, 1],
            });
        });

        it('forgets the batches and the render pipelines of the previous frame', () => {
            const queuePhase = new RendererQueuePhase();
            const renderPipelineA = createRenderPipeline();
            const renderPipelineB = createRenderPipeline();
            const renderPipelineC = createRenderPipeline();

            queuePhase.execute(
                createFramePacket([0, 1, 2]),
                createFrameResources([renderPipelineA, renderPipelineB, renderPipelineA]),
            );

            const frameDrawList = queuePhase.execute(
                createFramePacket([0, 0]),
                createFrameResources([renderPipelineC]),
            );

            assert.deepEqual(readDraws(frameDrawList), {
                instanceIndices: [0, 1],
                batchIndices: [0, 0],
            });
        });
    });
});
