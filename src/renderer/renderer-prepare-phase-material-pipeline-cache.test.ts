import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RenderDevice } from '../gpu/index.ts';

import {
    VertexAttribute,
    VertexAttributeName,
    VertexFormat,
} from '../geometry/index.ts';

import { ShaderBindGroupIndex } from '../shaders/index.ts';

import type { MaterialShaderDescriptor } from '../materials/index.ts';

import { RendererPreparePhaseMaterialPipelineCache } from './renderer-prepare-phase-material-pipeline-cache.ts';
import { RendererPreparePhaseRenderTargetResources } from './renderer-prepare-phase-render-target-resources.ts';

import { assertArrayIdentical, createFakeGPUDevice } from '../testing/index.ts';

const PLAIN_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    code: 'plain',
    vertexStageEntryPoint: 'plainVertexStage',
    fragmentStageEntryPoint: 'plainFragmentStage',
    requiredAttributeNames: Object.freeze([VertexAttributeName.POSITION, VertexAttributeName.UV]),
    parametersByteSize: 0,
    requiresLights: false,
});

const PARAMETER_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    ...PLAIN_SHADER,
    code: 'parameter',
    parametersByteSize: 16,
});

const PARAMETER_AND_LIGHT_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    ...PARAMETER_SHADER,
    code: 'parameterAndLight',
    requiresLights: true,
});

const LIGHT_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    ...PLAIN_SHADER,
    code: 'light',
    requiresLights: true,
});

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const renderTargetResources = new RendererPreparePhaseRenderTargetResources(renderDevice);

    const bindGroupLayoutByIndex = {
        [ShaderBindGroupIndex.CAMERA]: renderDevice.createBindGroupLayout({ entries: [] }),
        [ShaderBindGroupIndex.INSTANCES]: renderDevice.createBindGroupLayout({ entries: [] }),
        [ShaderBindGroupIndex.MATERIAL]: renderDevice.createBindGroupLayout({ entries: [] }),
        [ShaderBindGroupIndex.LIGHTS]: renderDevice.createBindGroupLayout({ entries: [] }),
    };

    const materialPipelineCache = new RendererPreparePhaseMaterialPipelineCache(
        renderDevice,
        renderTargetResources,
        bindGroupLayoutByIndex,
    );

    return { materialPipelineCache, renderTargetResources, bindGroupLayoutByIndex, ...fakeDevice };
}

function createAttributes() {
    return [
        new VertexAttribute(new Array(12).fill(0), VertexFormat.FLOAT32X3),
        new VertexAttribute(new Array(8).fill(0), VertexFormat.FLOAT32X2),
    ];
}

