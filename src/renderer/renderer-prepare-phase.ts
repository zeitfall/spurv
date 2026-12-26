import type {
    RenderDevice,
    RenderDeviceBuffer,
    RenderDeviceTexture,
} from '../gpu/index.ts';

import {
    getGeometryIndexArray,
    getVertexAttributeArray,
    getVertexFormatByteSize,
    type Geometry,
    type VertexAttribute,
} from '../geometry/index.ts';

import {
    getVertexAttributeShaderLocation,
    ShaderBindGroupIndex,
    type ShaderDescriptor,
} from '../shaders/index.ts';

import { getMaterialDriver, type Material } from '../materials/index.ts';

import { getToneMapperShader } from './tone-mapper-shaders.ts';

import type { ToneMapper } from './tone-mapper.ts';

import type {
    RenderBatch,
    RenderBatchRecord,
    RenderFramePacket,
    RenderFrameResources,
} from './types.ts';

const HDR_TEXTURE_FORMAT = 'rgba16float';

const DEFAULT_INSTANCE_COUNT = 64;
const DEFAULT_DIRECTIONAL_LIGHT_COUNT = 8;
const DEFAULT_POINT_LIGHT_COUNT = 8;
const DEFAULT_SPOT_LIGHT_COUNT = 8;

interface RendererPreparePhaseBufferRecord {
    buffer: RenderDeviceBuffer;
    sourceVersion: number;
}

interface RendererPreparePhaseMaterialRecord {
    parametersArray: Float32Array;
    parametersBuffer: RenderDeviceBuffer;
    bindGroup: GPUBindGroup;
    sourceVersion: number;
}

class RendererPreparePhase {
    #renderDevice: RenderDevice;

    #hdrTexture: RenderDeviceTexture;
    #hdrTextureVersion: number;
    #hdrTextureBindGroupLayout: GPUBindGroupLayout;

    #depthTexture: RenderDeviceTexture;

    #cameraUniformBuffer: RenderDeviceBuffer;
    #cameraBindGroupLayout: GPUBindGroupLayout;

    #instanceStorageBuffer: RenderDeviceBuffer;
    #instanceStorageBufferVersion: number;
    #instanceBindGroupLayout: GPUBindGroupLayout;

    #shaderModules: WeakMap<ShaderDescriptor, GPUShaderModule>;

    #renderPipelineLayouts: WeakMap<ShaderDescriptor, GPUPipelineLayout>;
    #renderPipelines: WeakMap<ShaderDescriptor, Map<string, GPURenderPipeline>>;

    #materialRecords: WeakMap<Material, RendererPreparePhaseMaterialRecord>;
    #materialBindGroupLayout: GPUBindGroupLayout;

    #vertexBufferRecords: WeakMap<VertexAttribute, RendererPreparePhaseBufferRecord>;
    #indexBufferRecords: WeakMap<Geometry, RendererPreparePhaseBufferRecord>;

    #batchRecords: WeakMap<RenderBatch, RenderBatchRecord>;

    #lightsMetadataView: DataView;
    #lightsMetadataUniformBuffer: RenderDeviceBuffer;

    #directionalLightStorageBuffer: RenderDeviceBuffer;
    #directionalLightStorageBufferVersion: number;

    #pointLightStorageBuffer: RenderDeviceBuffer;
    #pointLightStorageBufferVersion: number;

    #spotLightStorageBuffer: RenderDeviceBuffer;
    #spotLightStorageBufferVersion: number;

    #lightsBindGroupLayout: GPUBindGroupLayout;

    #toneMappingRenderPipelineLayout: GPUPipelineLayout;
    #toneMappingRenderPipelines: Map<ToneMapper, GPURenderPipeline>;

    #frameResources: RenderFrameResources;

