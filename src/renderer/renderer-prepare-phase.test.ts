import assert from 'node:assert/strict';

import {
    after,
    before,
    describe,
    it,
} from 'node:test';

import { Color } from '../math/index.ts';

import { RenderDevice } from '../gpu/index.ts';

import {
    Geometry,
    VertexAttribute,
    VertexAttributeName,
    VertexFormat,
} from '../geometry/index.ts';

import {
    Material,
    NormalMaterial,
    StandardMaterial,
    type MaterialShaderDescriptor,
} from '../materials/index.ts';

import { RendererPreparePhase } from './renderer-prepare-phase.ts';
import { getToneMapperShader } from './tone-mapper-shaders.ts';
import { ToneMapper } from './tone-mapper.ts';

import type { RenderBatch, RenderFramePacket } from './types.ts';

import { assertArrayClose, assertArrayIdentical } from '../testing/index.ts';

const PREFERRED_CANVAS_FORMAT = 'rgba8unorm';
const PREFERRED_CANVAS_VIEW_FORMAT = 'rgba8unorm-srgb';

const HDR_TEXTURE_FORMAT = 'rgba16float';
const DEPTH_TEXTURE_FORMAT = 'depth32float';

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

const BUFFER_USAGE = Object.freeze({ COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128 });
const TEXTURE_USAGE = Object.freeze({ TEXTURE_BINDING: 4, RENDER_ATTACHMENT: 16 });
const SHADER_STAGE = Object.freeze({ VERTEX: 1, FRAGMENT: 2 });

const INSTANCE_COUNT = 64;
const DIRECTIONAL_LIGHT_COUNT = 8;
const POINT_LIGHT_COUNT = 8;
const SPOT_LIGHT_COUNT = 8;

const OTHER_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    code: 'other',
    vertexStageEntryPoint: 'otherVertexStage',
    fragmentStageEntryPoint: 'otherFragmentStage',
    requiredAttributeNames: Object.freeze([VertexAttributeName.POSITION]),
    parametersByteSize: 0,
    requiresLights: false,
});

const LIGHT_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    code: 'light',
    vertexStageEntryPoint: 'lightVertexStage',
    fragmentStageEntryPoint: 'lightFragmentStage',
    requiredAttributeNames: Object.freeze([VertexAttributeName.POSITION]),
    parametersByteSize: 0,
    requiresLights: true,
});

interface FakeBuffer {
    size: number;
    usage: number;
    contents: ArrayBuffer;
    destroyCount: number;
    getMappedRange(): ArrayBuffer;
    unmap(): void;
    destroy(): void;
}

interface FakeWrite {
    buffer: FakeBuffer;
    bufferOffset: number;
    data: ArrayBufferView;
}

interface FakeTexture {
    width: number;
    height: number;
    format: GPUTextureFormat;
    view: object;
    destroyCount: number;
}

interface FakeShaderModule {
    code: string;
}

interface FakeBindGroupLayout {
    entries: GPUBindGroupLayoutEntry[];
}

interface FakePipelineLayout {
    bindGroupLayouts: FakeBindGroupLayout[];
}

interface FakeBindGroup {
    descriptor: GPUBindGroupDescriptor;
}

interface FakeRenderPipelineRecord {
    renderPipeline: object;
    descriptor: GPURenderPipelineDescriptor;
}

class OtherMaterial extends Material {
    override get shader() {
        return OTHER_SHADER;
    }
}

class LightMaterial extends Material {
    override get shader() {
        return LIGHT_SHADER;
    }
}

function createFakeDevice() {
    const buffers: FakeBuffer[] = [];
    const writes: FakeWrite[] = [];
    const textures: FakeTexture[] = [];
    const shaderCodes: string[] = [];
    const bindGroupDescriptors: GPUBindGroupDescriptor[] = [];
    const renderPipelineRecords: FakeRenderPipelineRecord[] = [];

    function createBuffer(descriptor: GPUBufferDescriptor) {
        const contents = new ArrayBuffer(descriptor.size);

        const buffer: FakeBuffer = {
            size: descriptor.size,
            usage: descriptor.usage,
            contents,
            destroyCount: 0,
            getMappedRange: () => contents,
            unmap: () => {},
            destroy() {
                buffer.destroyCount++;
            },
        };

        buffers.push(buffer);

        return buffer;
    }

    function writeBuffer(buffer: FakeBuffer, bufferOffset: number, data: ArrayBufferView) {
        if (data.byteLength % 4 !== 0) {
            throw new Error('writeBuffer: expected a byte length that is a multiple of 4.');
        }

        const dataBytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);

        new Uint8Array(buffer.contents).set(dataBytes, bufferOffset);

        writes.push({ buffer, bufferOffset, data });
    }

    function createTexture(descriptor: GPUTextureDescriptor) {
        const [width, height] = descriptor.size as number[];
        const view = {};

        const texture = {
            width,
            height,
            depthOrArrayLayers: 1,
            dimension: '2d',
            format: descriptor.format,
            usage: descriptor.usage,
            sampleCount: 1,
            mipLevelCount: 1,
            view,
            destroyCount: 0,
            createView: () => view,
            destroy() {
                texture.destroyCount++;
            },
        };

        textures.push(texture);

        return texture;
    }

    function createShaderModule(descriptor: GPUShaderModuleDescriptor) {
        shaderCodes.push(descriptor.code);

        return { code: descriptor.code, getCompilationInfo: async () => ({ messages: [] }) };
    }

    function createBindGroupLayout(descriptor: GPUBindGroupLayoutDescriptor) {
        const bindGroupLayout: FakeBindGroupLayout = { entries: [...descriptor.entries] };

        return bindGroupLayout;
    }

    function createPipelineLayout(descriptor: GPUPipelineLayoutDescriptor) {
        return { bindGroupLayouts: [...descriptor.bindGroupLayouts] };
    }

    function createBindGroup(descriptor: GPUBindGroupDescriptor) {
        const bindGroup: FakeBindGroup = { descriptor };

        bindGroupDescriptors.push(descriptor);

        return bindGroup;
    }

    function createRenderPipeline(descriptor: GPURenderPipelineDescriptor) {
        const renderPipeline = {};

        renderPipelineRecords.push({ renderPipeline, descriptor });

        return renderPipeline;
    }

    const gpuDevice = {
        lost: new Promise<GPUDeviceLostInfo>(() => {}),
        queue: { writeBuffer },
        addEventListener: () => {},
        createBuffer,
        createTexture,
        createShaderModule,
        createBindGroupLayout,
        createBindGroup,
        createPipelineLayout,
        createRenderPipeline,
    } as unknown as GPUDevice;

    return {
        gpuDevice,
        buffers,
        writes,
        textures,
        shaderCodes,
        bindGroupDescriptors,
        renderPipelineRecords,
    };
}

