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
});
