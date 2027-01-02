import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createTestRenderDevice } from './create-test-render-device.ts';
import { readGPUDevice } from './read-gpu-device.ts';

describe('readGPUDevice()', async () => {
    const renderDevice = await createTestRenderDevice();

    it('returns the same WebGPU device on every call', () => {
        assert.equal(readGPUDevice(renderDevice), readGPUDevice(renderDevice));
    });

    it('returns the device that owns the objects of the render device', async () => {
        const gpuDevice = readGPUDevice(renderDevice);
        const commandEncoder = renderDevice.createCommandEncoder();

        gpuDevice.pushErrorScope('validation');
        gpuDevice.queue.submit([commandEncoder.finish()]);

        assert.equal(await gpuDevice.popErrorScope(), null);
    });
});
