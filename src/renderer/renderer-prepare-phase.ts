import type { RenderDevice } from '../gpu/index.ts';

import { getGeometryIndexArray, type VertexAttribute } from '../geometry/index.ts';

import { ShaderBindGroupIndex } from '../shaders/index.ts';

import { RendererPreparePhaseCameraResources } from './renderer-prepare-phase-camera-resources.ts';
import { RendererPreparePhaseGeometryCache } from './renderer-prepare-phase-geometry-cache.ts';
import { RendererPreparePhaseInstanceResources } from './renderer-prepare-phase-instance-resources.ts';
import { RendererPreparePhaseLightResources } from './renderer-prepare-phase-light-resources.ts';
import { RendererPreparePhaseMaterialCache } from './renderer-prepare-phase-material-cache.ts';
import { RendererPreparePhaseMaterialPipelineCache } from './renderer-prepare-phase-material-pipeline-cache.ts';
import { RendererPreparePhaseRenderTargetResources } from './renderer-prepare-phase-render-target-resources.ts';
import { RendererPreparePhaseToneMapperPipelineCache } from './renderer-prepare-phase-tone-mapper-pipeline-cache.ts';

import type {
    RenderBatch,
    RenderBatchRecord,
    RenderFramePacket,
    RenderFrameResources,
} from './types.ts';

class RendererPreparePhase {
    #renderTargetResources: RendererPreparePhaseRenderTargetResources;
    #cameraResources: RendererPreparePhaseCameraResources;
    #instanceResources: RendererPreparePhaseInstanceResources;
    #lightResources: RendererPreparePhaseLightResources;

    #geometryCache: RendererPreparePhaseGeometryCache;
    #materialCache: RendererPreparePhaseMaterialCache;
    #materialPipelineCache: RendererPreparePhaseMaterialPipelineCache;
    #toneMapperPipelineCache: RendererPreparePhaseToneMapperPipelineCache;

    #batchRecords: WeakMap<RenderBatch, RenderBatchRecord>;

    #frameResources: RenderFrameResources;

    constructor(renderDevice: RenderDevice) {
        this.#renderTargetResources = new RendererPreparePhaseRenderTargetResources(renderDevice);
        this.#cameraResources = new RendererPreparePhaseCameraResources(renderDevice);
        this.#instanceResources = new RendererPreparePhaseInstanceResources(renderDevice);
        this.#lightResources = new RendererPreparePhaseLightResources(renderDevice);

        this.#geometryCache = new RendererPreparePhaseGeometryCache(renderDevice);
        this.#materialCache = new RendererPreparePhaseMaterialCache(renderDevice);

        this.#materialPipelineCache = new RendererPreparePhaseMaterialPipelineCache(
            renderDevice,
            this.#renderTargetResources,
            {
                [ShaderBindGroupIndex.CAMERA]: this.#cameraResources.bindGroupLayout,
                [ShaderBindGroupIndex.INSTANCES]: this.#instanceResources.bindGroupLayout,
                [ShaderBindGroupIndex.MATERIAL]: this.#materialCache.bindGroupLayout,
                [ShaderBindGroupIndex.LIGHTS]: this.#lightResources.bindGroupLayout,
            },
        );

        this.#toneMapperPipelineCache = new RendererPreparePhaseToneMapperPipelineCache(
            renderDevice,
            this.#renderTargetResources.hdrTextureBindGroupLayout,
        );

        this.#batchRecords = new WeakMap();

        this.#frameResources = {
            msaaTextureView: this.#renderTargetResources.msaaTextureView,
            hdrTextureView: this.#renderTargetResources.hdrTextureView,
            hdrTextureBindGroup: this.#renderTargetResources.hdrTextureBindGroup,
            depthTextureView: this.#renderTargetResources.depthTextureView,
            cameraBindGroup: this.#cameraResources.bindGroup,
            instanceBindGroup: this.#instanceResources.bindGroup,
            batchRecords: [],
            lightsBindGroup: this.#lightResources.bindGroup,
            // @ts-expect-error TS2322: The first frame assigns the pipeline of its tone mapper.
            toneMappingRenderPipeline: null,
        };
    }

    execute(framePacket: RenderFramePacket, canvasWidth: number, canvasHeight: number) {
        this.#prepareRenderTargetResources(framePacket, canvasWidth, canvasHeight);
        this.#prepareCameraResources(framePacket);
        this.#prepareInstanceResources(framePacket);
        this.#prepareBatchRecords(framePacket);
        this.#prepareLightResources(framePacket);
        this.#prepareToneMappingResources(framePacket);

        return this.#frameResources;
    }

    #prepareRenderTargetResources(framePacket: RenderFramePacket, canvasWidth: number, canvasHeight: number) {
        this.#renderTargetResources.update(canvasWidth, canvasHeight, framePacket.msaaSampleCount);

        this.#frameResources.msaaTextureView = this.#renderTargetResources.msaaTextureView;
        this.#frameResources.hdrTextureView = this.#renderTargetResources.hdrTextureView;
        this.#frameResources.hdrTextureBindGroup = this.#renderTargetResources.hdrTextureBindGroup;
        this.#frameResources.depthTextureView = this.#renderTargetResources.depthTextureView;
    }

    #prepareCameraResources(framePacket: RenderFramePacket) {
        this.#cameraResources.update(framePacket);
    }

    #prepareInstanceResources(framePacket: RenderFramePacket) {
        this.#instanceResources.update(framePacket);

        this.#frameResources.instanceBindGroup = this.#instanceResources.bindGroup;
    }

    #prepareBatchRecords(framePacket: RenderFramePacket) {
        this.#frameResources.batchRecords.length = 0;

        const batchCount = framePacket.batches.length;

        for (let batchIndex = 0; batchIndex < batchCount; batchIndex++) {
            const batch = framePacket.batches[batchIndex];

            const attributes = this.#collectRequiredAttributes(batch);

            const renderPipeline = this.#materialPipelineCache.getOrCreateRenderPipeline(
                batch.material.shader,
                attributes,
            );

            const materialBindGroup = this.#materialCache.updateOrCreateBindGroup(batch.material);
            const vertexBuffers = this.#updateOrCreateVertexBuffers(attributes);
            const indexBuffer = this.#geometryCache.updateOrCreateIndexBuffer(batch.geometry);

            this.#frameResources.batchRecords[batchIndex] = this.#updateOrCreateBatchRecord(
                batch,
                renderPipeline,
                materialBindGroup,
                vertexBuffers,
                indexBuffer,
            );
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

    #updateOrCreateVertexBuffers(attributes: VertexAttribute[]) {
        const vertexBuffers: GPUBuffer[] = [];

        for (const attribute of attributes) {
            const vertexBuffer = this.#geometryCache.updateOrCreateVertexBuffer(attribute);

            vertexBuffers.push(vertexBuffer);
        }

        return vertexBuffers;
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

    #prepareLightResources(framePacket: RenderFramePacket) {
        this.#lightResources.update(framePacket);

        this.#frameResources.lightsBindGroup = this.#lightResources.bindGroup;
    }

    #prepareToneMappingResources(framePacket: RenderFramePacket) {
        this.#frameResources.toneMappingRenderPipeline = this.#toneMapperPipelineCache.getOrCreateRenderPipeline(
            framePacket.toneMapper,
        );
    }
}

export { RendererPreparePhase };
