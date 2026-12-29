import assert from 'node:assert/strict';

import {
    after,
    afterEach,
    before,
    describe,
    it,
} from 'node:test';

import { RenderDevice } from './render-device.ts';
import { RenderDeviceState } from './render-device-state.ts';

interface FakeCall {
    method: string;
    argument: unknown;
    result: object;
}

const PREFERRED_CANVAS_FORMAT = 'rgba8unorm';

const MIP_LEVEL_COUNT_CASES = [
    { width: 1, height: 1, mipLevelCount: 1 },
    { width: 4, height: 4, mipLevelCount: 3 },
    { width: 5, height: 3, mipLevelCount: 3 },
    { width: 256, height: 1, mipLevelCount: 9 },
];

const TEXTURE_USAGE_WITHOUT_TRANSIENT_ATTACHMENT = Object.freeze({
    TEXTURE_BINDING: 4,
    RENDER_ATTACHMENT: 16,
}) as unknown as GPUTextureUsage;

function settle() {
    return new Promise((resolve) => {
        setImmediate(resolve);
    });
}

function stubNavigatorGPU(gpu: object) {
    Object.defineProperty(navigator, 'gpu', { configurable: true, value: gpu });
}

function findCall(calls: FakeCall[], method: string) {
    const call = calls.find((candidate) => candidate.method === method);

    assert.ok(call);

    return call;
}

function createFakeDevice(compilationMessages: object[] = []) {
    const eventTarget = new EventTarget();
    const calls: FakeCall[] = [];

    let resolveLost: (info: GPUDeviceLostInfo) => void = () => {};

    const lost = new Promise<GPUDeviceLostInfo>((resolve) => {
        resolveLost = resolve;
    });

    function record(method: string) {
        return (argument: unknown) => {
            const result = { method };

            calls.push({ method, argument, result });

            return result;
        };
    }

    function createBuffer(argument: GPUBufferDescriptor) {
        const mappedRange = new ArrayBuffer(argument.size);
        const result = { method: 'createBuffer', getMappedRange: () => mappedRange, unmap: () => {} };

        calls.push({ method: 'createBuffer', argument, result });

        return result;
    }

    function createTexture(argument: unknown) {
        const result = { method: 'createTexture', createView: () => ({ method: 'createView' }) };

        calls.push({ method: 'createTexture', argument, result });

        return result;
    }

    function createShaderModule(argument: unknown) {
        const result = {
            method: 'createShaderModule',
            getCompilationInfo: async () => ({ messages: compilationMessages }),
        };

        calls.push({ method: 'createShaderModule', argument, result });

        return result;
    }

    const gpuDevice = {
        limits: { maxTextureDimension2D: 8192 },
        lost,
        queue: { submit: record('submit') },
        addEventListener: eventTarget.addEventListener.bind(eventTarget),
        createBuffer,
        createTexture,
        createSampler: record('createSampler'),
        createBindGroupLayout: record('createBindGroupLayout'),
        createBindGroup: record('createBindGroup'),
        createPipelineLayout: record('createPipelineLayout'),
        createRenderPipeline: record('createRenderPipeline'),
        createCommandEncoder: record('createCommandEncoder'),
        createShaderModule,
        destroy: record('destroy'),
    } as unknown as GPUDevice;

    function loseDevice(reason: string) {
        resolveLost({ reason, message: 'lost' } as GPUDeviceLostInfo);
    }

    function emitUncapturedError(error: object) {
        eventTarget.dispatchEvent(Object.assign(new Event('uncapturederror'), { error }));
    }

    return {
        gpuDevice,
        device: new RenderDevice(gpuDevice, PREFERRED_CANVAS_FORMAT),
        calls,
        loseDevice,
        emitUncapturedError,
    };
}

function createFakeCanvas(context: object | null) {
    return { getContext: () => context } as unknown as HTMLCanvasElement;
}