function createSubject() {
    const fakeDevice = createFakeDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, PREFERRED_CANVAS_FORMAT);
    const preparePhase = new RendererPreparePhase(renderDevice);

    return { preparePhase, ...fakeDevice };
}

function createTriangleGeometry() {
    const positionAttribute = new VertexAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], VertexFormat.FLOAT32X3);
    const normalAttribute = new VertexAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], VertexFormat.FLOAT32X3);
    const uvAttribute = new VertexAttribute([0, 0, 1, 0, 0, 1], VertexFormat.FLOAT32X2);

    const geometry = new Geometry()
        .setAttribute(VertexAttributeName.POSITION, positionAttribute)
        .setAttribute(VertexAttributeName.NORMAL, normalAttribute)
        .setAttribute(VertexAttributeName.UV, uvAttribute);

    return { geometry, positionAttribute, normalAttribute };
}

function createBatch(index: number, geometry: Geometry, material: Material) {
    const batch: RenderBatch = {
        index,
        geometry,
        material,
        updatedAtFrame: 0,
    };

    return batch;
}

function createFramePacket(batches: RenderBatch[], instanceCount = INSTANCE_COUNT) {
    const framePacket: RenderFramePacket = {
        clearColor: new Color(),
        toneMapper: ToneMapper.PBR_NEUTRAL,
        cameraUniformArray: new Float32Array(20),
        instanceCount: batches.length,
        instanceWorldMatrixArray: new Float32Array(16 * instanceCount),
        instanceIndexToBatchIndex: batches.map((batch) => batch.index),
        batches,
        ambientLuminance: new Color(),
        directionalLightCount: 0,
        directionalLightArray: new Float32Array(8 * DIRECTIONAL_LIGHT_COUNT),
        pointLightCount: 0,
        pointLightArray: new Float32Array(8 * POINT_LIGHT_COUNT),
        spotLightCount: 0,
        spotLightArray: new Float32Array(16 * SPOT_LIGHT_COUNT),
    };

    return framePacket;
}

function findBuffersWithUsage(buffers: FakeBuffer[], usage: number) {
    return buffers.filter((buffer) => (buffer.usage & usage) !== 0);
}

function findLiveBuffersWithUsage(buffers: FakeBuffer[], usage: number) {
    return findBuffersWithUsage(buffers, usage).filter((buffer) => buffer.destroyCount === 0);
}

function findWritesWithUsage(writes: FakeWrite[], usage: number) {
    return writes.filter((write) => (write.buffer.usage & usage) !== 0);
}

function findWritesToBuffer(writes: FakeWrite[], buffer: FakeBuffer) {
    return writes.filter((write) => write.buffer === buffer);
}

function findLiveTexturesWithFormat(textures: FakeTexture[], format: GPUTextureFormat) {
    return textures.filter((texture) => texture.format === format && texture.destroyCount === 0);
}

function findRenderPipelineRecordsWithTargetFormat(
    renderPipelineRecords: FakeRenderPipelineRecord[],
    format: GPUTextureFormat,
) {
    return renderPipelineRecords.filter((renderPipelineRecord) => {
        const fragment = renderPipelineRecord.descriptor.fragment ?? null;

        if (fragment === null) {
            return false;
        }

        const [target = null] = [...fragment.targets];

        return target !== null && target.format === format;
    });
}

function readShaderModuleCode(shaderModule: GPUShaderModule) {
    return (shaderModule as unknown as FakeShaderModule).code;
}

function readPipelineLayout(pipelineLayout: GPUPipelineLayout | GPUAutoLayoutMode) {
    return pipelineLayout as unknown as FakePipelineLayout;
}

function readBindGroupDescriptor(bindGroup: GPUBindGroup) {
    return (bindGroup as unknown as FakeBindGroup).descriptor;
}

function readBindGroupBuffers(bindGroup: GPUBindGroup) {
    const { entries } = readBindGroupDescriptor(bindGroup);

    return [...entries].map((entry) => entry.resource as unknown as FakeBuffer);
}

function readMaterialBindGroup(materialBindGroup: GPUBindGroup | null) {
    assert.ok(materialBindGroup);

    const { layout, entries } = readBindGroupDescriptor(materialBindGroup);
    const [entry] = [...entries];

    return { layout, buffer: entry.resource as unknown as FakeBuffer };
}

