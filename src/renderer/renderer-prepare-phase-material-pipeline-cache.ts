import type { RenderDevice } from '../gpu/index.ts';

import { getVertexFormatByteSize, type VertexAttribute } from '../geometry/index.ts';

import { getVertexAttributeShaderLocation, ShaderBindGroupIndex } from '../shaders/index.ts';

import type { Material, MaterialShaderDescriptor } from '../materials/index.ts';

import type { RendererPreparePhaseRenderTargetResources } from './renderer-prepare-phase-render-target-resources.ts';
import type { RendererPreparePhaseCameraResources } from './renderer-prepare-phase-camera-resources.ts';
import type { RendererPreparePhaseInstanceResources } from './renderer-prepare-phase-instance-resources.ts';
import type { RendererPreparePhaseLightResources } from './renderer-prepare-phase-light-resources.ts';
import type { RendererPreparePhaseMaterialBindGroupCache } from './renderer-prepare-phase-material-bind-group-cache.ts';

class RendererPreparePhaseMaterialPipelineCache {
    #renderDevice: RenderDevice;

    #renderTargetResources: RendererPreparePhaseRenderTargetResources;
    #cameraResources: RendererPreparePhaseCameraResources;
    #instanceResources: RendererPreparePhaseInstanceResources;
    #lightResources: RendererPreparePhaseLightResources;
    #materialBindGroupCache: RendererPreparePhaseMaterialBindGroupCache;

    #shaderModules: WeakMap<MaterialShaderDescriptor, GPUShaderModule>;

    #renderPipelineLayouts: WeakMap<MaterialShaderDescriptor, GPUPipelineLayout>;
    #renderPipelines: WeakMap<MaterialShaderDescriptor, Map<string, GPURenderPipeline>>;

    constructor(
        renderDevice: RenderDevice,
        renderTargetResources: RendererPreparePhaseRenderTargetResources,
        cameraResources: RendererPreparePhaseCameraResources,
        instanceResources: RendererPreparePhaseInstanceResources,
        lightResources: RendererPreparePhaseLightResources,
        materialBindGroupCache: RendererPreparePhaseMaterialBindGroupCache,
    ) {
        this.#renderDevice = renderDevice;

        this.#renderTargetResources = renderTargetResources;
        this.#cameraResources = cameraResources;
        this.#instanceResources = instanceResources;
        this.#lightResources = lightResources;
        this.#materialBindGroupCache = materialBindGroupCache;

        this.#shaderModules = new WeakMap();

        this.#renderPipelineLayouts = new WeakMap();
        this.#renderPipelines = new WeakMap();
    }

    getOrCreateRenderPipeline(material: Material, attributes: VertexAttribute[]) {
        let renderPipelineByKey = this.#renderPipelines.get(material.shader) ?? null;

        if (renderPipelineByKey === null) {
            renderPipelineByKey = new Map();

            this.#renderPipelines.set(material.shader, renderPipelineByKey);
        }

        const renderPipelineKey = this.#getRenderPipelineKey(attributes);
        let renderPipeline = renderPipelineByKey.get(renderPipelineKey) ?? null;

        if (renderPipeline !== null) {
            return renderPipeline;
        }

        const shaderModule = this.#getOrCreateShaderModule(material);

        const vertexBufferLayouts = this.#getRenderPipelineVertexBufferLayouts(material, attributes);

        renderPipeline = this.#renderDevice.createRenderPipeline({
            layout: this.#getOrCreateRenderPipelineLayout(material),
            vertex: {
                module: shaderModule,
                entryPoint: material.shader.vertexStageEntryPoint,
                buffers: vertexBufferLayouts,
            },
            fragment: {
                module: shaderModule,
                entryPoint: material.shader.fragmentStageEntryPoint,
                targets: [{ format: this.#renderTargetResources.hdrTextureFormat }],
            },
            primitive: {
                topology: 'triangle-list',
                cullMode: 'back',
            },
            multisample: {
                count: this.#renderTargetResources.msaaSampleCount,
            },
            depthStencil: {
                format: this.#renderTargetResources.depthTextureFormat,
                depthCompare: 'greater-equal',
                depthWriteEnabled: true,
            },
        });

        renderPipelineByKey.set(renderPipelineKey, renderPipeline);

        return renderPipeline;
    }

    #getRenderPipelineKey(attributes: VertexAttribute[]) {
        return attributes
            .map((attribute) => attribute.format.toString())
            .concat(this.#renderTargetResources.msaaSampleCount.toString())
            .join('-');
    }

    #getRenderPipelineVertexBufferLayouts(material: Material, attributes: VertexAttribute[]) {
        const vertexBufferLayouts: GPUVertexBufferLayout[] = [];

        for (let attributeIndex = 0; attributeIndex < attributes.length; attributeIndex++) {
            const attribute = attributes[attributeIndex];
            const attributeName = material.shader.requiredAttributeNames[attributeIndex];

            vertexBufferLayouts.push({
                arrayStride: getVertexFormatByteSize(attribute.format),
                stepMode: 'vertex',
                attributes: [
                    {
                        shaderLocation: getVertexAttributeShaderLocation(attributeName),
                        offset: 0,
                        format: attribute.format,
                    },
                ],
            });
        }

        return vertexBufferLayouts;
    }

    #getOrCreateRenderPipelineLayout(material: Material) {
        let renderPipelineLayout = this.#renderPipelineLayouts.get(material.shader) ?? null;

        if (renderPipelineLayout !== null) {
            return renderPipelineLayout;
        }

        const bindGroupLayouts: GPUBindGroupLayout[] = [];

        bindGroupLayouts[ShaderBindGroupIndex.CAMERA] = this.#cameraResources.bindGroupLayout;
        bindGroupLayouts[ShaderBindGroupIndex.INSTANCES] = this.#instanceResources.bindGroupLayout;

        const materialBindGroupLayout = this.#materialBindGroupCache.getOrCreateBindGroupLayout(material);

        if (materialBindGroupLayout !== null) {
            bindGroupLayouts[ShaderBindGroupIndex.MATERIAL] = materialBindGroupLayout;
        }

        if (material.shader.requiresLights) {
            bindGroupLayouts[ShaderBindGroupIndex.LIGHTS] = this.#lightResources.bindGroupLayout;
        }

        renderPipelineLayout = this.#renderDevice.createPipelineLayout({ bindGroupLayouts });

        this.#renderPipelineLayouts.set(material.shader, renderPipelineLayout);

        return renderPipelineLayout;
    }

    #getOrCreateShaderModule(material: Material) {
        let shaderModule = this.#shaderModules.get(material.shader) ?? null;

        if (shaderModule === null) {
            shaderModule = this.#renderDevice.createShaderModule(material.shader.code);

            this.#shaderModules.set(material.shader, shaderModule);
        }

        return shaderModule;
    }
}

export { RendererPreparePhaseMaterialPipelineCache };
