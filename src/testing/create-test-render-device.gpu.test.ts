import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';

import { RenderDeviceState } from '../gpu/index.ts';

import { createFakeCanvas } from './create-fake-canvas.ts';
import { createTestRenderDevice } from './create-test-render-device.ts';
import { readCanvasImage } from './read-canvas-image.ts';

function collectGarbage() {
    setFlagsFromString('--expose-gc');

    const gc = runInNewContext('gc') as () => void;

    gc();
}

describe('createTestRenderDevice()', async () => {
    const renderDevice = await createTestRenderDevice();

    it('creates an active render device', () => {
        assert.equal(renderDevice.state, RenderDeviceState.ACTIVE);
    });

    it('creates a render device whose preferred canvas format is rgba8unorm', () => {
        assert.equal(renderDevice.preferredCanvasFormat, 'rgba8unorm');
        assert.equal(renderDevice.preferredCanvasViewFormat, 'rgba8unorm-srgb');
    });

    it('keeps the render device usable after a garbage collection', async () => {
        const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(1, 1));

        collectGarbage();

        const image = await readCanvasImage(canvasContext);

        assert.equal(image.pixels.length, 4);
    });

    it('creates a render device that permits copies from a texture', () => {
        const texture = renderDevice.createColorTargetTexture(1, 1, 'rgba8unorm');

        assert.equal(texture.raw.usage & GPUTextureUsage.COPY_SRC, GPUTextureUsage.COPY_SRC);
    });

    it('creates a render device that leaves the usage of a transient texture unchanged', () => {
        const texture = renderDevice.createDepthTexture(1, 1);

        assert.equal(texture.raw.usage, GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TRANSIENT_ATTACHMENT);
    });

    it('creates a render device whose queue writes the bytes of a DataView after a garbage collection', async () => {
        const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(1, 1));
        const canvasConfiguration = canvasContext.getConfiguration();

        assert.ok(canvasConfiguration);

        const gpuDevice = canvasConfiguration.device;
        const gpuBuffer = gpuDevice.createBuffer({ size: 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const bytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);

        collectGarbage();

        gpuDevice.queue.writeBuffer(gpuBuffer, 0, new DataView(bytes.buffer, 2, 6), 1, 4);

        await gpuBuffer.mapAsync(GPUMapMode.READ);

        assert.deepEqual([...new Uint8Array(gpuBuffer.getMappedRange())], [4, 5, 6, 7]);

        gpuBuffer.destroy();
    });
});
