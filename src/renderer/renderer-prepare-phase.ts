import type { RenderDevice } from '../gpu/index.ts';

import { getGeometryIndexArray, type VertexAttribute } from '../geometry/index.ts';

import { RendererPreparePhaseRenderTargetResources } from './renderer-prepare-phase-render-target-resources.ts';
import { RendererPreparePhaseCameraResources } from './renderer-prepare-phase-camera-resources.ts';
import { RendererPreparePhaseInstanceResources } from './renderer-prepare-phase-instance-resources.ts';
import { RendererPreparePhaseLightResources } from './renderer-prepare-phase-light-resources.ts';
import { RendererPreparePhaseGeometryCache } from './renderer-prepare-phase-geometry-cache.ts';
import { RendererPreparePhaseTextureCache } from './renderer-prepare-phase-texture-cache.ts';
import { RendererPreparePhaseTextureMipLevelGenerator } from './renderer-prepare-phase-texture-mip-level-generator.ts';
import { RendererPreparePhaseTextureSamplerCache } from './renderer-prepare-phase-texture-sampler-cache.ts';
import { RendererPreparePhaseMaterialBindGroupCache } from './renderer-prepare-phase-material-bind-group-cache.ts';
import { RendererPreparePhaseMaterialPipelineCache } from './renderer-prepare-phase-material-pipeline-cache.ts';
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

    #textureCache: RendererPreparePhaseTextureCache;
    #textureSamplerCache: RendererPreparePhaseTextureSamplerCache;

    #materialBindGroupCache: RendererPreparePhaseMaterialBindGroupCache;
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

        const textureMipLevelGenerator = new RendererPreparePhaseTextureMipLevelGenerator(renderDevice);

        this.#textureCache = new RendererPreparePhaseTextureCache(renderDevice, textureMipLevelGenerator);
        this.#textureSamplerCache = new RendererPreparePhaseTextureSamplerCache(renderDevice);

        this.#materialBindGroupCache = new RendererPreparePhaseMaterialBindGroupCache(
            renderDevice,
            this.#textureCache,
            this.#textureSamplerCache,
        );

        this.#materialPipelineCache = new RendererPreparePhaseMaterialPipelineCache(
            renderDevice,
            this.#renderTargetResources,
            this.#cameraResources,
            this.#instanceResources,
            this.#lightResources,
            this.#materialBindGroupCache,
        );

        this.#toneMapperPipelineCache = new RendererPreparePhaseToneMapperPipelineCache(
            renderDevice,
            this.#renderTargetResources,
        );

        this.#batchRecords = new WeakMap();

        this.#frameResources = {
            msaaTextureView: this.#renderTargetResources.msaaTextureView,
            hdrTextureView: this.#renderTargetResources.hdrTextureView,
            hdrTextureBindGroup: this.#renderTargetResources.hdrTextureBindGroup,
            depthTextureView: this.#renderTargetResources.depthTextureView,
            cameraBindGroup: this.#cameraResources.bindGroup,
            instanceBindGroup: this.#instanceResources.bindGroup,
            lightBindGroup: this.#lightResources.bindGroup,
            batchRecords: [],
            // @ts-expect-error TS2322: The first frame assigns the pipeline of its tone mapper.
            toneMappingRenderPipeline: null,
        };
    }

    execute(framePacket: RenderFramePacket, canvasWidth: number, canvasHeight: number) {
        this.#prepareRenderTargetResources(framePacket, canvasWidth, canvasHeight);
        this.#prepareCameraResources(framePacket);
        this.#prepareInstanceResources(framePacket);
        this.#prepareLightResources(framePacket);
        this.#prepareBatchRecords(framePacket);
        this.#prepareToneMappingResources(framePacket);

        return this.#frameResources;
    }

    #prepareRenderTargetResources(framePacket: RenderFramePacket, canvasWidth: number, canvasHeight: number) {
        this.#renderTargetResources.update(framePacket, canvasWidth, canvasHeight);

        this.#frameResources.msaaTextureView = this.#renderTargetResources.msaaTextureView;
        this.#frameResources.hdrTextureView = this.#renderTargetResources.hdrTextureView;
        this.#frameResources.hdrTextureBindGroup = this.#renderTargetResources.hdrTextureBindGroup;
        this.#frameResources.depthTextureView = this.#renderTargetResources.depthTextureView;
    }

    #prepareCameraResources(framePacket: RenderFramePacket) {
        this.#cameraResources.update(framePacket);

        this.#frameResources.cameraBindGroup = this.#cameraResources.bindGroup;
    }

    #prepareInstanceResources(framePacket: RenderFramePacket) {
        this.#instanceResources.update(framePacket);

        this.#frameResources.instanceBindGroup = this.#instanceResources.bindGroup;
    }

    #prepareLightResources(framePacket: RenderFramePacket) {
        this.#lightResources.update(framePacket);

        this.#frameResources.lightBindGroup = this.#lightResources.bindGroup;
    }

    #prepareBatchRecords(framePacket: RenderFramePacket) {
        this.#frameResources.batchRecords.length = 0;

        const batchCount = framePacket.batches.length;

        for (let batchIndex = 0; batchIndex < batchCount; batchIndex++) {
            const batch = framePacket.batches[batchIndex];

            const attributes = this.#collectRequiredAttributes(batch);

            const renderPipeline = this.#materialPipelineCache.getOrCreateRenderPipeline(batch.material, attributes);
            const materialBindGroup = this.#materialBindGroupCache.updateOrCreateBindGroup(batch.material);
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

    #prepareToneMappingResources(framePacket: RenderFramePacket) {
        this.#frameResources.toneMappingRenderPipeline = this.#toneMapperPipelineCache.getOrCreateRenderPipeline(
            framePacket.toneMapper,
        );
    }
}

export { RendererPreparePhase };
