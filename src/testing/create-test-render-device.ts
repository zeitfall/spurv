import { after } from 'node:test';
import { create, globals } from 'webgpu';

import { RenderDevice, RenderDeviceEventType } from '../gpu/index.ts';

const PREFERRED_CANVAS_FORMAT = 'rgba8unorm';

/**
 * Creates a render device on the WebGPU implementation for Node for the tests of the current suite.
 *
 * @throws Error if no GPU adapter is available.
 *
 * @remarks The preferred canvas format is `rgba8unorm` on every platform.
 * @remarks The device is destroyed and the GPU object of the package is released when the tests of the suite or the
 * test that calls this function end.
 * @remarks An uncaptured GPU error or a failed compilation of a shader fails the running test.
 * @remarks The device permits copies from every texture that is not transient, so a test can read its texels.
 * @remarks The queue of the device accepts a `DataView` as a browser does, although the package rejects it.
 */
async function createTestRenderDevice() {
    Object.assign(globalThis, globals);

    let gpu: GPU | null = create([]);

    const gpuAdapter = await gpu.requestAdapter();

    if (gpuAdapter === null) {
        throw new Error('createTestRenderDevice: expected a GPU adapter, received null.');
    }

    const gpuDevice = await gpuAdapter.requestDevice();

    permitTextureCopies(gpuDevice);
    acceptDataViews(gpuDevice.queue);

    const renderDevice = new RenderDevice(gpuDevice, PREFERRED_CANVAS_FORMAT);

    renderDevice.addEventListener(RenderDeviceEventType.UNCAPTURED_ERROR, (event) => {
        const errorMessage = event.detail.message;

        throw new Error(`createTestRenderDevice: expected no uncaptured GPU error, received "${errorMessage}".`);
    });

    renderDevice.addEventListener(RenderDeviceEventType.COMPILATION_ERROR, (event) => {
        const errorMessages = event.detail.messages.map((message) => message.message).join('; ');

        throw new Error(`createTestRenderDevice: expected no shader compilation error, received "${errorMessages}".`);
    });

    after(() => {
        renderDevice.destroy();
        gpu = null;
    });

    return renderDevice;
}

function permitTextureCopies(gpuDevice: GPUDevice) {
    const createTexture = gpuDevice.createTexture.bind(gpuDevice);

    gpuDevice.createTexture = (descriptor) => {
        if ((descriptor.usage & GPUTextureUsage.TRANSIENT_ATTACHMENT) !== 0) {
            return createTexture(descriptor);
        }

        return createTexture({ ...descriptor, usage: descriptor.usage | GPUTextureUsage.COPY_SRC });
    };
}

function acceptDataViews(queue: GPUQueue) {
    const writeBuffer = queue.writeBuffer.bind(queue);

    queue.writeBuffer = (buffer, bufferOffset, data, dataOffset, size) => {
        if (data instanceof DataView) {
            data = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        }

        writeBuffer(buffer, bufferOffset, data, dataOffset, size);
    };
}

export { createTestRenderDevice };