describe('RenderDevice', () => {
    before(() => {
        Object.assign(globalThis, {
            GPUBufferUsage: { COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128 },
            GPUTextureUsage: { COPY_DST: 2, TEXTURE_BINDING: 4, RENDER_ATTACHMENT: 16, TRANSIENT_ATTACHMENT: 32 },
        });
    });

    after(() => {
        Reflect.deleteProperty(globalThis, 'GPUBufferUsage');
        Reflect.deleteProperty(globalThis, 'GPUTextureUsage');
    });

    describe('create()', () => {
        afterEach(() => {
            Reflect.deleteProperty(navigator, 'gpu');
        });

        it('rejects in an environment without WebGPU', async () => {
            await assert.rejects(() => RenderDevice.create(), {
                name: 'Error',
                message: /^RenderDevice\.create: /,
            });
        });

        it('rejects when no adapter is available', async () => {
            stubNavigatorGPU({ requestAdapter: async () => null });

            await assert.rejects(() => RenderDevice.create(), {
                name: 'Error',
                message: /^RenderDevice\.create: /,
            });
        });

        it('passes the options to WebGPU unchanged and creates a device', async () => {
            const { gpuDevice } = createFakeDevice();
            const adapterOptions = { powerPreference: 'high-performance' } as const;
            const deviceDescriptor = { label: 'device' };
            const receivedAdapterOptions: unknown[] = [];
            const receivedDeviceDescriptors: unknown[] = [];

            stubNavigatorGPU({
                getPreferredCanvasFormat: () => PREFERRED_CANVAS_FORMAT,
                requestAdapter: async (options: unknown) => {
                    receivedAdapterOptions.push(options);

                    return {
                        requestDevice: async (descriptor: unknown) => {
                            receivedDeviceDescriptors.push(descriptor);

                            return gpuDevice;
                        },
                    };
                },
            });

            const device = await RenderDevice.create({ adapterOptions, deviceDescriptor });

            assert.equal(device instanceof RenderDevice, true);
            assert.equal(receivedAdapterOptions[0], adapterOptions);
            assert.equal(receivedDeviceDescriptors[0], deviceDescriptor);
        });

        it('reads the preferred canvas format from WebGPU', async () => {
            const { gpuDevice } = createFakeDevice();

            stubNavigatorGPU({
                getPreferredCanvasFormat: () => 'bgra8unorm',
                requestAdapter: async () => ({ requestDevice: async () => gpuDevice }),
            });

            const device = await RenderDevice.create();

            assert.equal(device.preferredCanvasFormat, 'bgra8unorm');
        });

        it('propagates a rejection of the device request', async () => {
            const failure = new Error('unsupported feature');

            stubNavigatorGPU({
                requestAdapter: async () => ({
                    requestDevice: async () => {
                        throw failure;
                    },
                }),
            });

            await assert.rejects(() => RenderDevice.create(), failure);
        });
    });

    describe('preferredCanvasFormat', () => {
        it('exposes the format given at the creation', () => {
            const { device } = createFakeDevice();

            assert.equal(device.preferredCanvasFormat, PREFERRED_CANVAS_FORMAT);
        });

        it('throws on assignment', () => {
            const { device } = createFakeDevice();

            assert.throws(() => Object.assign(device, { preferredCanvasFormat: 'bgra8unorm' }), TypeError);
        });
    });

    describe('preferredCanvasViewFormat', () => {
        it('returns the -srgb variant of an rgba8unorm preferred format', () => {
            const { device } = createFakeDevice();

            assert.equal(device.preferredCanvasViewFormat, 'rgba8unorm-srgb');
        });

        it('returns the -srgb variant of a bgra8unorm preferred format', () => {
            const { gpuDevice } = createFakeDevice();
            const device = new RenderDevice(gpuDevice, 'bgra8unorm');

            assert.equal(device.preferredCanvasViewFormat, 'bgra8unorm-srgb');
        });

        it('throws on assignment', () => {
            const { device } = createFakeDevice();

            assert.throws(() => Object.assign(device, { preferredCanvasViewFormat: 'bgra8unorm-srgb' }), TypeError);
        });
    });

    describe('state', () => {
        it('is active after the creation', () => {
            const { device } = createFakeDevice();

            assert.equal(device.state, RenderDeviceState.ACTIVE);
        });

        it('is lost after an unexpected loss of the device', async () => {
            const { device, loseDevice } = createFakeDevice();

            loseDevice('unknown');
            await settle();

            assert.equal(device.state, RenderDeviceState.LOST);
        });

        it('is lost while the loss is reported', async () => {
            const { device, loseDevice } = createFakeDevice();
            const states: string[] = [];

            device.addEventListener('devicelost', () => {
                states.push(device.state);
            });

            loseDevice('unknown');
            await settle();

            assert.deepEqual(states, [RenderDeviceState.LOST]);
        });

        it('is destroyed at once after destroy()', () => {
            const { device } = createFakeDevice();

            device.destroy();

            assert.equal(device.state, RenderDeviceState.DESTROYED);
        });

        it('is destroyed after destroy() of a lost device', async () => {
            const { device, loseDevice } = createFakeDevice();

            loseDevice('unknown');
            await settle();
            device.destroy();

            assert.equal(device.state, RenderDeviceState.DESTROYED);
        });

        it('remains destroyed when a loss arrives after destroy()', async () => {
            const { device, loseDevice } = createFakeDevice();
            const reasons: string[] = [];

            device.addEventListener('devicelost', (event) => {
                reasons.push(event.detail.reason);
            });

            device.destroy();
            loseDevice('unknown');
            await settle();

            assert.equal(device.state, RenderDeviceState.DESTROYED);
            assert.deepEqual(reasons, []);
        });

        it('throws on assignment', () => {
            const { device } = createFakeDevice();

            assert.throws(() => Object.assign(device, { state: RenderDeviceState.LOST }), TypeError);
        });
    });

    describe('limits', () => {
        it('exposes the limits of the WebGPU device', () => {
            const { gpuDevice, device } = createFakeDevice();

            assert.equal(device.limits, gpuDevice.limits);
        });
    });

    describe('addEventListener()', () => {
        it('reports an unexpected loss of the device', async () => {
            const { device, loseDevice } = createFakeDevice();
            const reasons: string[] = [];

            device.addEventListener('devicelost', (event) => {
                reasons.push(event.detail.reason);
            });

            loseDevice('unknown');
            await settle();

            assert.deepEqual(reasons, ['unknown']);
        });

        it('does not report a destruction as a loss', async () => {
            const { device, loseDevice } = createFakeDevice();
            const reasons: string[] = [];

            device.addEventListener('devicelost', (event) => {
                reasons.push(event.detail.reason);
            });

            loseDevice('destroyed');
            await settle();

            assert.deepEqual(reasons, []);
        });

        it('reports an uncaptured error with the error of WebGPU', () => {
            const { device, emitUncapturedError } = createFakeDevice();
            const error = { message: 'validation failed' };
            const details: unknown[] = [];

            device.addEventListener('uncapturederror', (event) => {
                details.push(event.detail);
            });

            emitUncapturedError(error);

            assert.equal(details.length, 1);
            assert.equal(details[0], error);
        });
    });

    describe('removeEventListener()', () => {
        it('stops the delivery of events to the listener', () => {
            const { device, emitUncapturedError } = createFakeDevice();
            const details: unknown[] = [];

            function listener(event: CustomEvent<GPUError>) {
                details.push(event.detail);
            }

            device.addEventListener('uncapturederror', listener);
            device.removeEventListener('uncapturederror', listener);

            emitUncapturedError({ message: 'validation failed' });

            assert.equal(details.length, 0);
        });
    });

    describe('createCanvasContext()', () => {
        it('configures the context with the device and the preferred format and returns it', () => {
            const { gpuDevice, device } = createFakeDevice();
            const configurations: unknown[] = [];
            const context = {
                configure: (configuration: unknown) => {
                    configurations.push(configuration);
                },
            };

            const result = device.createCanvasContext(createFakeCanvas(context));

            assert.equal(result, context);
            assert.deepEqual(configurations, [
                { format: PREFERRED_CANVAS_FORMAT, viewFormats: ['rgba8unorm-srgb'], device: gpuDevice },
            ]);
        });

        it('keeps the preferred format for a configuration without a format', () => {
            const { gpuDevice, device } = createFakeDevice();
            const configurations: unknown[] = [];
            const context = {
                configure: (configuration: unknown) => {
                    configurations.push(configuration);
                },
            };

            device.createCanvasContext(createFakeCanvas(context), { alphaMode: 'premultiplied' });

            assert.deepEqual(configurations, [
                {
                    format: PREFERRED_CANVAS_FORMAT,
                    viewFormats: ['rgba8unorm-srgb'],
                    alphaMode: 'premultiplied',
                    device: gpuDevice,
                },
            ]);
        });

        it('configures the context with the given configuration in place of the preferred format', () => {
            const { gpuDevice, device } = createFakeDevice();
            const configurations: unknown[] = [];
            const context = {
                configure: (configuration: unknown) => {
                    configurations.push(configuration);
                },
            };

            device.createCanvasContext(createFakeCanvas(context), { format: 'bgra8unorm', alphaMode: 'premultiplied' });

            assert.deepEqual(configurations, [
                {
                    format: 'bgra8unorm',
                    viewFormats: ['bgra8unorm-srgb'],
                    alphaMode: 'premultiplied',
                    device: gpuDevice,
                },
            ]);
        });

        it('permits the given format itself as the view format of a format without an -srgb variant', () => {
            const { gpuDevice, device } = createFakeDevice();
            const configurations: unknown[] = [];
            const context = {
                configure: (configuration: unknown) => {
                    configurations.push(configuration);
                },
            };

            device.createCanvasContext(createFakeCanvas(context), { format: 'rgba16float' });

            assert.deepEqual(configurations, [
                { format: 'rgba16float', viewFormats: ['rgba16float'], device: gpuDevice },
            ]);
        });

        it('configures the context with the given view formats in place of the default ones', () => {
            const { gpuDevice, device } = createFakeDevice();
            const configurations: unknown[] = [];
            const context = {
                configure: (configuration: unknown) => {
                    configurations.push(configuration);
                },
            };

            device.createCanvasContext(createFakeCanvas(context), { viewFormats: [] });

            assert.deepEqual(configurations, [
                { format: PREFERRED_CANVAS_FORMAT, viewFormats: [], device: gpuDevice },
            ]);
        });

        it('throws when the canvas provides no WebGPU context', () => {
            const { device } = createFakeDevice();

            assert.throws(() => device.createCanvasContext(createFakeCanvas(null)), {
                name: 'Error',
                message: /^RenderDevice\.createCanvasContext: /,
            });
        });
    });

    describe('createVertexBuffer()', () => {
        it('creates a writable vertex buffer of the given size', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createVertexBuffer(64);
            const call = findCall(calls, 'createBuffer');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: 64, usage: 40 });
        });
    });

    describe('createVertexBufferWithData()', () => {
        it('creates a writable vertex buffer that is mapped for the given data', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createVertexBufferWithData(new Uint32Array(2));
            const call = findCall(calls, 'createBuffer');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: 8, usage: 40, mappedAtCreation: true });
        });
    });

    describe('createIndexBuffer()', () => {
        it('creates a writable index buffer of the given size', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createIndexBuffer(32);
            const call = findCall(calls, 'createBuffer');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: 32, usage: 24 });
        });
    });

    describe('createIndexBufferWithData()', () => {
        it('creates a writable index buffer that is mapped for the given data', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createIndexBufferWithData(new Uint32Array(2));
            const call = findCall(calls, 'createBuffer');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: 8, usage: 24, mappedAtCreation: true });
        });
    });

    describe('createUniformBuffer()', () => {
        it('creates a writable uniform buffer of the given size', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createUniformBuffer(16);
            const call = findCall(calls, 'createBuffer');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: 16, usage: 72 });
        });
    });

    describe('createUniformBufferWithData()', () => {
        it('creates a writable uniform buffer that is mapped for the given data', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createUniformBufferWithData(new Uint32Array(2));
            const call = findCall(calls, 'createBuffer');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: 8, usage: 72, mappedAtCreation: true });
        });
    });

    describe('createStorageBuffer()', () => {
        it('creates a writable storage buffer of the given size', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createStorageBuffer(64);
            const call = findCall(calls, 'createBuffer');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: 64, usage: 136 });
        });
    });

    describe('createStorageBufferWithData()', () => {
        it('creates a writable storage buffer that is mapped for the given data', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createStorageBufferWithData(new Float32Array(16));
            const call = findCall(calls, 'createBuffer');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: 64, usage: 136, mappedAtCreation: true });
        });
    });

    describe('createMipmappedTexture()', () => {
        it('creates a writable render attachment of the given size and format that a shader can read', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createMipmappedTexture(4, 4, 'rgba8unorm-srgb');
            const call = findCall(calls, 'createTexture');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: [4, 4], format: 'rgba8unorm-srgb', mipLevelCount: 3, usage: 22 });
        });

        for (const { width, height, mipLevelCount } of MIP_LEVEL_COUNT_CASES) {
            it(`creates all mip levels of a texture of ${width} by ${height} texels`, () => {
                const { device, calls } = createFakeDevice();

                device.createMipmappedTexture(width, height, 'rgba8unorm');

                const descriptor = findCall(calls, 'createTexture').argument as GPUTextureDescriptor;

                assert.equal(descriptor.mipLevelCount, mipLevelCount);
            });
        }
    });

    describe('createColorTargetTexture()', () => {
        it('creates a render attachment of the given size and format that a shader can read', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createColorTargetTexture(800, 600, 'rgba16float');
            const call = findCall(calls, 'createTexture');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: [800, 600], format: 'rgba16float', usage: 20 });
        });
    });

    describe('createMultisampledTexture()', () => {
        it('creates a transient render attachment of the given size, format, and sample count', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createMultisampledTexture(800, 600, 'rgba16float', 4);
            const call = findCall(calls, 'createTexture');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: [800, 600], format: 'rgba16float', sampleCount: 4, usage: 48 });
        });

        it('creates a render attachment in a browser without transient attachments', (context) => {
            const { device, calls } = createFakeDevice();

            context.mock.property(globalThis, 'GPUTextureUsage', TEXTURE_USAGE_WITHOUT_TRANSIENT_ATTACHMENT);

            device.createMultisampledTexture(800, 600, 'rgba16float', 4);

            const call = findCall(calls, 'createTexture');

            assert.deepEqual(call.argument, { size: [800, 600], format: 'rgba16float', sampleCount: 4, usage: 16 });
        });
    });

    describe('createDepthTexture()', () => {
        it('creates a transient depth32float render attachment of the given size with one sample per texel', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createDepthTexture(800, 600);
            const call = findCall(calls, 'createTexture');

            assert.equal(result.raw, call.result);
            assert.deepEqual(call.argument, { size: [800, 600], format: 'depth32float', sampleCount: 1, usage: 48 });
        });

        it('creates a texture of the given sample count', () => {
            const { device, calls } = createFakeDevice();

            device.createDepthTexture(800, 600, 4);

            const call = findCall(calls, 'createTexture');

            assert.deepEqual(call.argument, { size: [800, 600], format: 'depth32float', sampleCount: 4, usage: 48 });
        });

        it('creates a render attachment in a browser without transient attachments', (context) => {
            const { device, calls } = createFakeDevice();

            context.mock.property(globalThis, 'GPUTextureUsage', TEXTURE_USAGE_WITHOUT_TRANSIENT_ATTACHMENT);

            device.createDepthTexture(800, 600);

            const call = findCall(calls, 'createTexture');

            assert.deepEqual(call.argument, { size: [800, 600], format: 'depth32float', sampleCount: 1, usage: 16 });
        });
    });

    describe('createSampler()', () => {
        it('forwards the descriptor and returns the result', () => {
            const { device, calls } = createFakeDevice();
            const descriptor: GPUSamplerDescriptor = { magFilter: 'linear' };

            const result = device.createSampler(descriptor);
            const call = findCall(calls, 'createSampler');

            assert.equal(call.argument, descriptor);
            assert.equal(result, call.result);
        });
    });

    describe('createShaderModule()', () => {
        it('creates the module from the given code and returns it at once', () => {
            const { device, calls } = createFakeDevice();

            const result = device.createShaderModule('code');
            const call = findCall(calls, 'createShaderModule');

            assert.equal(result, call.result);
            assert.deepEqual(call.argument, { code: 'code' });
        });

        it('reports a failed compilation', async () => {
            const message = { type: 'error', message: 'unknown type', lineNum: 3, linePos: 7 };
            const { device } = createFakeDevice([message]);
            const details: GPUCompilationInfo[] = [];

            device.addEventListener('compilationerror', (event) => {
                details.push(event.detail);
            });

            device.createShaderModule('code');
            await settle();

            assert.equal(details.length, 1);
            assert.deepEqual(details[0].messages, [message]);
        });

        it('does not report a compilation without messages', async () => {
            const { device } = createFakeDevice();
            const details: unknown[] = [];

            device.addEventListener('compilationerror', (event) => {
                details.push(event.detail);
            });

            device.createShaderModule('code');
            await settle();

            assert.equal(details.length, 0);
        });

        it('does not report a compilation with informational messages only', async () => {
            const { device } = createFakeDevice([{ type: 'info', message: 'note' }]);
            const details: unknown[] = [];

            device.addEventListener('compilationerror', (event) => {
                details.push(event.detail);
            });

            device.createShaderModule('code');
            await settle();

            assert.equal(details.length, 0);
        });

        it('does not report a compilation with warnings only', async () => {
            const { device } = createFakeDevice([{ type: 'warning', message: 'unused variable' }]);
            const details: unknown[] = [];

            device.addEventListener('compilationerror', (event) => {
                details.push(event.detail);
            });

            device.createShaderModule('code');
            await settle();

            assert.equal(details.length, 0);
        });

        it('omits warnings and informational messages from a report', async () => {
            const error = { type: 'error', message: 'unknown type' };
            const { device } = createFakeDevice([
                { type: 'info', message: 'note' },
                { type: 'warning', message: 'unused variable' },
                error,
            ]);
            const details: GPUCompilationInfo[] = [];

            device.addEventListener('compilationerror', (event) => {
                details.push(event.detail);
            });

            device.createShaderModule('code');
            await settle();

            assert.equal(details.length, 1);
            assert.deepEqual(details[0].messages, [error]);
        });
    });

    describe('createBindGroupLayout()', () => {
        it('forwards the descriptor and returns the result', () => {
            const { device, calls } = createFakeDevice();
            const descriptor = { entries: [] };

            const result = device.createBindGroupLayout(descriptor);
            const call = findCall(calls, 'createBindGroupLayout');

            assert.equal(call.argument, descriptor);
            assert.equal(result, call.result);
        });
    });

    describe('createBindGroup()', () => {
        it('forwards the descriptor and returns the result', () => {
            const { device, calls } = createFakeDevice();
            const descriptor = { entries: [] } as unknown as GPUBindGroupDescriptor;

            const result = device.createBindGroup(descriptor);
            const call = findCall(calls, 'createBindGroup');

            assert.equal(call.argument, descriptor);
            assert.equal(result, call.result);
        });
    });

    describe('createPipelineLayout()', () => {
        it('forwards the descriptor and returns the result', () => {
            const { device, calls } = createFakeDevice();
            const descriptor = { bindGroupLayouts: [] };

            const result = device.createPipelineLayout(descriptor);
            const call = findCall(calls, 'createPipelineLayout');

            assert.equal(call.argument, descriptor);
            assert.equal(result, call.result);
        });
    });

    describe('createRenderPipeline()', () => {
        it('forwards the descriptor and returns the result', () => {
            const { device, calls } = createFakeDevice();
            const descriptor = { layout: 'auto' } as unknown as GPURenderPipelineDescriptor;

            const result = device.createRenderPipeline(descriptor);
            const call = findCall(calls, 'createRenderPipeline');

            assert.equal(call.argument, descriptor);
            assert.equal(result, call.result);
        });
    });

    describe('createCommandEncoder()', () => {
        it('forwards the descriptor and returns the result', () => {
            const { device, calls } = createFakeDevice();
            const descriptor = { label: 'encoder' };

            const result = device.createCommandEncoder(descriptor);
            const call = findCall(calls, 'createCommandEncoder');

            assert.equal(call.argument, descriptor);
            assert.equal(result, call.result);
        });

        it('accepts no descriptor', () => {
            const { device, calls } = createFakeDevice();

            device.createCommandEncoder();

            assert.deepEqual(findCall(calls, 'createCommandEncoder').argument, {});
        });
    });

    describe('submitCommandBuffers()', () => {
        it('submits the command buffers in the given order', () => {
            const { device, calls } = createFakeDevice();
            const bufferA = { label: 'a' } as unknown as GPUCommandBuffer;
            const bufferB = { label: 'b' } as unknown as GPUCommandBuffer;

            device.submitCommandBuffers(bufferA, bufferB);

            assert.deepEqual(findCall(calls, 'submit').argument, [bufferA, bufferB]);
        });
    });

    describe('destroy()', () => {
        it('destroys the WebGPU device', () => {
            const { device, calls } = createFakeDevice();

            device.destroy();

            assert.equal(calls.filter((call) => call.method === 'destroy').length, 1);
        });
    });
});
