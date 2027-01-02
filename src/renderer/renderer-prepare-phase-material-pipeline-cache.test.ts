import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from '../math/index.ts';

import { RenderDevice } from '../gpu/index.ts';

import {
    VertexAttribute,
    VertexAttributeName,
    VertexFormat,
} from '../geometry/index.ts';

import { Material, type MaterialShaderDescriptor } from '../materials/index.ts';

import { RendererPreparePhaseRenderTargetResources } from './renderer-prepare-phase-render-target-resources.ts';
import { RendererPreparePhaseCameraResources } from './renderer-prepare-phase-camera-resources.ts';
import { RendererPreparePhaseInstanceResources } from './renderer-prepare-phase-instance-resources.ts';
import { RendererPreparePhaseLightResources } from './renderer-prepare-phase-light-resources.ts';
import { RendererPreparePhaseTextureCache } from './renderer-prepare-phase-texture-cache.ts';
import { RendererPreparePhaseTextureSamplerCache } from './renderer-prepare-phase-texture-sampler-cache.ts';
import { RendererPreparePhaseMaterialBindGroupCache } from './renderer-prepare-phase-material-bind-group-cache.ts';
import { RendererPreparePhaseMaterialPipelineCache } from './renderer-prepare-phase-material-pipeline-cache.ts';
import { ToneMapper } from './tone-mapper.ts';

import type { RendererPreparePhaseTextureMipLevelGenerator } from './renderer-prepare-phase-texture-mip-level-generator.ts';
import type { RenderFramePacket } from './types.ts';

import { assertArrayIdentical, createFakeGPUDevice } from '../testing/index.ts';

const PLAIN_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    code: 'plain',
    vertexStageEntryPoint: 'plainVertexStage',
    fragmentStageEntryPoint: 'plainFragmentStage',
    requiredAttributeNames: Object.freeze([VertexAttributeName.POSITION, VertexAttributeName.UV]),
    parametersByteSize: 0,
    sampledTextureCount: 0,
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

class ShaderMaterial extends Material {
    #shader: Readonly<MaterialShaderDescriptor>;

    constructor(shader: Readonly<MaterialShaderDescriptor>) {
        super();

        this.#shader = shader;
    }

    override get shader() {
        return this.#shader;
    }
}

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const renderTargetResources = new RendererPreparePhaseRenderTargetResources(renderDevice);
    const cameraResources = new RendererPreparePhaseCameraResources(renderDevice);
    const instanceResources = new RendererPreparePhaseInstanceResources(renderDevice);
    const lightResources = new RendererPreparePhaseLightResources(renderDevice);

    const mipLevelGenerator = {
        generate: () => {},
    } as unknown as RendererPreparePhaseTextureMipLevelGenerator;

    const textureCache = new RendererPreparePhaseTextureCache(renderDevice, mipLevelGenerator);
    const textureSamplerCache = new RendererPreparePhaseTextureSamplerCache(renderDevice);

    const materialBindGroupCache = new RendererPreparePhaseMaterialBindGroupCache(
        renderDevice,
        textureCache,
        textureSamplerCache,
    );

    const materialPipelineCache = new RendererPreparePhaseMaterialPipelineCache(
        renderDevice,
        renderTargetResources,
        cameraResources,
        instanceResources,
        lightResources,
        materialBindGroupCache,
    );

    return {
        materialPipelineCache,
        renderTargetResources,
        cameraResources,
        instanceResources,
        lightResources,
        materialBindGroupCache,
        ...fakeDevice,
    };
}

function createAttributes() {
    return [
        new VertexAttribute(new Array(12).fill(0), VertexFormat.FLOAT32X3),
        new VertexAttribute(new Array(8).fill(0), VertexFormat.FLOAT32X2),
    ];
}