describe('RendererPreparePhase', () => {
    before(() => {
        Object.assign(globalThis, {
            GPUBufferUsage: BUFFER_USAGE,
            GPUTextureUsage: TEXTURE_USAGE,
            GPUShaderStage: SHADER_STAGE,
        });
    });

    after(() => {
        Reflect.deleteProperty(globalThis, 'GPUBufferUsage');
        Reflect.deleteProperty(globalThis, 'GPUTextureUsage');
        Reflect.deleteProperty(globalThis, 'GPUShaderStage');
    });

    describe('execute()', () => {
        it('returns the same frame resources on every call', () => {
            const { preparePhase } = createSubject();
            const framePacket = createFramePacket([]);

            const frameResourcesA = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);
            const frameResourcesB = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(frameResourcesA, frameResourcesB);
        });

        it('writes the uniform array of the camera into a uniform buffer of 80 bytes', () => {
            const { preparePhase, writes } = createSubject();
            const framePacket = createFramePacket([]);

            const { cameraBindGroup } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [cameraBuffer] = readBindGroupBuffers(cameraBindGroup);
            const cameraWrites = findWritesToBuffer(writes, cameraBuffer);

            assert.equal(cameraBuffer.usage & BUFFER_USAGE.UNIFORM, BUFFER_USAGE.UNIFORM);
            assert.equal(cameraBuffer.size, 80);
            assert.equal(cameraWrites.length, 1);
            assert.equal(cameraWrites[0].data, framePacket.cameraUniformArray);
            assert.equal(cameraWrites[0].bufferOffset, 0);
        });

        it('makes the bind group of the camera visible to the vertex stage and to the fragment stage', () => {
            const { preparePhase, renderPipelineRecords } = createSubject();
            const batch = createBatch(0, createTriangleGeometry().geometry, new NormalMaterial());

            const frameResources = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const [hdrRecord] = findRenderPipelineRecordsWithTargetFormat(renderPipelineRecords, HDR_TEXTURE_FORMAT);
            const { bindGroupLayouts } = readPipelineLayout(hdrRecord.descriptor.layout);
            const cameraBindGroupDescriptor = readBindGroupDescriptor(frameResources.cameraBindGroup);

            assert.deepEqual(bindGroupLayouts[0].entries, [
                {
                    binding: 0,
                    visibility: SHADER_STAGE.VERTEX | SHADER_STAGE.FRAGMENT,
                    buffer: { type: 'uniform' },
                },
            ]);
            assert.equal(cameraBindGroupDescriptor.layout, bindGroupLayouts[0]);
        });

        it('writes the world matrices of the instances into a storage buffer of the size of their array', () => {
            const { preparePhase, writes } = createSubject();
            const framePacket = createFramePacket([]);

            const { instanceBindGroup } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [instanceBuffer] = readBindGroupBuffers(instanceBindGroup);
            const instanceWrites = findWritesToBuffer(writes, instanceBuffer);

            assert.equal(instanceBuffer.usage & BUFFER_USAGE.STORAGE, BUFFER_USAGE.STORAGE);
            assert.equal(instanceBuffer.size, 4096);
            assert.equal(instanceBuffer.destroyCount, 0);
            assert.equal(instanceWrites.length, 1);
            assert.equal(instanceWrites[0].data, framePacket.instanceWorldMatrixArray);
            assert.equal(instanceWrites[0].bufferOffset, 0);
        });

        it('keeps the initial storage buffers for arrays of the default sizes', () => {
            const { preparePhase, buffers } = createSubject();
            const initialStorageBuffers = findBuffersWithUsage(buffers, BUFFER_USAGE.STORAGE);

            preparePhase.execute(createFramePacket([]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const storageBuffers = findBuffersWithUsage(buffers, BUFFER_USAGE.STORAGE);

            assertArrayIdentical(storageBuffers, initialStorageBuffers);
            assertArrayIdentical(findLiveBuffersWithUsage(buffers, BUFFER_USAGE.STORAGE), initialStorageBuffers);
        });

        it('keeps the bind groups while the arrays of the frame packet keep their sizes', () => {
            const { preparePhase, bindGroupDescriptors } = createSubject();
            const framePacket = createFramePacket([]);

            const { cameraBindGroup, instanceBindGroup, lightsBindGroup } = preparePhase.execute(
                framePacket,
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            );

            const bindGroupCount = bindGroupDescriptors.length;
            const frameResources = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(frameResources.cameraBindGroup, cameraBindGroup);
            assert.equal(frameResources.instanceBindGroup, instanceBindGroup);
            assert.equal(frameResources.lightsBindGroup, lightsBindGroup);
            assert.equal(bindGroupDescriptors.length, bindGroupCount);
        });

        it('replaces the storage buffer and the bind group of the instances when the array grows', () => {
            const { preparePhase } = createSubject();

            const framePacketA = createFramePacket([]);
            const framePacketB = createFramePacket([], 2 * INSTANCE_COUNT);

            const { cameraBindGroup, instanceBindGroup, lightsBindGroup } = preparePhase.execute(
                framePacketA,
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            );

            const frameResources = preparePhase.execute(framePacketB, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [instanceBufferA] = readBindGroupBuffers(instanceBindGroup);
            const [instanceBufferB] = readBindGroupBuffers(frameResources.instanceBindGroup);

            assert.equal(instanceBufferA.destroyCount, 1);
            assert.equal(instanceBufferB.destroyCount, 0);
            assert.equal(instanceBufferB.size, 8192);
            assert.equal(frameResources.cameraBindGroup, cameraBindGroup);
            assert.equal(frameResources.lightsBindGroup, lightsBindGroup);
        });

        it('writes the luminance of the ambient lights as floats before the number of the lights', () => {
            const { preparePhase } = createSubject();
            const framePacket = createFramePacket([]);

            framePacket.ambientLuminance.set(0.25, 1.5, 2.75);
            framePacket.directionalLightCount = 3;

            const { lightsBindGroup } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [lightsMetadataBuffer] = readBindGroupBuffers(lightsBindGroup);

            assert.deepEqual([...new Float32Array(lightsMetadataBuffer.contents, 0, 3)], [0.25, 1.5, 2.75]);
            assert.equal(new Uint32Array(lightsMetadataBuffer.contents)[3], 3);
        });

        it('writes the number of the directional lights as an integer into a uniform buffer of 32 bytes', () => {
            const { preparePhase } = createSubject();
            const framePacket = createFramePacket([]);

            framePacket.directionalLightCount = 3;

            const { lightsBindGroup } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [lightsMetadataBuffer] = readBindGroupBuffers(lightsBindGroup);

            assert.equal(lightsMetadataBuffer.usage & BUFFER_USAGE.UNIFORM, BUFFER_USAGE.UNIFORM);
            assert.equal(lightsMetadataBuffer.size, 32);
            assert.deepEqual([...new Uint32Array(lightsMetadataBuffer.contents)], [0, 0, 0, 3, 0, 0, 0, 0]);
        });

        it('writes the directional lights into a storage buffer of the size of their array in each frame', () => {
            const { preparePhase, writes } = createSubject();
            const framePacket = createFramePacket([]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { lightsBindGroup } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [, directionalLightBuffer] = readBindGroupBuffers(lightsBindGroup);
            const directionalLightWrites = findWritesToBuffer(writes, directionalLightBuffer);

            assert.equal(directionalLightBuffer.usage & BUFFER_USAGE.STORAGE, BUFFER_USAGE.STORAGE);
            assert.equal(directionalLightBuffer.size, 256);
            assert.equal(directionalLightWrites.length, 2);
            assert.equal(directionalLightWrites[1].data, framePacket.directionalLightArray);
            assert.equal(directionalLightWrites[1].bufferOffset, 0);
        });

        it('replaces the storage buffer of the directional lights and their bind group when the array grows', () => {
            const { preparePhase } = createSubject();

            const framePacketA = createFramePacket([]);
            const framePacketB = createFramePacket([]);

            framePacketB.directionalLightArray = new Float32Array(2 * 8 * DIRECTIONAL_LIGHT_COUNT);

            const { instanceBindGroup, lightsBindGroup } = preparePhase.execute(
                framePacketA,
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            );

            const frameResources = preparePhase.execute(framePacketB, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [lightsMetadataBufferA, directionalLightBufferA] = readBindGroupBuffers(lightsBindGroup);
            const [lightsMetadataBufferB, directionalLightBufferB] = readBindGroupBuffers(
                frameResources.lightsBindGroup,
            );

            assert.equal(lightsMetadataBufferB, lightsMetadataBufferA);
            assert.equal(directionalLightBufferA.destroyCount, 1);
            assert.equal(directionalLightBufferB.destroyCount, 0);
            assert.equal(directionalLightBufferB.size, 512);
            assert.equal(frameResources.instanceBindGroup, instanceBindGroup);
        });

        it('writes the number of the point lights as an integer after the number of the directional lights', () => {
            const { preparePhase } = createSubject();
            const framePacket = createFramePacket([]);

            framePacket.directionalLightCount = 3;
            framePacket.pointLightCount = 5;

            const { lightsBindGroup } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [lightsMetadataBuffer] = readBindGroupBuffers(lightsBindGroup);

            assert.deepEqual([...new Uint32Array(lightsMetadataBuffer.contents)], [0, 0, 0, 3, 5, 0, 0, 0]);
        });

        it('writes the point lights into a storage buffer of the size of their array in each frame', () => {
            const { preparePhase, writes } = createSubject();
            const framePacket = createFramePacket([]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { lightsBindGroup } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [, , pointLightBuffer] = readBindGroupBuffers(lightsBindGroup);
            const pointLightWrites = findWritesToBuffer(writes, pointLightBuffer);

            assert.equal(pointLightBuffer.usage & BUFFER_USAGE.STORAGE, BUFFER_USAGE.STORAGE);
            assert.equal(pointLightBuffer.size, 256);
            assert.equal(pointLightWrites.length, 2);
            assert.equal(pointLightWrites[1].data, framePacket.pointLightArray);
            assert.equal(pointLightWrites[1].bufferOffset, 0);
        });

        it('replaces only the storage buffer of the point lights when their array grows', () => {
            const { preparePhase } = createSubject();

            const framePacketA = createFramePacket([]);
            const framePacketB = createFramePacket([]);

            framePacketB.pointLightArray = new Float32Array(2 * 8 * POINT_LIGHT_COUNT);

            const { lightsBindGroup } = preparePhase.execute(framePacketA, CANVAS_WIDTH, CANVAS_HEIGHT);

            const frameResources = preparePhase.execute(framePacketB, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [, directionalLightBufferA, pointLightBufferA] = readBindGroupBuffers(lightsBindGroup);
            const [, directionalLightBufferB, pointLightBufferB] = readBindGroupBuffers(
                frameResources.lightsBindGroup,
            );

            assert.equal(directionalLightBufferB, directionalLightBufferA);
            assert.equal(pointLightBufferA.destroyCount, 1);
            assert.equal(pointLightBufferB.destroyCount, 0);
            assert.equal(pointLightBufferB.size, 512);
        });

        it('writes the number of the spot lights as an integer after the number of the point lights', () => {
            const { preparePhase } = createSubject();
            const framePacket = createFramePacket([]);

            framePacket.pointLightCount = 5;
            framePacket.spotLightCount = 7;

            const { lightsBindGroup } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [lightsMetadataBuffer] = readBindGroupBuffers(lightsBindGroup);

            assert.deepEqual([...new Uint32Array(lightsMetadataBuffer.contents)], [0, 0, 0, 0, 5, 7, 0, 0]);
        });

        it('writes the spot lights into a storage buffer of the size of their array in each frame', () => {
            const { preparePhase, writes } = createSubject();
            const framePacket = createFramePacket([]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { lightsBindGroup } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [, , , spotLightBuffer] = readBindGroupBuffers(lightsBindGroup);
            const spotLightWrites = findWritesToBuffer(writes, spotLightBuffer);

            assert.equal(spotLightBuffer.usage & BUFFER_USAGE.STORAGE, BUFFER_USAGE.STORAGE);
            assert.equal(spotLightBuffer.size, 512);
            assert.equal(spotLightWrites.length, 2);
            assert.equal(spotLightWrites[1].data, framePacket.spotLightArray);
            assert.equal(spotLightWrites[1].bufferOffset, 0);
        });

        it('replaces only the storage buffer of the spot lights when their array grows', () => {
            const { preparePhase } = createSubject();

            const framePacketA = createFramePacket([]);
            const framePacketB = createFramePacket([]);

            framePacketB.spotLightArray = new Float32Array(2 * 16 * SPOT_LIGHT_COUNT);

            const { lightsBindGroup } = preparePhase.execute(framePacketA, CANVAS_WIDTH, CANVAS_HEIGHT);

            const frameResources = preparePhase.execute(framePacketB, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [, , pointLightBufferA, spotLightBufferA] = readBindGroupBuffers(lightsBindGroup);
            const [, , pointLightBufferB, spotLightBufferB] = readBindGroupBuffers(frameResources.lightsBindGroup);

            assert.equal(pointLightBufferB, pointLightBufferA);
            assert.equal(spotLightBufferA.destroyCount, 1);
            assert.equal(spotLightBufferB.destroyCount, 0);
            assert.equal(spotLightBufferB.size, 1024);
        });

        it('stores the record of each batch at the index of that batch', () => {
            const { preparePhase } = createSubject();
            const material = new NormalMaterial();
            const batchA = createBatch(0, createTriangleGeometry().geometry, material);
            const batchB = createBatch(1, createTriangleGeometry().geometry, material);

            const framePacket = createFramePacket([batchA, batchB]);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(batchRecords.length, 2);
            assert.notEqual(batchRecords[0], batchRecords[1]);
        });

        it('retains the record of a batch between frames and drops the records of absent batches', () => {
            const { preparePhase } = createSubject();
            const material = new NormalMaterial();
            const batchA = createBatch(0, createTriangleGeometry().geometry, material);
            const batchB = createBatch(1, createTriangleGeometry().geometry, material);

            const framePacketA = createFramePacket([batchA, batchB]);

            const batchRecordB = preparePhase.execute(framePacketA, CANVAS_WIDTH, CANVAS_HEIGHT).batchRecords[1];

            batchB.index = 0;

            const framePacketB = createFramePacket([batchB]);

            const { batchRecords } = preparePhase.execute(framePacketB, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(batchRecords.length, 1);
            assert.equal(batchRecords[0], batchRecordB);
        });

        it('creates one vertex buffer for each attribute that the shader requires, in the required order', () => {
            const { preparePhase, buffers } = createSubject();
            const { geometry } = createTriangleGeometry();
            const batch = createBatch(0, geometry, new NormalMaterial());

            const { batchRecords } = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const vertexBuffers = findBuffersWithUsage(buffers, BUFFER_USAGE.VERTEX);

            assert.equal(vertexBuffers.length, 2);
            assertArrayIdentical(batchRecords[0].vertexBuffers, vertexBuffers);
            assert.deepEqual([...new Float32Array(vertexBuffers[0].contents)], [0, 0, 0, 1, 0, 0, 0, 1, 0]);
            assert.deepEqual([...new Float32Array(vertexBuffers[1].contents)], [0, 0, 1, 0, 0, 1, 0, 0, 1]);
        });

        it('shares the vertex buffers of an attribute between the batches that use it', () => {
            const { preparePhase, buffers } = createSubject();
            const { geometry } = createTriangleGeometry();
            const batchA = createBatch(0, geometry, new NormalMaterial());
            const batchB = createBatch(1, geometry, new OtherMaterial());

            const framePacket = createFramePacket([batchA, batchB]);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(findBuffersWithUsage(buffers, BUFFER_USAGE.VERTEX).length, 2);
            assert.equal(batchRecords[1].vertexBuffers.length, 1);
            assert.equal(batchRecords[1].vertexBuffers[0], batchRecords[0].vertexBuffers[0]);
        });

        it('writes an attribute again only when its version changes', () => {
            const { preparePhase, buffers, writes } = createSubject();
            const { geometry, positionAttribute } = createTriangleGeometry();
            const framePacket = createFramePacket([createBatch(0, geometry, new NormalMaterial())]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const vertexWriteCount = findWritesWithUsage(writes, BUFFER_USAGE.VERTEX).length;

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(findWritesWithUsage(writes, BUFFER_USAGE.VERTEX).length, vertexWriteCount);

            positionAttribute.setVertexFromArray(0, [5, 6, 7]);
            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const vertexBuffers = findBuffersWithUsage(buffers, BUFFER_USAGE.VERTEX);
            const vertexWrites = findWritesWithUsage(writes, BUFFER_USAGE.VERTEX);

            assert.equal(vertexBuffers.length, 2);
            assert.equal(vertexWrites.length, vertexWriteCount + 1);
            assert.equal(vertexWrites[vertexWriteCount].buffer, vertexBuffers[0]);
            assert.deepEqual([...new Float32Array(vertexBuffers[0].contents)], [5, 6, 7, 1, 0, 0, 0, 1, 0]);
        });

        it('throws an Error for a geometry that lacks an attribute that the shader requires', () => {
            const { preparePhase } = createSubject();
            const positionAttribute = new VertexAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], VertexFormat.FLOAT32X3);
            const geometry = new Geometry().setAttribute(VertexAttributeName.POSITION, positionAttribute);
            const framePacket = createFramePacket([createBatch(0, geometry, new NormalMaterial())]);

            assert.throws(() => preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT), {
                name: 'Error',
                message: 'RendererPreparePhase.execute: expected a geometry with the attribute NORMAL, received a geometry without it.',
            });
        });

        it('draws a geometry without indices by the number of its vertices', () => {
            const { preparePhase, buffers } = createSubject();
            const { geometry } = createTriangleGeometry();
            const batch = createBatch(0, geometry, new NormalMaterial());

            const { batchRecords } = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(batchRecords[0].indexBuffer, null);
            assert.equal(batchRecords[0].indexFormat, null);
            assert.equal(batchRecords[0].drawCount, 3);
            assert.equal(findBuffersWithUsage(buffers, BUFFER_USAGE.INDEX).length, 0);
        });

        it('draws a geometry with 16-bit indices by the number of its indices', () => {
            const { preparePhase, buffers } = createSubject();
            const { geometry } = createTriangleGeometry();
            const batch = createBatch(0, geometry, new NormalMaterial());

            geometry.setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));

            const { batchRecords } = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const indexBuffers = findLiveBuffersWithUsage(buffers, BUFFER_USAGE.INDEX);

            assert.equal(indexBuffers.length, 1);
            assert.equal(batchRecords[0].indexBuffer, indexBuffers[0]);
            assert.equal(batchRecords[0].indexFormat, 'uint16');
            assert.equal(batchRecords[0].drawCount, 6);
            assert.deepEqual([...new Uint16Array(indexBuffers[0].contents)], [0, 1, 2, 2, 1, 0]);
        });

        it('draws a geometry with 32-bit indices in the format of those indices', () => {
            const { preparePhase } = createSubject();
            const { geometry } = createTriangleGeometry();
            const batch = createBatch(0, geometry, new NormalMaterial());

            geometry.setIndices(new Uint32Array([0, 1, 2]));

            const { batchRecords } = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(batchRecords[0].indexFormat, 'uint32');
            assert.equal(batchRecords[0].drawCount, 3);
        });

        it('creates one index buffer for the indices of a new geometry', () => {
            const { preparePhase, buffers } = createSubject();
            const { geometry } = createTriangleGeometry();

            const framePacket = createFramePacket([createBatch(0, geometry, new NormalMaterial())]);

            geometry.setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));
            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(findBuffersWithUsage(buffers, BUFFER_USAGE.INDEX).length, 1);
        });

        it('uploads 16-bit indices whose byte length is not a multiple of 4', () => {
            const { preparePhase, buffers } = createSubject();
            const { geometry } = createTriangleGeometry();
            const framePacket = createFramePacket([createBatch(0, geometry, new NormalMaterial())]);

            geometry.setIndices(new Uint16Array([0, 1, 2]));
            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [indexBufferA] = findLiveBuffersWithUsage(buffers, BUFFER_USAGE.INDEX);

            geometry.setIndices(new Uint16Array([2, 1, 0]));
            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [indexBufferB] = findLiveBuffersWithUsage(buffers, BUFFER_USAGE.INDEX);

            assert.equal(indexBufferA.size, 8);
            assert.deepEqual([...new Uint16Array(indexBufferA.contents, 0, 3)], [0, 1, 2]);
            assert.equal(indexBufferB.size, 8);
            assert.deepEqual([...new Uint16Array(indexBufferB.contents, 0, 3)], [2, 1, 0]);
        });

        it('replaces the index buffer only when the version of the geometry changes', () => {
            const { preparePhase, buffers } = createSubject();
            const { geometry } = createTriangleGeometry();
            const framePacket = createFramePacket([createBatch(0, geometry, new NormalMaterial())]);

            geometry.setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));
            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [indexBufferA] = findLiveBuffersWithUsage(buffers, BUFFER_USAGE.INDEX);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assertArrayIdentical(findLiveBuffersWithUsage(buffers, BUFFER_USAGE.INDEX), [indexBufferA]);

            geometry.setIndices(new Uint16Array([2, 1, 0, 0, 1, 2]));

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const indexBuffers = findLiveBuffersWithUsage(buffers, BUFFER_USAGE.INDEX);

            assert.equal(indexBufferA.destroyCount, 1);
            assert.equal(indexBuffers.length, 1);
            assert.notEqual(indexBuffers[0], indexBufferA);
            assert.equal(batchRecords[0].indexBuffer, indexBuffers[0]);
        });

        it('destroys the index buffer of a geometry that loses its indices', () => {
            const { preparePhase, buffers } = createSubject();
            const { geometry } = createTriangleGeometry();
            const framePacket = createFramePacket([createBatch(0, geometry, new NormalMaterial())]);

            geometry.setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));
            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            geometry.setIndices(null);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(findLiveBuffersWithUsage(buffers, BUFFER_USAGE.INDEX).length, 0);
            assert.equal(batchRecords[0].indexBuffer, null);
            assert.equal(batchRecords[0].indexFormat, null);
            assert.equal(batchRecords[0].drawCount, 3);
        });

        it('describes a render pipeline by the shader and the formats of the required attributes', () => {
            const { preparePhase, renderPipelineRecords } = createSubject();
            const { geometry } = createTriangleGeometry();
            const batch = createBatch(0, geometry, new NormalMaterial());

            const { batchRecords } = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const hdrRecords = findRenderPipelineRecordsWithTargetFormat(renderPipelineRecords, HDR_TEXTURE_FORMAT);
            const { vertex, fragment, primitive, depthStencil } = hdrRecords[0].descriptor;

            assert.equal(hdrRecords.length, 1);
            assert.equal(batchRecords[0].renderPipeline, hdrRecords[0].renderPipeline);
            assert.equal(vertex.entryPoint, 'vertexStage');
            assert.deepEqual(vertex.buffers, [
                {
                    arrayStride: 12,
                    stepMode: 'vertex',
                    attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
                },
                {
                    arrayStride: 12,
                    stepMode: 'vertex',
                    attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x3' }],
                },
            ]);
            assert.ok(fragment);
            assert.equal(fragment.entryPoint, 'fragmentStage');
            assert.deepEqual(fragment.targets, [{ format: HDR_TEXTURE_FORMAT }]);
            assert.deepEqual(primitive, { topology: 'triangle-list', cullMode: 'back' });
            assert.deepEqual(depthStencil, {
                format: DEPTH_TEXTURE_FORMAT,
                depthCompare: 'greater-equal',
                depthWriteEnabled: true,
            });
        });

        it('shares one render pipeline and one shader module between geometries of the same formats', () => {
            const { preparePhase, shaderCodes, renderPipelineRecords } = createSubject();
            const material = new NormalMaterial();
            const batchA = createBatch(0, createTriangleGeometry().geometry, material);
            const batchB = createBatch(1, createTriangleGeometry().geometry, material);
            const framePacket = createFramePacket([batchA, batchB]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const materialShaderCodes = shaderCodes.filter((shaderCode) => shaderCode === material.shader.code);
            const hdrRecords = findRenderPipelineRecordsWithTargetFormat(renderPipelineRecords, HDR_TEXTURE_FORMAT);

            assert.equal(materialShaderCodes.length, 1);
            assert.equal(hdrRecords.length, 1);
            assert.equal(batchRecords[0].renderPipeline, batchRecords[1].renderPipeline);
        });

        it('creates a render pipeline for each shader', () => {
            const { preparePhase, renderPipelineRecords } = createSubject();
            const { geometry } = createTriangleGeometry();
            const batchA = createBatch(0, geometry, new NormalMaterial());
            const batchB = createBatch(1, geometry, new OtherMaterial());
            const framePacket = createFramePacket([batchA, batchB]);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const hdrRecords = findRenderPipelineRecordsWithTargetFormat(renderPipelineRecords, HDR_TEXTURE_FORMAT);
            const { vertex } = hdrRecords[1].descriptor;

            assert.equal(hdrRecords.length, 2);
            assert.equal(batchRecords[1].renderPipeline, hdrRecords[1].renderPipeline);
            assert.equal(readShaderModuleCode(vertex.module), 'other');
            assert.equal(vertex.entryPoint, 'otherVertexStage');
            assert.deepEqual(vertex.buffers, [
                {
                    arrayStride: 12,
                    stepMode: 'vertex',
                    attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
                },
            ]);
        });

        it('creates a render pipeline when an attribute is replaced by an attribute of another format', () => {
            const { preparePhase, renderPipelineRecords } = createSubject();
            const { geometry } = createTriangleGeometry();
            const framePacket = createFramePacket([createBatch(0, geometry, new NormalMaterial())]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const flatPositionAttribute = new VertexAttribute([0, 0, 1, 0, 0, 1], VertexFormat.FLOAT32X2);

            geometry.setAttribute(VertexAttributeName.POSITION, flatPositionAttribute);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const hdrRecords = findRenderPipelineRecordsWithTargetFormat(renderPipelineRecords, HDR_TEXTURE_FORMAT);
            const vertexBufferLayouts = [...hdrRecords[1].descriptor.vertex.buffers ?? []];

            assert.equal(hdrRecords.length, 2);
            assert.equal(batchRecords[0].renderPipeline, hdrRecords[1].renderPipeline);
            assert.deepEqual(vertexBufferLayouts[0], {
                arrayStride: 8,
                stepMode: 'vertex',
                attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x2' }],
            });
        });

        it('writes the parameters of a material into a uniform buffer of the size that its shader states', () => {
            const { preparePhase, writes } = createSubject();
            const material = new StandardMaterial().setMetallic(0.4).setRoughness(0.6).setReflectance(0.8);
            const batch = createBatch(0, createTriangleGeometry().geometry, material);

            material.baseColor.set(0.1, 0.2, 0.3);

            const { batchRecords } = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const { buffer } = readMaterialBindGroup(batchRecords[0].materialBindGroup);

            assert.equal(buffer.usage & BUFFER_USAGE.UNIFORM, BUFFER_USAGE.UNIFORM);
            assert.equal(buffer.size, 32);
            assert.equal(findWritesToBuffer(writes, buffer).length, 1);
            assertArrayClose(new Float32Array(buffer.contents), [0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 0, 0], 1e-6);
        });

        it('creates no bind group for a material without parameters', () => {
            const { preparePhase } = createSubject();
            const batch = createBatch(0, createTriangleGeometry().geometry, new NormalMaterial());

            const { batchRecords } = preparePhase.execute(createFramePacket([batch]), CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(batchRecords[0].materialBindGroup, null);
        });

        it('writes nothing for an unchanged material', () => {
            const { preparePhase, writes } = createSubject();
            const batch = createBatch(0, createTriangleGeometry().geometry, new StandardMaterial());
            const framePacket = createFramePacket([batch]);

            const { materialBindGroup } = preparePhase.execute(
                framePacket,
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            ).batchRecords[0];

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { buffer } = readMaterialBindGroup(materialBindGroup);

            assert.equal(batchRecords[0].materialBindGroup, materialBindGroup);
            assert.equal(findWritesToBuffer(writes, buffer).length, 1);
        });

        it('writes the parameters once for a change in place of the base color and keeps the bind group', () => {
            const { preparePhase, writes } = createSubject();
            const material = new StandardMaterial();
            const framePacket = createFramePacket([createBatch(0, createTriangleGeometry().geometry, material)]);

            const { materialBindGroup } = preparePhase.execute(
                framePacket,
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            ).batchRecords[0];

            material.baseColor.set(0.5, 0.25, 0);
            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { buffer } = readMaterialBindGroup(materialBindGroup);

            assert.equal(batchRecords[0].materialBindGroup, materialBindGroup);
            assert.equal(findWritesToBuffer(writes, buffer).length, 2);
            assert.deepEqual([...new Float32Array(buffer.contents, 0, 3)], [0.5, 0.25, 0]);
        });

        it('writes the parameters again when a method assigns a parameter', () => {
            const { preparePhase, writes } = createSubject();
            const material = new StandardMaterial();
            const framePacket = createFramePacket([createBatch(0, createTriangleGeometry().geometry, material)]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);
            material.setRoughness(0.25);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { buffer } = readMaterialBindGroup(batchRecords[0].materialBindGroup);

            assert.equal(findWritesToBuffer(writes, buffer).length, 2);
            assert.equal(new Float32Array(buffer.contents)[4], 0.25);
        });

        it('shares the bind group of a material between its batches and writes its parameters once', () => {
            const { preparePhase, writes } = createSubject();
            const material = new StandardMaterial();
            const batchA = createBatch(0, createTriangleGeometry().geometry, material);
            const batchB = createBatch(1, createTriangleGeometry().geometry, material);
            const framePacket = createFramePacket([batchA, batchB]);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const { buffer } = readMaterialBindGroup(batchRecords[0].materialBindGroup);

            assert.equal(batchRecords[1].materialBindGroup, batchRecords[0].materialBindGroup);
            assert.equal(findWritesToBuffer(writes, buffer).length, 1);
        });

        it('gives two materials of one shader separate buffers and one render pipeline', () => {
            const { preparePhase } = createSubject();
            const { geometry } = createTriangleGeometry();
            const batchA = createBatch(0, geometry, new StandardMaterial());
            const batchB = createBatch(1, geometry, new StandardMaterial());
            const framePacket = createFramePacket([batchA, batchB]);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const bindGroupA = readMaterialBindGroup(batchRecords[0].materialBindGroup);
            const bindGroupB = readMaterialBindGroup(batchRecords[1].materialBindGroup);

            assert.notEqual(bindGroupA.buffer, bindGroupB.buffer);
            assert.equal(batchRecords[0].renderPipeline, batchRecords[1].renderPipeline);
        });

        it('lays out a render pipeline with the bind group of the material only for a shader with parameters', () => {
            const { preparePhase, renderPipelineRecords } = createSubject();
            const { geometry } = createTriangleGeometry();
            const batchA = createBatch(0, geometry, new NormalMaterial());
            const batchB = createBatch(1, geometry, new StandardMaterial());
            const framePacket = createFramePacket([batchA, batchB]);

            const { batchRecords } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const hdrRecords = findRenderPipelineRecordsWithTargetFormat(renderPipelineRecords, HDR_TEXTURE_FORMAT);
            const bindGroupLayoutsA = readPipelineLayout(hdrRecords[0].descriptor.layout).bindGroupLayouts;
            const bindGroupLayoutsB = readPipelineLayout(hdrRecords[1].descriptor.layout).bindGroupLayouts;
            const { layout } = readMaterialBindGroup(batchRecords[1].materialBindGroup);

            assert.equal(bindGroupLayoutsA.length, 2);
            assert.equal(bindGroupLayoutsB.length, 4);
            assert.equal(bindGroupLayoutsB[0], bindGroupLayoutsA[0]);
            assert.equal(bindGroupLayoutsB[1], bindGroupLayoutsA[1]);
            assert.equal(bindGroupLayoutsB[2], layout);
            assert.deepEqual(bindGroupLayoutsB[2].entries, [
                { binding: 0, visibility: SHADER_STAGE.FRAGMENT, buffer: { type: 'uniform' } },
            ]);
        });

        it('lays out a render pipeline with the bind group of the lights at the index 3 without parameters', () => {
            const { preparePhase, renderPipelineRecords } = createSubject();
            const batch = createBatch(0, createTriangleGeometry().geometry, new LightMaterial());

            const { lightsBindGroup } = preparePhase.execute(
                createFramePacket([batch]),
                CANVAS_WIDTH,
                CANVAS_HEIGHT,
            );

            const [hdrRecord] = findRenderPipelineRecordsWithTargetFormat(renderPipelineRecords, HDR_TEXTURE_FORMAT);
            const { bindGroupLayouts } = readPipelineLayout(hdrRecord.descriptor.layout);

            assert.equal(bindGroupLayouts.length, 4);
            assert.equal(bindGroupLayouts[2] ?? null, null);
            assert.equal(bindGroupLayouts[3], readBindGroupDescriptor(lightsBindGroup).layout);
            assert.deepEqual(bindGroupLayouts[3].entries, [
                { binding: 0, visibility: SHADER_STAGE.FRAGMENT, buffer: { type: 'uniform' } },
                { binding: 1, visibility: SHADER_STAGE.FRAGMENT, buffer: { type: 'read-only-storage' } },
                { binding: 2, visibility: SHADER_STAGE.FRAGMENT, buffer: { type: 'read-only-storage' } },
                { binding: 3, visibility: SHADER_STAGE.FRAGMENT, buffer: { type: 'read-only-storage' } },
            ]);
        });

        it('creates an HDR texture and a depth texture of the size of the canvas', () => {
            const { preparePhase, textures } = createSubject();

            preparePhase.execute(createFramePacket([]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const hdrTextures = findLiveTexturesWithFormat(textures, HDR_TEXTURE_FORMAT);
            const depthTextures = findLiveTexturesWithFormat(textures, DEPTH_TEXTURE_FORMAT);

            assert.equal(hdrTextures.length, 1);
            assert.equal(hdrTextures[0].width, CANVAS_WIDTH);
            assert.equal(hdrTextures[0].height, CANVAS_HEIGHT);
            assert.equal(depthTextures.length, 1);
            assert.equal(depthTextures[0].width, CANVAS_WIDTH);
            assert.equal(depthTextures[0].height, CANVAS_HEIGHT);
        });

        it('places the views of the HDR texture and of the depth texture in the frame resources', () => {
            const { preparePhase, textures } = createSubject();

            const frameResources = preparePhase.execute(createFramePacket([]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const [hdrTexture] = findLiveTexturesWithFormat(textures, HDR_TEXTURE_FORMAT);
            const [depthTexture] = findLiveTexturesWithFormat(textures, DEPTH_TEXTURE_FORMAT);

            assert.equal(frameResources.hdrTextureView, hdrTexture.view);
            assert.equal(frameResources.depthTextureView, depthTexture.view);
        });

        it('keeps both textures while the size of the canvas is unchanged', () => {
            const { preparePhase, textures } = createSubject();
            const framePacket = createFramePacket([]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const textureCount = textures.length;
            const [hdrTexture] = findLiveTexturesWithFormat(textures, HDR_TEXTURE_FORMAT);
            const [depthTexture] = findLiveTexturesWithFormat(textures, DEPTH_TEXTURE_FORMAT);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(textures.length, textureCount);
            assert.equal(hdrTexture.destroyCount, 0);
            assert.equal(depthTexture.destroyCount, 0);
        });

        it('replaces both textures and their views when the size of the canvas changes', () => {
            const { preparePhase, textures } = createSubject();
            const framePacket = createFramePacket([]);

            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const [hdrTextureA] = findLiveTexturesWithFormat(textures, HDR_TEXTURE_FORMAT);
            const [depthTextureA] = findLiveTexturesWithFormat(textures, DEPTH_TEXTURE_FORMAT);

            const frameResources = preparePhase.execute(framePacket, 400, 300);

            const hdrTextures = findLiveTexturesWithFormat(textures, HDR_TEXTURE_FORMAT);
            const depthTextures = findLiveTexturesWithFormat(textures, DEPTH_TEXTURE_FORMAT);

            assert.equal(hdrTextureA.destroyCount, 1);
            assert.equal(depthTextureA.destroyCount, 1);
            assert.equal(hdrTextures.length, 1);
            assert.equal(hdrTextures[0].width, 400);
            assert.equal(hdrTextures[0].height, 300);
            assert.equal(depthTextures.length, 1);
            assert.equal(depthTextures[0].width, 400);
            assert.equal(depthTextures[0].height, 300);
            assert.equal(frameResources.hdrTextureView, hdrTextures[0].view);
            assert.equal(frameResources.depthTextureView, depthTextures[0].view);
        });

        it('binds the view of the HDR texture in the bind group of the HDR texture', () => {
            const { preparePhase, textures } = createSubject();

            const frameResources = preparePhase.execute(createFramePacket([]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const [hdrTexture] = findLiveTexturesWithFormat(textures, HDR_TEXTURE_FORMAT);
            const hdrTextureBindGroupDescriptor = readBindGroupDescriptor(frameResources.hdrTextureBindGroup);

            assert.deepEqual([...hdrTextureBindGroupDescriptor.entries], [{ binding: 0, resource: hdrTexture.view }]);
        });

        it('keeps the bind group of the HDR texture while the size of the canvas is unchanged', () => {
            const { preparePhase } = createSubject();
            const framePacket = createFramePacket([]);

            const { hdrTextureBindGroup } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);
            const frameResources = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            assert.equal(frameResources.hdrTextureBindGroup, hdrTextureBindGroup);
        });

        it('creates the bind group of the HDR texture again when the size of the canvas changes', () => {
            const { preparePhase, textures } = createSubject();
            const framePacket = createFramePacket([]);

            const { hdrTextureBindGroup } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);
            const frameResources = preparePhase.execute(framePacket, 400, 300);

            const [hdrTexture] = findLiveTexturesWithFormat(textures, HDR_TEXTURE_FORMAT);
            const hdrTextureBindGroupDescriptor = readBindGroupDescriptor(frameResources.hdrTextureBindGroup);

            assert.notEqual(frameResources.hdrTextureBindGroup, hdrTextureBindGroup);
            assert.deepEqual([...hdrTextureBindGroupDescriptor.entries], [{ binding: 0, resource: hdrTexture.view }]);
        });

        it('creates the render pipeline of the tone mapper of the frame packet', () => {
            const { preparePhase, renderPipelineRecords } = createSubject();
            const framePacket = createFramePacket([]);

            framePacket.toneMapper = ToneMapper.ACES;

            const frameResources = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const canvasRecords = findRenderPipelineRecordsWithTargetFormat(
                renderPipelineRecords,
                PREFERRED_CANVAS_VIEW_FORMAT,
            );

            const toneMapperShader = getToneMapperShader(ToneMapper.ACES);
            const { vertex, fragment, depthStencil } = canvasRecords[0].descriptor;

            assert.equal(canvasRecords.length, 1);
            assert.equal(frameResources.toneMappingRenderPipeline, canvasRecords[0].renderPipeline);
            assert.equal(readShaderModuleCode(vertex.module), toneMapperShader.code);
            assert.equal(vertex.entryPoint, toneMapperShader.vertexStageEntryPoint);
            assert.equal(vertex.buffers ?? null, null);
            assert.ok(fragment);
            assert.equal(readShaderModuleCode(fragment.module), toneMapperShader.code);
            assert.equal(fragment.entryPoint, toneMapperShader.fragmentStageEntryPoint);
            assert.deepEqual(fragment.targets, [{ format: PREFERRED_CANVAS_VIEW_FORMAT }]);
            assert.equal(depthStencil ?? null, null);
        });

        it('creates the render pipeline of each tone mapper once and retains it', () => {
            const { preparePhase, renderPipelineRecords } = createSubject();
            const framePacket = createFramePacket([]);

            framePacket.toneMapper = ToneMapper.ACES;

            const { toneMappingRenderPipeline } = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            framePacket.toneMapper = ToneMapper.AGX;
            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            framePacket.toneMapper = ToneMapper.ACES;

            const frameResources = preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const canvasRecords = findRenderPipelineRecordsWithTargetFormat(
                renderPipelineRecords,
                PREFERRED_CANVAS_VIEW_FORMAT,
            );

            assert.equal(canvasRecords.length, 2);
            assert.equal(frameResources.toneMappingRenderPipeline, toneMappingRenderPipeline);
        });

        it('shares one pipeline layout between the render pipelines of the tone mappers', () => {
            const { preparePhase, renderPipelineRecords } = createSubject();
            const framePacket = createFramePacket([]);

            framePacket.toneMapper = ToneMapper.ACES;
            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            framePacket.toneMapper = ToneMapper.AGX;
            preparePhase.execute(framePacket, CANVAS_WIDTH, CANVAS_HEIGHT);

            const canvasRecords = findRenderPipelineRecordsWithTargetFormat(
                renderPipelineRecords,
                PREFERRED_CANVAS_VIEW_FORMAT,
            );

            assert.equal(canvasRecords.length, 2);
            assert.equal(canvasRecords[1].descriptor.layout, canvasRecords[0].descriptor.layout);
        });

        it('lays out the render pipelines of the tone mappers with one bind group that holds the HDR texture', () => {
            const { preparePhase, renderPipelineRecords } = createSubject();

            const frameResources = preparePhase.execute(createFramePacket([]), CANVAS_WIDTH, CANVAS_HEIGHT);

            const [canvasRecord] = findRenderPipelineRecordsWithTargetFormat(
                renderPipelineRecords,
                PREFERRED_CANVAS_VIEW_FORMAT,
            );

            const { bindGroupLayouts } = readPipelineLayout(canvasRecord.descriptor.layout);
            const hdrTextureBindGroupDescriptor = readBindGroupDescriptor(frameResources.hdrTextureBindGroup);

            assert.equal(bindGroupLayouts.length, 1);
            assert.deepEqual(bindGroupLayouts[0].entries, [
                {
                    binding: 0,
                    visibility: SHADER_STAGE.FRAGMENT,
                    texture: { sampleType: 'unfilterable-float', viewDimension: '2d' },
                },
            ]);
            assert.equal(hdrTextureBindGroupDescriptor.layout, bindGroupLayouts[0]);
        });
    });
});