    constructor(renderDevice: RenderDevice) {
        this.#renderDevice = renderDevice;

        this.#hdrTexture = renderDevice.createColorTargetTexture(1, 1, HDR_TEXTURE_FORMAT);
        this.#hdrTextureVersion = this.#hdrTexture.version;
        this.#hdrTextureBindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: { sampleType: 'unfilterable-float', viewDimension: '2d' },
                },
            ],
        });

        const hdrTextureBindGroup = renderDevice.createBindGroup({
            layout: this.#hdrTextureBindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: this.#hdrTexture.view,
                },
            ],
        });

        this.#depthTexture = renderDevice.createDepthTexture(1, 1);

        this.#cameraUniformBuffer = renderDevice.createUniformBuffer(20 * Float32Array.BYTES_PER_ELEMENT);
        this.#cameraBindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                    buffer: { type: 'uniform' },
                },
            ],
        });

        const cameraBindGroup = renderDevice.createBindGroup({
            layout: this.#cameraBindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: this.#cameraUniformBuffer.raw,
                },
            ],
        });

        this.#instanceStorageBuffer = renderDevice.createStorageBuffer(
            16 * Float32Array.BYTES_PER_ELEMENT * DEFAULT_INSTANCE_COUNT,
        );
        this.#instanceStorageBufferVersion = this.#instanceStorageBuffer.version;
        this.#instanceBindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX,
                    buffer: { type: 'read-only-storage' },
                },
            ],
        });

        const instanceBindGroup = renderDevice.createBindGroup({
            layout: this.#instanceBindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: this.#instanceStorageBuffer.raw,
                },
            ],
        });

        this.#shaderModules = new WeakMap();

        this.#renderPipelineLayouts = new WeakMap();
        this.#renderPipelines = new WeakMap();

        this.#materialRecords = new WeakMap();
        this.#materialBindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.FRAGMENT,
                    buffer: { type: 'uniform' },
                },
            ],
        });

        this.#vertexBufferRecords = new WeakMap();
        this.#indexBufferRecords = new WeakMap();

        this.#batchRecords = new WeakMap();

        this.#lightsMetadataView = new DataView(new ArrayBuffer(32));
        this.#lightsMetadataUniformBuffer = renderDevice.createUniformBuffer(this.#lightsMetadataView.byteLength);

        this.#directionalLightStorageBuffer = renderDevice.createStorageBuffer(
            8 * Float32Array.BYTES_PER_ELEMENT * DEFAULT_DIRECTIONAL_LIGHT_COUNT,
        );
        this.#directionalLightStorageBufferVersion = this.#directionalLightStorageBuffer.version;

        this.#pointLightStorageBuffer = renderDevice.createStorageBuffer(
            8 * Float32Array.BYTES_PER_ELEMENT * DEFAULT_POINT_LIGHT_COUNT,
        );
        this.#pointLightStorageBufferVersion = this.#pointLightStorageBuffer.version;

        this.#spotLightStorageBuffer = renderDevice.createStorageBuffer(
            16 * Float32Array.BYTES_PER_ELEMENT * DEFAULT_SPOT_LIGHT_COUNT,
        );
        this.#spotLightStorageBufferVersion = this.#spotLightStorageBuffer.version;

        this.#lightsBindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.FRAGMENT,
                    buffer: { type: 'uniform' },
                },
                {
                    binding: 1,
                    visibility: GPUShaderStage.FRAGMENT,
                    buffer: { type: 'read-only-storage' },
                },
                {
                    binding: 2,
                    visibility: GPUShaderStage.FRAGMENT,
                    buffer: { type: 'read-only-storage' },
                },
                {
                    binding: 3,
                    visibility: GPUShaderStage.FRAGMENT,
                    buffer: { type: 'read-only-storage' },
                },
            ],
        });

        const lightsBindGroup = renderDevice.createBindGroup({
            layout: this.#lightsBindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: this.#lightsMetadataUniformBuffer.raw,
                },
                {
                    binding: 1,
                    resource: this.#directionalLightStorageBuffer.raw,
                },
                {
                    binding: 2,
                    resource: this.#pointLightStorageBuffer.raw,
                },
                {
                    binding: 3,
                    resource: this.#spotLightStorageBuffer.raw,
                },
            ],
        });

        this.#toneMappingRenderPipelineLayout = renderDevice.createPipelineLayout({
            bindGroupLayouts: [this.#hdrTextureBindGroupLayout],
        });
        this.#toneMappingRenderPipelines = new Map();

        this.#frameResources = {
            hdrTextureView: this.#hdrTexture.view,
            hdrTextureBindGroup,
            depthTextureView: this.#depthTexture.view,
            cameraBindGroup,
            instanceBindGroup,
            batchRecords: [],
            lightsBindGroup,
            // @ts-expect-error TS2322: The first frame assigns the pipeline of its tone mapper.
            toneMappingRenderPipeline: null,
        };
    }

    execute(framePacket: RenderFramePacket, canvasWidth: number, canvasHeight: number) {
        this.#prepareHDRTextureResources(canvasWidth, canvasHeight);
        this.#prepareDepthTextureResources(canvasWidth, canvasHeight);
        this.#prepareCameraResources(framePacket);
        this.#prepareInstanceResources(framePacket);
        this.#prepareBatchRecords(framePacket);
        this.#prepareLightResources(framePacket);
        this.#prepareToneMappingResources(framePacket);

        return this.#frameResources;
    }

    #prepareHDRTextureResources(canvasWidth: number, canvasHeight: number) {
        this.#hdrTexture.resize(canvasWidth, canvasHeight);
        this.#frameResources.hdrTextureView = this.#hdrTexture.view;

        if (this.#hdrTextureVersion !== this.#hdrTexture.version) {
            this.#hdrTextureVersion = this.#hdrTexture.version;

            this.#frameResources.hdrTextureBindGroup = this.#renderDevice.createBindGroup({
                layout: this.#hdrTextureBindGroupLayout,
                entries: [
                    {
                        binding: 0,
                        resource: this.#hdrTexture.view,
                    },
                ],
            });
        }
    }

    #prepareDepthTextureResources(canvasWidth: number, canvasHeight: number) {
        this.#depthTexture.resize(canvasWidth, canvasHeight);
        this.#frameResources.depthTextureView = this.#depthTexture.view;
    }

    #prepareCameraResources(framePacket: RenderFramePacket) {
        this.#cameraUniformBuffer.write(framePacket.cameraUniformArray, 0);
    }

    #prepareInstanceResources(framePacket: RenderFramePacket) {
        this.#instanceStorageBuffer.resize(framePacket.instanceWorldMatrixArray.byteLength);
        this.#instanceStorageBuffer.write(framePacket.instanceWorldMatrixArray, 0);

        if (this.#instanceStorageBufferVersion !== this.#instanceStorageBuffer.version) {
            this.#instanceStorageBufferVersion = this.#instanceStorageBuffer.version;

            this.#frameResources.instanceBindGroup = this.#renderDevice.createBindGroup({
                layout: this.#instanceBindGroupLayout,
                entries: [
                    {
                        binding: 0,
                        resource: this.#instanceStorageBuffer.raw,
                    },
                ],
            });
        }
    }

    #prepareBatchRecords(framePacket: RenderFramePacket) {
        this.#frameResources.batchRecords.length = 0;

        const batchCount = framePacket.batches.length;

        for (let batchIndex = 0; batchIndex < batchCount; batchIndex++) {
            const batch = framePacket.batches[batchIndex];

            const attributes = this.#collectRequiredAttributes(batch);
            const renderPipeline = this.#getOrCreateRenderPipeline(batch, attributes);
            const materialBindGroup = this.#updateOrCreateMaterialBindGroup(batch);
            const vertexBuffers = this.#updateOrCreateVertexBuffers(attributes);
            const indexBuffer = this.#updateOrCreateIndexBuffer(batch);

            this.#frameResources.batchRecords[batchIndex] = this.#updateOrCreateBatchRecord(
                batch,
                renderPipeline,
                materialBindGroup,
                vertexBuffers,
                indexBuffer,
            );
        }
    }

    #prepareLightResources(framePacket: RenderFramePacket) {
        const { ambientLuminance } = framePacket;

        this.#lightsMetadataView.setFloat32(0, ambientLuminance.r, true);
        this.#lightsMetadataView.setFloat32(4, ambientLuminance.g, true);
        this.#lightsMetadataView.setFloat32(8, ambientLuminance.b, true);
        this.#lightsMetadataView.setUint32(12, framePacket.directionalLightCount, true);
        this.#lightsMetadataView.setUint32(16, framePacket.pointLightCount, true);
        this.#lightsMetadataView.setUint32(20, framePacket.spotLightCount, true);

        this.#lightsMetadataUniformBuffer.write(this.#lightsMetadataView, 0);

        let lightsBindGroupNeedsUpdate = false;

        this.#directionalLightStorageBuffer.resize(framePacket.directionalLightArray.byteLength);
        this.#directionalLightStorageBuffer.write(framePacket.directionalLightArray, 0);

        if (this.#directionalLightStorageBufferVersion !== this.#directionalLightStorageBuffer.version) {
            this.#directionalLightStorageBufferVersion = this.#directionalLightStorageBuffer.version;

            lightsBindGroupNeedsUpdate = true;
        }

        this.#pointLightStorageBuffer.resize(framePacket.pointLightArray.byteLength);
        this.#pointLightStorageBuffer.write(framePacket.pointLightArray, 0);

        if (this.#pointLightStorageBufferVersion !== this.#pointLightStorageBuffer.version) {
            this.#pointLightStorageBufferVersion = this.#pointLightStorageBuffer.version;

            lightsBindGroupNeedsUpdate = true;
        }

        this.#spotLightStorageBuffer.resize(framePacket.spotLightArray.byteLength);
        this.#spotLightStorageBuffer.write(framePacket.spotLightArray, 0);

        if (this.#spotLightStorageBufferVersion !== this.#spotLightStorageBuffer.version) {
            this.#spotLightStorageBufferVersion = this.#spotLightStorageBuffer.version;

            lightsBindGroupNeedsUpdate = true;
        }

        if (lightsBindGroupNeedsUpdate) {
            this.#frameResources.lightsBindGroup = this.#renderDevice.createBindGroup({
                layout: this.#lightsBindGroupLayout,
                entries: [
                    {
                        binding: 0,
                        resource: this.#lightsMetadataUniformBuffer.raw,
                    },
                    {
                        binding: 1,
                        resource: this.#directionalLightStorageBuffer.raw,
                    },
                    {
                        binding: 2,
                        resource: this.#pointLightStorageBuffer.raw,
                    },
                    {
                        binding: 3,
                        resource: this.#spotLightStorageBuffer.raw,
                    },
                ],
            });
        }
    }

    #collectRequiredAttributes(batch: RenderBatch) {
        const attributes: VertexAttribute[] = [];

        for (const attributeName of batch.material.shader.requiredAttributeNames) {
            const attribute = batch.geometry.getAttribute(attributeName);

            if (attribute === null) {
                throw new Error(`RendererPreparePhase.execute: expected a geometry with the attribute ${attributeName}, received a geometry without it.`);
            }

            attributes.push(attribute);
        }

        return attributes;
    }

    #getOrCreateRenderPipeline(batch: RenderBatch, attributes: VertexAttribute[]) {
        let renderPipelineByKey = this.#renderPipelines.get(batch.material.shader) ?? null;

        if (renderPipelineByKey === null) {
            renderPipelineByKey = new Map();

            this.#renderPipelines.set(batch.material.shader, renderPipelineByKey);
        }

        let renderPipelineKey = '';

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
            const attributeName = batch.material.shader.requiredAttributeNames[attributeIndex];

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

        const shaderModule = this.#getOrCreateShaderModule(batch);

        renderPipeline = this.#renderDevice.createRenderPipeline({
            layout: this.#getOrCreateRenderPipelineLayout(batch),
            vertex: {
                module: shaderModule,
                entryPoint: batch.material.shader.vertexStageEntryPoint,
                buffers: renderPipelineVertexBufferLayouts,
            },
            fragment: {
                module: shaderModule,
                entryPoint: batch.material.shader.fragmentStageEntryPoint,
                targets: [{ format: HDR_TEXTURE_FORMAT }],
            },
            primitive: {
                topology: 'triangle-list',
                cullMode: 'back',
            },
            depthStencil: {
                format: 'depth32float',
                depthCompare: 'greater-equal',
                depthWriteEnabled: true,
            },
        });

        renderPipelineByKey.set(renderPipelineKey, renderPipeline);

        return renderPipeline;
    }

    #getOrCreateRenderPipelineLayout(batch: RenderBatch) {
        let renderPipelineLayout = this.#renderPipelineLayouts.get(batch.material.shader) ?? null;

        if (renderPipelineLayout === null) {
            const renderPipelineBindGroupLayouts: GPUBindGroupLayout[] = [];

            renderPipelineBindGroupLayouts[ShaderBindGroupIndex.CAMERA] = this.#cameraBindGroupLayout;
            renderPipelineBindGroupLayouts[ShaderBindGroupIndex.INSTANCES] = this.#instanceBindGroupLayout;

            if (batch.material.shader.parametersByteSize > 0) {
                renderPipelineBindGroupLayouts[ShaderBindGroupIndex.MATERIAL] = this.#materialBindGroupLayout;
            }

            if (batch.material.shader.requiresLights) {
                renderPipelineBindGroupLayouts[ShaderBindGroupIndex.LIGHTS] = this.#lightsBindGroupLayout;
            }

            renderPipelineLayout = this.#renderDevice.createPipelineLayout({
                bindGroupLayouts: renderPipelineBindGroupLayouts,
            });

            this.#renderPipelineLayouts.set(batch.material.shader, renderPipelineLayout);
        }

        return renderPipelineLayout;
    }

    #getOrCreateShaderModule(batch: RenderBatch) {
        let shaderModule = this.#shaderModules.get(batch.material.shader) ?? null;

        if (shaderModule === null) {
            shaderModule = this.#renderDevice.createShaderModule(batch.material.shader.code);

            this.#shaderModules.set(batch.material.shader, shaderModule);
        }

        return shaderModule;
    }

    #updateOrCreateMaterialBindGroup(batch: RenderBatch) {
        const materialDriver = getMaterialDriver(batch.material);

        if (materialDriver === null) {
            return null;
        }

        let materialRecord = this.#materialRecords.get(batch.material) ?? null;

        if (materialRecord === null) {
            const materialParametersByteSize = batch.material.shader.parametersByteSize;
            const materialParametersArrayLength = materialParametersByteSize / Float32Array.BYTES_PER_ELEMENT;
            const materialParametersArray = new Float32Array(materialParametersArrayLength);
            const materialParametersBuffer = this.#renderDevice.createUniformBuffer(materialParametersByteSize);

            const materialBindGroup = this.#renderDevice.createBindGroup({
                layout: this.#materialBindGroupLayout,
                entries: [
                    {
                        binding: 0,
                        resource: materialParametersBuffer.raw,
                    },
                ],
            });

            materialRecord = {
                parametersArray: materialParametersArray,
                parametersBuffer: materialParametersBuffer,
                bindGroup: materialBindGroup,
                sourceVersion: -1,
            };

            this.#materialRecords.set(batch.material, materialRecord);
        }

        const materialVersion = materialDriver.updateVersion();

        if (materialRecord.sourceVersion !== materialVersion) {
            materialDriver.writeParametersToArray(materialRecord.parametersArray);

            materialRecord.parametersBuffer.write(materialRecord.parametersArray, 0);
            materialRecord.sourceVersion = materialVersion;
        }

        return materialRecord.bindGroup;
    }

    #updateOrCreateVertexBuffers(attributes: VertexAttribute[]) {
        const vertexBuffers: GPUBuffer[] = [];

        for (const attribute of attributes) {
            const attributeArray = getVertexAttributeArray(attribute);
            let vertexBufferRecord = this.#vertexBufferRecords.get(attribute) ?? null;

            if (vertexBufferRecord === null) {
                const vertexBuffer = this.#renderDevice.createVertexBuffer(attributeArray.byteLength);

                vertexBufferRecord = { buffer: vertexBuffer, sourceVersion: -1 };
                this.#vertexBufferRecords.set(attribute, vertexBufferRecord);
            }

            if (vertexBufferRecord.sourceVersion !== attribute.version) {
                vertexBufferRecord.buffer.resize(attributeArray.byteLength);
                vertexBufferRecord.buffer.write(attributeArray, 0);
                vertexBufferRecord.sourceVersion = attribute.version;
            }

            vertexBuffers.push(vertexBufferRecord.buffer.raw);
        }

        return vertexBuffers;
    }

    #updateOrCreateIndexBuffer(batch: RenderBatch) {
        const indexArray = getGeometryIndexArray(batch.geometry);
        let indexBufferRecord = this.#indexBufferRecords.get(batch.geometry) ?? null;

        if (indexArray === null) {
            if (indexBufferRecord !== null) {
                indexBufferRecord.buffer.destroy();
                this.#indexBufferRecords.delete(batch.geometry);
            }

            return null;
        }

        if (indexBufferRecord === null) {
            const indexBuffer = this.#renderDevice.createIndexBufferWithData(indexArray);

            indexBufferRecord = { buffer: indexBuffer, sourceVersion: batch.geometry.version };
            this.#indexBufferRecords.set(batch.geometry, indexBufferRecord);
        }
        else if (indexBufferRecord.sourceVersion !== batch.geometry.version) {
            indexBufferRecord.buffer.destroy();

            indexBufferRecord.buffer = this.#renderDevice.createIndexBufferWithData(indexArray);
            indexBufferRecord.sourceVersion = batch.geometry.version;
        }

        return indexBufferRecord.buffer.raw;
    }

    #updateOrCreateBatchRecord(
        batch: RenderBatch,
        renderPipeline: GPURenderPipeline,
        materialBindGroup: GPUBindGroup | null,
        vertexBuffers: GPUBuffer[],
        indexBuffer: GPUBuffer | null,
    ) {
        let batchRecord = this.#batchRecords.get(batch) ?? null;

        if (batchRecord === null) {
            batchRecord = {
                renderPipeline,
                materialBindGroup,
                vertexBuffers,
                indexBuffer: null,
                indexFormat: null,
                drawCount: 0,
            };

            this.#batchRecords.set(batch, batchRecord);
        }

        batchRecord.renderPipeline = renderPipeline;
        batchRecord.materialBindGroup = materialBindGroup;
        batchRecord.vertexBuffers = vertexBuffers;

        const indexArray = getGeometryIndexArray(batch.geometry);

        if (indexArray !== null && indexBuffer !== null) {
            batchRecord.indexBuffer = indexBuffer;
            batchRecord.indexFormat = indexArray instanceof Uint16Array ? 'uint16' : 'uint32';
            batchRecord.drawCount = indexArray.length;
        }
        else {
            batchRecord.indexBuffer = null;
            batchRecord.indexFormat = null;
            batchRecord.drawCount = batch.geometry.vertexCount;
        }

        return batchRecord;
    }

    #prepareToneMappingResources(framePacket: RenderFramePacket) {
        this.#frameResources.toneMappingRenderPipeline = this.#getOrCreateToneMappingRenderPipeline(
            framePacket.toneMapper,
        );
    }

    #getOrCreateToneMappingRenderPipeline(toneMapper: ToneMapper) {
        let renderPipeline = this.#toneMappingRenderPipelines.get(toneMapper) ?? null;

        if (renderPipeline !== null) {
            return renderPipeline;
        }

        const shader = getToneMapperShader(toneMapper);
        const shaderModule = this.#renderDevice.createShaderModule(shader.code);

        renderPipeline = this.#renderDevice.createRenderPipeline({
            layout: this.#toneMappingRenderPipelineLayout,
            vertex: {
                module: shaderModule,
                entryPoint: shader.vertexStageEntryPoint,
            },
            fragment: {
                module: shaderModule,
                entryPoint: shader.fragmentStageEntryPoint,
                targets: [{ format: this.#renderDevice.preferredCanvasViewFormat }],
            },
        });

        this.#toneMappingRenderPipelines.set(toneMapper, renderPipeline);

        return renderPipeline;
    }
}

export { RendererPreparePhase };