function createFramePacket(msaaSampleCount: number) {
    const framePacket: RenderFramePacket = {
        clearColor: new Color(),
        msaaSampleCount,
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

describe('RendererPreparePhaseMaterialPipelineCache', () => {
    describe('getOrCreateRenderPipeline()', () => {
        it('describes a render pipeline by the shader, the formats of the attributes, and the render targets', () => {
            const { materialPipelineCache, shaderModules, pipelineLayouts, renderPipelines } = createSubject();
            const material = new ShaderMaterial(PLAIN_SHADER);

            const renderPipeline = materialPipelineCache.getOrCreateRenderPipeline(material, createAttributes());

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

        it('returns the same render pipeline for materials of one shader and attributes of the same formats', () => {
            const { materialPipelineCache, shaderModules, renderPipelines } = createSubject();
            const materialA = new ShaderMaterial(PLAIN_SHADER);
            const materialB = new ShaderMaterial(PLAIN_SHADER);

            const renderPipelineA = materialPipelineCache.getOrCreateRenderPipeline(materialA, createAttributes());
            const renderPipelineB = materialPipelineCache.getOrCreateRenderPipeline(materialB, createAttributes());

            assert.equal(renderPipelineB, renderPipelineA);
            assert.equal(shaderModules.length, 1);
            assert.equal(renderPipelines.length, 1);
        });

        it('creates a render pipeline with a shader module and a layout of its own for each shader', () => {
            const { materialPipelineCache, shaderModules, pipelineLayouts, renderPipelines } = createSubject();
            const materialA = new ShaderMaterial(PLAIN_SHADER);
            const materialB = new ShaderMaterial(LIGHT_SHADER);
            const attributes = createAttributes();

            const renderPipelineA = materialPipelineCache.getOrCreateRenderPipeline(materialA, attributes);
            const renderPipelineB = materialPipelineCache.getOrCreateRenderPipeline(materialB, attributes);

            assert.notEqual(renderPipelineB, renderPipelineA);
            assert.deepEqual(shaderModules.map((shaderModule) => shaderModule.code), ['plain', 'light']);
            assert.equal(renderPipelines[1].descriptor.vertex.module, shaderModules[1]);
            assert.equal(pipelineLayouts.length, 2);
            assert.equal(renderPipelines[1].descriptor.layout, pipelineLayouts[1]);
        });

        it('creates a render pipeline for attributes of other formats from the same shader module and layout', () => {
            const { materialPipelineCache, shaderModules, pipelineLayouts, renderPipelines } = createSubject();
            const material = new ShaderMaterial(PLAIN_SHADER);
            const [attributeA, attributeB] = createAttributes();

            materialPipelineCache.getOrCreateRenderPipeline(material, [attributeA, attributeB]);
            materialPipelineCache.getOrCreateRenderPipeline(material, [attributeB, attributeB]);
            materialPipelineCache.getOrCreateRenderPipeline(material, [attributeA, attributeA]);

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
            const material = new ShaderMaterial(PLAIN_SHADER);
            const attributes = createAttributes();

            const [renderPipelineA, renderPipelineB, renderPipelineC] = [1, 4, 1].map((msaaSampleCount) => {
                renderTargetResources.update(createFramePacket(msaaSampleCount), 800, 600);

                return materialPipelineCache.getOrCreateRenderPipeline(material, attributes);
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
            const { materialPipelineCache, cameraResources, instanceResources, pipelineLayouts } = createSubject();
            const material = new ShaderMaterial(PLAIN_SHADER);

            materialPipelineCache.getOrCreateRenderPipeline(material, createAttributes());

            assertArrayIdentical(pipelineLayouts[0].bindGroupLayouts, [
                cameraResources.bindGroupLayout,
                instanceResources.bindGroupLayout,
            ]);
        });

        it('lays out the material at the index 2 for a shader with parameters', () => {
            const {
                materialPipelineCache,
                cameraResources,
                instanceResources,
                materialBindGroupCache,
                pipelineLayouts,
            } = createSubject();

            const material = new ShaderMaterial(PARAMETER_SHADER);

            materialPipelineCache.getOrCreateRenderPipeline(material, createAttributes());

            assertArrayIdentical(pipelineLayouts[0].bindGroupLayouts, [
                cameraResources.bindGroupLayout,
                instanceResources.bindGroupLayout,
                materialBindGroupCache.getOrCreateBindGroupLayout(material),
            ]);
        });

        it('lays out the material at the index 2 and the lights at the index 3 for a shader with both', () => {
            const {
                materialPipelineCache,
                cameraResources,
                instanceResources,
                materialBindGroupCache,
                lightResources,
                pipelineLayouts,
            } = createSubject();

            const material = new ShaderMaterial(PARAMETER_AND_LIGHT_SHADER);

            materialPipelineCache.getOrCreateRenderPipeline(material, createAttributes());

            assertArrayIdentical(pipelineLayouts[0].bindGroupLayouts, [
                cameraResources.bindGroupLayout,
                instanceResources.bindGroupLayout,
                materialBindGroupCache.getOrCreateBindGroupLayout(material),
                lightResources.bindGroupLayout,
            ]);
        });

        it('lays out the lights at the index 3 and leaves the index 2 empty for a shader with lights only', () => {
            const {
                materialPipelineCache,
                cameraResources,
                instanceResources,
                lightResources,
                pipelineLayouts,
            } = createSubject();

            const material = new ShaderMaterial(LIGHT_SHADER);

            materialPipelineCache.getOrCreateRenderPipeline(material, createAttributes());

            const [pipelineLayout] = pipelineLayouts;

            assertArrayIdentical(pipelineLayout.bindGroupLayouts.map((bindGroupLayout) => bindGroupLayout ?? null), [
                cameraResources.bindGroupLayout,
                instanceResources.bindGroupLayout,
                null,
                lightResources.bindGroupLayout,
            ]);
        });
    });
});
