import { after } from 'node:test';
import { create, globals } from 'webgpu';

import { RenderDevice, RenderDeviceEventType } from '../gpu/index.ts';

const PREFERRED_CANVAS_FORMAT = 'rgba8unorm';

// The GPU objects of the package that back a live render device. Dawn crashes the process when the garbage collector
// releases such an object before its device is destroyed.
const retainedGPUs = new Set<GPU>();

/**
 * Creates a render device on the WebGPU implementation for Node for the tests of the current suite.
 *
 * @throws Error if no GPU adapter is available.
 *
 * @remarks The preferred canvas format is `rgba8unorm` on every platform.
 * @remarks The device is destroyed and the GPU object of the package is released when the tests of the suite or the
 * test that calls this function end.
 * @remarks An uncaptured GPU error or a failed compilation of a shader fails the running test.
 */
async function createTestRenderDevice() {
    Object.assign(globalThis, globals);

    const gpu = create([]);
    const gpuAdapter = await gpu.requestAdapter();

    if (gpuAdapter === null) {
        throw new Error('createTestRenderDevice: expected a GPU adapter, received null.');
    }

    const gpuDevice = await gpuAdapter.requestDevice();

    retainedGPUs.add(gpu);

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
        retainedGPUs.delete(gpu);
    });

    return renderDevice;
}

export { createTestRenderDevice };
