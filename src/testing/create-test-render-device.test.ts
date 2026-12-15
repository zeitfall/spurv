import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RenderDeviceState } from '../gpu/index.ts';

import { createTestRenderDevice } from './create-test-render-device.ts';

describe('createTestRenderDevice()', async () => {
    const renderDevice = await createTestRenderDevice();

    it('creates an active render device', () => {
        assert.equal(renderDevice.state, RenderDeviceState.ACTIVE);
    });

    it('creates a render device whose preferred canvas format is rgba8unorm', () => {
        assert.equal(renderDevice.preferredCanvasFormat, 'rgba8unorm');
        assert.equal(renderDevice.preferredCanvasViewFormat, 'rgba8unorm-srgb');
    });
});
