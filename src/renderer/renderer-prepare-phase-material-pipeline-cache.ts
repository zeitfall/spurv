import type { RenderDevice } from '../gpu/index.ts';

import { getVertexFormatByteSize, type VertexAttribute } from '../geometry/index.ts';

import { getVertexAttributeShaderLocation, ShaderBindGroupIndex } from '../shaders/index.ts';

import type { MaterialShaderDescriptor } from '../materials/index.ts';

import type { RendererPreparePhaseRenderTargetResources } from './renderer-prepare-phase-render-target-resources.ts';

class RendererPreparePhaseMaterialPipelineCache {
    #renderDevice: RenderDevice;

    #renderTargetResources: RendererPreparePhaseRenderTargetResources;

    #bindGroupLayouts: Record<ShaderBindGroupIndex, GPUBindGroupLayout>;

    #shaderModules: WeakMap<MaterialShaderDescriptor, GPUShaderModule>;

    #renderPipelineLayouts: WeakMap<MaterialShaderDescriptor, GPUPipelineLayout>;
    #renderPipelines: WeakMap<MaterialShaderDescriptor, Map<string, GPURenderPipeline>>;

    constructor(
        renderDevice: RenderDevice,
        renderTargetResources: RendererPreparePhaseRenderTargetResources,
        bindGroupLayouts: Record<ShaderBindGroupIndex, GPUBindGroupLayout>,
    ) {
        this.#renderDevice = renderDevice;

        this.#renderTargetResources = renderTargetResources;

        this.#bindGroupLayouts = bindGroupLayouts;

        this.#shaderModules = new WeakMap();

        this.#renderPipelineLayouts = new WeakMap();
        this.#renderPipelines = new WeakMap();
    }

    getOrCreateRenderPipeline(shader: MaterialShaderDescriptor, attributes: VertexAttribute[]) {
        let renderPipelineByKey = this.#renderPipelines.get(shader) ?? null;

        if (renderPipelineByKey === null) {
            renderPipelineByKey = new Map();

            this.#renderPipelines.set(shader, renderPipelineByKey);
        }

        let renderPipelineKey = `${this.#renderTargetResources.msaaSampleCount}:`;

        for (const attribute of attributes) {
            renderPipelineKey += `${attribute.format}:`;
        }

        let renderPipeline = renderPipelineByKey.get(renderPipelineKey) ?? null;

        if (renderPipeline !== null) {
            return renderPipeline;
        }

        const attributeCount = attributes.length;

        const renderPipelineVertexBufferLayouts: GPUVertexBufferLayout[] = [];

        for (let attributeIndex = 0; attributeIndex < attributeCount; attributeIndex++) {
            const attribute = attributes[attributeIndex];
            const attributeName = shader.requiredAttributeNames[attributeIndex];

            renderPipelineVertexBufferLayouts.push({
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

        const shaderModule = this.#getOrCreateShaderModule(shader);

        renderPipeline = this.#renderDevice.createRenderPipeline({
            layout: this.#getOrCreateRenderPipelineLayout(shader),
            vertex: {
                module: shaderModule,
                entryPoint: shader.vertexStageEntryPoint,
                buffers: renderPipelineVertexBufferLayouts,
            },
            fragment: {
                module: shaderModule,
                entryPoint: shader.fragmentStageEntryPoint,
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

    #getOrCreateRenderPipelineLayout(shader: MaterialShaderDescriptor) {
        let renderPipelineLayout = this.#renderPipelineLayouts.get(shader) ?? null;

        if (renderPipelineLayout === null) {
            const renderPipelineBindGroupLayouts: GPUBindGroupLayout[] = [];

            renderPipelineBindGroupLayouts[ShaderBindGroupIndex.CAMERA] =
                this.#bindGroupLayouts[ShaderBindGroupIndex.CAMERA];
            renderPipelineBindGroupLayouts[ShaderBindGroupIndex.INSTANCES] =
                this.#bindGroupLayouts[ShaderBindGroupIndex.INSTANCES];

            if (shader.parametersByteSize > 0) {
                renderPipelineBindGroupLayouts[ShaderBindGroupIndex.MATERIAL] =
                    this.#bindGroupLayouts[ShaderBindGroupIndex.MATERIAL];
            }

            if (shader.requiresLights) {
                renderPipelineBindGroupLayouts[ShaderBindGroupIndex.LIGHTS] =
                    this.#bindGroupLayouts[ShaderBindGroupIndex.LIGHTS];
            }

            renderPipelineLayout = this.#renderDevice.createPipelineLayout({
                bindGroupLayouts: renderPipelineBindGroupLayouts,
            });

            this.#renderPipelineLayouts.set(shader, renderPipelineLayout);
        }

        return renderPipelineLayout;
    }

    #getOrCreateShaderModule(shader: MaterialShaderDescriptor) {
        let shaderModule = this.#shaderModules.get(shader) ?? null;

        if (shaderModule === null) {
            shaderModule = this.#renderDevice.createShaderModule(shader.code);

            this.#shaderModules.set(shader, shaderModule);
        }

        return shaderModule;
    }
}

export { RendererPreparePhaseMaterialPipelineCache };
