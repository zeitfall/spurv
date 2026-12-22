import type { Geometry } from '../geometry/index.ts';

import type { Material } from '../materials/index.ts';

import type { ToneMapper } from './tone-mapper.ts';

interface RenderBatch {
    index: number;
    geometry: Geometry;
    material: Material;
    updatedAtFrame: number;
}

interface RenderBatchRecord {
    renderPipeline: GPURenderPipeline;
    vertexBuffers: GPUBuffer[];
    indexBuffer: GPUBuffer | null;
    indexFormat: GPUIndexFormat | null;
    drawCount: number;
}

interface RenderFramePacket {
    toneMapper: ToneMapper;
    cameraViewProjectionArray: Float32Array;
    meshCount: number;
    meshWorldMatrixArray: Float32Array;
    meshIndexToBatchIndex: number[];
    batches: RenderBatch[];
}

interface RenderFrameResources {
    hdrTextureView: GPUTextureView;
    hdrTextureBindGroup: GPUBindGroup;
    depthTextureView: GPUTextureView;
    cameraBindGroup: GPUBindGroup;
    meshBindGroup: GPUBindGroup;
    batchRecords: RenderBatchRecord[];
    toneMappingRenderPipeline: GPURenderPipeline;
}

interface RenderFrameDrawList {
    drawCount: number;
    drawIndexToMeshIndex: number[];
    drawIndexToBatchIndex: number[];
}

export type {
    RenderBatch,
    RenderBatchRecord,
    RenderFramePacket,
    RenderFrameResources,
    RenderFrameDrawList,
};