describe('RendererPreparePhaseMaterialPipelineCache', () => {
    describe('getOrCreateRenderPipeline()', () => {
        it('describes a render pipeline by the shader, the formats of the attributes, and the render targets', () => {
            const { materialPipelineCache, shaderModules, pipelineLayouts, renderPipelines } = createSubject();

            const renderPipeline = materialPipelineCache.getOrCreateRenderPipeline(PLAIN_SHADER, createAttributes());

            const { layout, vertex, fragment, primitive, multisample, depthStencil } = renderPipelines[0].descriptor;

            assert.equal(renderPipeline, renderPipelines[0]);
            assert.equal(shaderModules[0].code, 'plain');
            assert.equal(layout, pipelineLayouts[0]);
            assert.equal(vertex.module, shaderModules[0]);
            assert.equal(vertex.entryPoint, 'plainVertexStage');
            assert.deepEqual(vertex.buffers, [
                {
                    arrayStride: 12,
                    stepMode: 'vertex',
                    attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
                },
                {
                    arrayStride: 8,
                    stepMode: 'vertex',
                    attributes: [{ shaderLocation: 2, offset: 0, format: 'float32x2' }],
                },
            ]);
            assert.ok(fragment);
            assert.equal(fragment.module, shaderModules[0]);
            assert.equal(fragment.entryPoint, 'plainFragmentStage');
            assert.deepEqual(fragment.targets, [{ format: 'rgba16float' }]);
            assert.deepEqual(primitive, { topology: 'triangle-list', cullMode: 'back' });
            assert.deepEqual(multisample, { count: 1 });
            assert.deepEqual(depthStencil, {
                format: 'depth32float',
                depthCompare: 'greater-equal',
                depthWriteEnabled: true,
            });
        });

        it('returns the same render pipeline for one shader and attributes of the same formats', () => {
            const { materialPipelineCache, shaderModules, renderPipelines } = createSubject();

            const renderPipelineA = materialPipelineCache.getOrCreateRenderPipeline(PLAIN_SHADER, createAttributes());
            const renderPipelineB = materialPipelineCache.getOrCreateRenderPipeline(PLAIN_SHADER, createAttributes());

            assert.equal(renderPipelineB, renderPipelineA);
            assert.equal(shaderModules.length, 1);
            assert.equal(renderPipelines.length, 1);
        });

        it('creates a render pipeline with a shader module and a layout of its own for each shader', () => {
            const { materialPipelineCache, shaderModules, pipelineLayouts, renderPipelines } = createSubject();
            const attributes = createAttributes();

            const renderPipelineA = materialPipelineCache.getOrCreateRenderPipeline(PLAIN_SHADER, attributes);
            const renderPipelineB = materialPipelineCache.getOrCreateRenderPipeline(LIGHT_SHADER, attributes);

            assert.notEqual(renderPipelineB, renderPipelineA);
            assert.deepEqual(shaderModules.map((shaderModule) => shaderModule.code), ['plain', 'light']);
            assert.equal(renderPipelines[1].descriptor.vertex.module, shaderModules[1]);
            assert.equal(pipelineLayouts.length, 2);
            assert.equal(renderPipelines[1].descriptor.layout, pipelineLayouts[1]);
        });

        it('creates a render pipeline for attributes of other formats from the same shader module and layout', () => {
            const { materialPipelineCache, shaderModules, pipelineLayouts, renderPipelines } = createSubject();
            const [attributeA, attributeB] = createAttributes();

            materialPipelineCache.getOrCreateRenderPipeline(PLAIN_SHADER, [attributeA, attributeB]);
            materialPipelineCache.getOrCreateRenderPipeline(PLAIN_SHADER, [attributeB, attributeB]);
            materialPipelineCache.getOrCreateRenderPipeline(PLAIN_SHADER, [attributeA, attributeA]);

            const [positionBufferLayout] = [...renderPipelines[1].descriptor.vertex.buffers ?? []];

            assert.equal(renderPipelines.length, 3);
            assert.equal(shaderModules.length, 1);
            assert.equal(pipelineLayouts.length, 1);
            assert.deepEqual(positionBufferLayout, {
                arrayStride: 8,
                stepMode: 'vertex',
                attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x2' }],
            });
        });

        it('creates and retains a render pipeline for each MSAA sample count of the render targets', () => {
            const { materialPipelineCache, renderTargetResources, shaderModules, renderPipelines } = createSubject();
            const attributes = createAttributes();

            const [renderPipelineA, renderPipelineB, renderPipelineC] = [1, 4, 1].map((msaaSampleCount) => {
                renderTargetResources.update(800, 600, msaaSampleCount);

                return materialPipelineCache.getOrCreateRenderPipeline(PLAIN_SHADER, attributes);
            });

            assert.notEqual(renderPipelineB, renderPipelineA);
            assert.equal(renderPipelineC, renderPipelineA);
            assert.equal(shaderModules.length, 1);
            assert.deepEqual(renderPipelines.map(({ descriptor }) => descriptor.multisample), [
                { count: 1 },
                { count: 4 },
            ]);
        });

        it('lays out only the camera and the instances for a shader without parameters and lights', () => {
            const { materialPipelineCache, bindGroupLayoutByIndex, pipelineLayouts } = createSubject();

            materialPipelineCache.getOrCreateRenderPipeline(PLAIN_SHADER, createAttributes());

            assertArrayIdentical(pipelineLayouts[0].bindGroupLayouts, [
                bindGroupLayoutByIndex[ShaderBindGroupIndex.CAMERA],
                bindGroupLayoutByIndex[ShaderBindGroupIndex.INSTANCES],
            ]);
        });

        it('lays out the material at the index 2 for a shader with parameters', () => {
            const { materialPipelineCache, bindGroupLayoutByIndex, pipelineLayouts } = createSubject();

            materialPipelineCache.getOrCreateRenderPipeline(PARAMETER_SHADER, createAttributes());

            assertArrayIdentical(pipelineLayouts[0].bindGroupLayouts, [
                bindGroupLayoutByIndex[ShaderBindGroupIndex.CAMERA],
                bindGroupLayoutByIndex[ShaderBindGroupIndex.INSTANCES],
                bindGroupLayoutByIndex[ShaderBindGroupIndex.MATERIAL],
            ]);
        });

        it('lays out the material at the index 2 and the lights at the index 3 for a shader with both', () => {
            const { materialPipelineCache, bindGroupLayoutByIndex, pipelineLayouts } = createSubject();

            materialPipelineCache.getOrCreateRenderPipeline(PARAMETER_AND_LIGHT_SHADER, createAttributes());

            assertArrayIdentical(pipelineLayouts[0].bindGroupLayouts, [
                bindGroupLayoutByIndex[ShaderBindGroupIndex.CAMERA],
                bindGroupLayoutByIndex[ShaderBindGroupIndex.INSTANCES],
                bindGroupLayoutByIndex[ShaderBindGroupIndex.MATERIAL],
                bindGroupLayoutByIndex[ShaderBindGroupIndex.LIGHTS],
            ]);
        });

        it('lays out the lights at the index 3 and leaves the index 2 empty for a shader with lights only', () => {
            const { materialPipelineCache, bindGroupLayoutByIndex, pipelineLayouts } = createSubject();

            materialPipelineCache.getOrCreateRenderPipeline(LIGHT_SHADER, createAttributes());

            const [pipelineLayout] = pipelineLayouts;

            assertArrayIdentical(pipelineLayout.bindGroupLayouts.map((bindGroupLayout) => bindGroupLayout ?? null), [
                bindGroupLayoutByIndex[ShaderBindGroupIndex.CAMERA],
                bindGroupLayoutByIndex[ShaderBindGroupIndex.INSTANCES],
                null,
                bindGroupLayoutByIndex[ShaderBindGroupIndex.LIGHTS],
            ]);
        });
    });
});
