import type { Color } from '../math/index.ts';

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
    materialBindGroup: GPUBindGroup | null;
    vertexBuffers: GPUBuffer[];
    indexBuffer: GPUBuffer | null;
    indexFormat: GPUIndexFormat | null;
    drawCount: number;
}

interface RenderFramePacket {
    clearColor: Color;
    msaaSampleCount: number;
    toneMapper: ToneMapper;
    cameraUniformArray: Float32Array;
    instanceCount: number;
    instanceWorldMatrixArray: Float32Array;
    instanceIndexToBatchIndex: number[];
    batches: RenderBatch[];
    ambientLuminance: Color;
    directionalLightCount: number;
    directionalLightArray: Float32Array;
    pointLightCount: number;
    pointLightArray: Float32Array;
    spotLightCount: number;
    spotLightArray: Float32Array;
}

interface RenderFrameResources {
    msaaTextureView: GPUTextureView | null;
    hdrTextureView: GPUTextureView;
    hdrTextureBindGroup: GPUBindGroup;
    depthTextureView: GPUTextureView;
    cameraBindGroup: GPUBindGroup;
    instanceBindGroup: GPUBindGroup;
    batchRecords: RenderBatchRecord[];
    lightsBindGroup: GPUBindGroup;
    toneMappingRenderPipeline: GPURenderPipeline;
}

interface RenderFrameDrawList {
    drawCount: number;
    drawIndexToInstanceIndex: number[];
    drawIndexToBatchIndex: number[];
}

export type {
    RenderBatch,
    RenderBatchRecord,
    RenderFramePacket,
    RenderFrameResources,
    RenderFrameDrawList,
};
