import { globals } from 'webgpu';

interface FakeBuffer {
    size: number;
    usage: number;
    contents: ArrayBuffer;
    destroyCount: number;
    getMappedRange(): ArrayBuffer;
    unmap(): void;
    destroy(): void;
}

interface FakeBufferWrite {
    buffer: FakeBuffer;
    bufferOffset: number;
    data: ArrayBufferView;
}

interface FakeTexture {
    width: number;
    height: number;
    depthOrArrayLayers: number;
    dimension: GPUTextureDimension;
    format: GPUTextureFormat;
    usage: number;
    sampleCount: number;
    mipLevelCount: number;
    view: object;
    destroyCount: number;
    createView(): object;
    destroy(): void;
}

interface FakeShaderModule {
    code: string;
    getCompilationInfo(): Promise<object>;
}

interface FakeBindGroupLayout {
    entries: GPUBindGroupLayoutEntry[];
}

interface FakeBindGroup {
    layout: GPUBindGroupLayout;
    entries: GPUBindGroupEntry[];
}

interface FakePipelineLayout {
    bindGroupLayouts: unknown[];
}

interface FakeRenderPipeline {
    descriptor: GPURenderPipelineDescriptor;
}

/**
 * Creates a fake WebGPU device, the lists of the objects that it creates, and the list of its writes to buffers.
 *
 * @remarks The lists hold the objects that the methods of the device return, in the order of their creation.
 * @remarks Each write changes the contents of its buffer.
 * @remarks The device throws an Error for a write to a destroyed buffer, for a data offset other than 0, and for a
 * byte length that is not a multiple of 4.
 * @remarks The call defines the global objects of WebGPU, such as `GPUBufferUsage`, and never removes them.
 */
function createFakeGPUDevice() {
    Object.assign(globalThis, globals);

    const buffers: FakeBuffer[] = [];
    const bufferWrites: FakeBufferWrite[] = [];

    const textures: FakeTexture[] = [];
    const shaderModules: FakeShaderModule[] = [];

    const bindGroupLayouts: FakeBindGroupLayout[] = [];
    const bindGroups: FakeBindGroup[] = [];

    const pipelineLayouts: FakePipelineLayout[] = [];
    const renderPipelines: FakeRenderPipeline[] = [];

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

    function writeBuffer(buffer: FakeBuffer, bufferOffset: number, data: ArrayBufferView, dataOffset = 0) {
        if (buffer.destroyCount > 0) {
            throw new Error('writeBuffer: expected a buffer that is not destroyed, received a destroyed buffer.');
        }

        if (dataOffset !== 0) {
            throw new Error(`writeBuffer: expected the data offset 0, received ${dataOffset}.`);
        }

        if (data.byteLength % 4 !== 0) {
            throw new Error(`writeBuffer: expected a byte length that is a multiple of 4, received ${data.byteLength}.`);
        }

        const dataBytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);

        new Uint8Array(buffer.contents).set(dataBytes, bufferOffset);

        bufferWrites.push({ buffer, bufferOffset, data });
    }

    function createTexture(descriptor: GPUTextureDescriptor) {
        const [width = 0, height = 1, depthOrArrayLayers = 1] = descriptor.size as number[];
        const view = {};

        const texture: FakeTexture = {
            width,
            height,
            depthOrArrayLayers,
            dimension: descriptor.dimension ?? '2d',
            format: descriptor.format,
            usage: descriptor.usage,
            sampleCount: descriptor.sampleCount ?? 1,
            mipLevelCount: descriptor.mipLevelCount ?? 1,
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
        const shaderModule: FakeShaderModule = {
            code: descriptor.code,
            getCompilationInfo: async () => ({ messages: [] }),
        };

        shaderModules.push(shaderModule);

        return shaderModule;
    }

    function createBindGroupLayout(descriptor: GPUBindGroupLayoutDescriptor) {
        const bindGroupLayout: FakeBindGroupLayout = { entries: [...descriptor.entries] };

        bindGroupLayouts.push(bindGroupLayout);

        return bindGroupLayout;
    }

    function createBindGroup(descriptor: GPUBindGroupDescriptor) {
        const bindGroup: FakeBindGroup = { layout: descriptor.layout, entries: [...descriptor.entries] };

        bindGroups.push(bindGroup);

        return bindGroup;
    }

    function createPipelineLayout(descriptor: GPUPipelineLayoutDescriptor) {
        const pipelineLayout: FakePipelineLayout = { bindGroupLayouts: [...descriptor.bindGroupLayouts] };

        pipelineLayouts.push(pipelineLayout);

        return pipelineLayout;
    }

    function createRenderPipeline(descriptor: GPURenderPipelineDescriptor) {
        const renderPipeline: FakeRenderPipeline = { descriptor };

        renderPipelines.push(renderPipeline);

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
        bufferWrites,
        textures,
        shaderModules,
        bindGroupLayouts,
        bindGroups,
        pipelineLayouts,
        renderPipelines,
    };
}

export { createFakeGPUDevice };
