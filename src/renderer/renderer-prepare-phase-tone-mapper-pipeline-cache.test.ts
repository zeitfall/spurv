import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RenderDevice } from '../gpu/index.ts';

import { RendererPreparePhaseRenderTargetResources } from './renderer-prepare-phase-render-target-resources.ts';
import { RendererPreparePhaseToneMapperPipelineCache } from './renderer-prepare-phase-tone-mapper-pipeline-cache.ts';
import { getToneMapperShader } from './tone-mapper-shaders.ts';
import { ToneMapper } from './tone-mapper.ts';

import { assertArrayIdentical, createFakeGPUDevice } from '../testing/index.ts';

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const renderTargetResources = new RendererPreparePhaseRenderTargetResources(renderDevice);

    const toneMapperPipelineCache = new RendererPreparePhaseToneMapperPipelineCache(
        renderDevice,
        renderTargetResources,
    );

    return { toneMapperPipelineCache, renderTargetResources, ...fakeDevice };
}

describe('RendererPreparePhaseToneMapperPipelineCache', () => {
    describe('getOrCreateRenderPipeline()', () => {
        it('describes a render pipeline by the shader of the tone mapper and the view format of the canvas', () => {
            const { toneMapperPipelineCache, shaderModules, renderPipelines } = createSubject();
            const shader = getToneMapperShader(ToneMapper.ACES);

            const renderPipeline = toneMapperPipelineCache.getOrCreateRenderPipeline(ToneMapper.ACES);

            const { vertex, fragment, depthStencil } = renderPipelines[0].descriptor;

            assert.equal(renderPipeline, renderPipelines[0]);
            assert.equal(shaderModules[0].code, shader.code);
            assert.equal(vertex.module, shaderModules[0]);
            assert.equal(vertex.entryPoint, shader.vertexStageEntryPoint);
            assert.equal(vertex.buffers ?? null, null);
            assert.ok(fragment);
            assert.equal(fragment.module, shaderModules[0]);
            assert.equal(fragment.entryPoint, shader.fragmentStageEntryPoint);
            assert.deepEqual(fragment.targets, [{ format: 'rgba8unorm-srgb' }]);
            assert.equal(depthStencil ?? null, null);
        });

        it('creates the render pipeline of each tone mapper once', () => {
            const { toneMapperPipelineCache, shaderModules, renderPipelines } = createSubject();

            const renderPipelineA = toneMapperPipelineCache.getOrCreateRenderPipeline(ToneMapper.ACES);
            const renderPipelineB = toneMapperPipelineCache.getOrCreateRenderPipeline(ToneMapper.AGX);
            const renderPipelineC = toneMapperPipelineCache.getOrCreateRenderPipeline(ToneMapper.ACES);

            assert.equal(renderPipelines.length, 2);
            assert.equal(shaderModules[0].code, getToneMapperShader(ToneMapper.ACES).code);
            assert.equal(shaderModules[1].code, getToneMapperShader(ToneMapper.AGX).code);
            assert.notEqual(renderPipelineB, renderPipelineA);
            assert.equal(renderPipelineC, renderPipelineA);
        });

        it('shares one layout with the bind group layout of the HDR texture between the render pipelines', () => {
            const {
                toneMapperPipelineCache,
                renderTargetResources,
                pipelineLayouts,
                renderPipelines,
            } = createSubject();

            toneMapperPipelineCache.getOrCreateRenderPipeline(ToneMapper.ACES);
            toneMapperPipelineCache.getOrCreateRenderPipeline(ToneMapper.AGX);

            assert.equal(pipelineLayouts.length, 1);
            assertArrayIdentical(pipelineLayouts[0].bindGroupLayouts, [renderTargetResources.hdrTextureBindGroupLayout]);
            assert.equal(renderPipelines[0].descriptor.layout, pipelineLayouts[0]);
            assert.equal(renderPipelines[1].descriptor.layout, pipelineLayouts[0]);
        });
    });
});
