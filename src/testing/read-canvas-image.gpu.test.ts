import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { RenderDevice } from '../gpu/index.ts';

import { createFakeCanvas } from './create-fake-canvas.ts';
import { createTestRenderDevice } from './create-test-render-device.ts';
import { readCanvasImage } from './read-canvas-image.ts';

function createWritableCanvasContext(renderDevice: RenderDevice, width: number, height: number) {
    return renderDevice.createCanvasContext(createFakeCanvas(width, height), {
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_DST,
    });
}

function writeCanvasPixels(canvasContext: GPUCanvasContext, pixels: Uint8Array) {
    const canvasConfiguration = canvasContext.getConfiguration();
    const canvasTexture = canvasContext.getCurrentTexture();

    assert.ok(canvasConfiguration);

    canvasConfiguration.device.queue.writeTexture(
        { texture: canvasTexture },
        pixels,
        { bytesPerRow: 4 * canvasTexture.width },
        [canvasTexture.width, canvasTexture.height],
    );
}

describe('readCanvasImage()', async () => {
    const renderDevice = await createTestRenderDevice();

    it('reads the size and the pixels of the canvas row by row from the top', async () => {
        const canvasContext = createWritableCanvasContext(renderDevice, 2, 3);
        const pixels = Uint8Array.from([
            0, 1, 2, 3, 4, 5, 6, 7,
            10, 11, 12, 13, 14, 15, 16, 17,
            20, 21, 22, 23, 24, 25, 26, 27,
        ]);

        writeCanvasPixels(canvasContext, pixels);

        const image = await readCanvasImage(canvasContext);

        assert.equal(image.width, 2);
        assert.equal(image.height, 3);
        assert.deepEqual([...image.pixels], [...pixels]);
    });

    it('reads a canvas whose rows exceed one aligned row of the buffer', async () => {
        const canvasContext = createWritableCanvasContext(renderDevice, 65, 2);
        const pixels = Uint8Array.from({ length: 4 * 65 * 2 }, (_value, i) => i % 251);

        writeCanvasPixels(canvasContext, pixels);

        const image = await readCanvasImage(canvasContext);

        assert.deepEqual([...image.pixels], [...pixels]);
    });

    it('waits for the work submitted before the call', async () => {
        const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(2, 1));
        const commandEncoder = renderDevice.createCommandEncoder();

        commandEncoder.beginRenderPass({
            colorAttachments: [{
                view: canvasContext.getCurrentTexture().createView(),
                clearValue: [1, 0, 0, 1],
                loadOp: 'clear',
                storeOp: 'store',
            }],
        }).end();

        renderDevice.submitCommandBuffers(commandEncoder.finish());

        const image = await readCanvasImage(canvasContext);

        assert.deepEqual([...image.pixels], [255, 0, 0, 255, 255, 0, 0, 255]);
    });

    it('throws for a context that is not configured', async () => {
        const canvasContext = createFakeCanvas(2, 1).getContext('webgpu');

        assert.ok(canvasContext);

        await assert.rejects(readCanvasImage(canvasContext), /expected a configured canvas context/);
    });

    it('throws for a format other than rgba8unorm', async () => {
        const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(2, 1), { format: 'bgra8unorm' });

        await assert.rejects(readCanvasImage(canvasContext), /expected the format rgba8unorm, received bgra8unorm/);
    });
});
