import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FakeCanvasContext } from './fake-canvas-context.ts';
import { createFakeCanvas } from './create-fake-canvas.ts';
import { createTestRenderDevice } from './create-test-render-device.ts';
import { readCanvasImage } from './read-canvas-image.ts';

describe('FakeCanvasContext', async () => {
    const renderDevice = await createTestRenderDevice();

    describe('canvas', () => {
        it('returns the given canvas', () => {
            const canvasElement = createFakeCanvas(4, 2);

            const canvasContext = new FakeCanvasContext(canvasElement);

            assert.equal(canvasContext.canvas, canvasElement);
        });
    });

    describe('configure()', () => {
        it('creates a texture with the size of the canvas and the configured format', () => {
            const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(4, 2));

            const canvasTexture = canvasContext.getCurrentTexture();

            assert.equal(canvasTexture.width, 4);
            assert.equal(canvasTexture.height, 2);
            assert.equal(canvasTexture.format, 'rgba8unorm');
        });

        it('creates a render attachment that permits copies from it by default', () => {
            const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(4, 2));

            const canvasTexture = canvasContext.getCurrentTexture();

            assert.equal(canvasTexture.usage, GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC);
        });

        it('adds copies from the texture to the configured usage', () => {
            const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(4, 2), {
                usage: GPUTextureUsage.TEXTURE_BINDING,
            });

            const canvasTexture = canvasContext.getCurrentTexture();

            assert.equal(canvasTexture.usage, GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC);
        });

        it('permits views in the configured view formats', async () => {
            const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(1, 1));
            const canvasTextureView = canvasContext.getCurrentTexture().createView({ format: 'rgba8unorm-srgb' });
            const commandEncoder = renderDevice.createCommandEncoder();

            commandEncoder.beginRenderPass({
                colorAttachments: [{
                    view: canvasTextureView,
                    clearValue: [0.5, 0, 1, 1],
                    loadOp: 'clear',
                    storeOp: 'store',
                }],
            }).end();

            renderDevice.submitCommandBuffers(commandEncoder.finish());

            const image = await readCanvasImage(canvasContext);

            assert.deepEqual([...image.pixels], [188, 0, 255, 255]);
        });

        it('replaces the texture of an earlier configuration', () => {
            const canvasElement = createFakeCanvas(4, 2);
            const canvasContext = renderDevice.createCanvasContext(canvasElement);
            const earlierCanvasTexture = canvasContext.getCurrentTexture();

            renderDevice.createCanvasContext(canvasElement);

            assert.notEqual(canvasContext.getCurrentTexture(), earlierCanvasTexture);
        });
    });

    describe('unconfigure()', () => {
        it('removes the configuration and the texture', () => {
            const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(4, 2));

            canvasContext.unconfigure();

            assert.equal(canvasContext.getConfiguration(), null);
            assert.throws(() => canvasContext.getCurrentTexture(), Error);
        });
    });

    describe('getConfiguration()', () => {
        it('returns the configuration that configure() received', () => {
            const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(4, 2));

            const canvasConfiguration = canvasContext.getConfiguration();

            assert.ok(canvasConfiguration);
            assert.equal(canvasConfiguration.format, 'rgba8unorm');
            assert.deepEqual([...canvasConfiguration.viewFormats], ['rgba8unorm-srgb']);
        });

        it('returns null before configure()', () => {
            const canvasContext = new FakeCanvasContext(createFakeCanvas(4, 2));

            assert.equal(canvasContext.getConfiguration(), null);
        });
    });

    describe('getCurrentTexture()', () => {
        it('returns the same texture on every call', () => {
            const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(4, 2));

            assert.equal(canvasContext.getCurrentTexture(), canvasContext.getCurrentTexture());
        });

        it('throws before configure()', () => {
            const canvasContext = new FakeCanvasContext(createFakeCanvas(4, 2));

            assert.throws(() => canvasContext.getCurrentTexture(), Error);
        });
    });
});
