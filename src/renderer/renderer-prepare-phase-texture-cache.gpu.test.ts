import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';

import { Texture, TextureColorSpace } from '../textures/index.ts';

import { RendererPreparePhaseTextureCache } from './renderer-prepare-phase-texture-cache.ts';
import { RendererPreparePhaseTextureMipLevelGenerator } from './renderer-prepare-phase-texture-mip-level-generator.ts';

import {
    assertArrayClose,
    createTestRenderDevice,
    readGPUDevice,
    readTextureMipLevel,
} from '../testing/index.ts';

const TOLERANCE = 1;

function createGrayTexels(values: number[]) {
    return new Uint8Array(values.flatMap((value) => [value, value, value, 255]));
}

describe('RendererPreparePhaseTextureCache', async () => {
    const renderDevice = await createTestRenderDevice();

    function createSubject(context: TestContext) {
        const createMock = context.mock.method(renderDevice, 'createMipmappedTexture');
        const mipLevelGenerator = new RendererPreparePhaseTextureMipLevelGenerator(renderDevice);
        const textureCache = new RendererPreparePhaseTextureCache(renderDevice, mipLevelGenerator);

        function findGPUTexture(index: number) {
            const texture = createMock.mock.calls[index].result;

            assert.ok(texture);

            return texture.raw;
        }

        return { textureCache, findGPUTexture };
    }

    describe('updateOrCreateTextureView()', () => {
        it('fills the mip levels from the first pixels of a texture', async (context) => {
            const { textureCache, findGPUTexture } = createSubject(context);
            const texture = new Texture().setFromBytes(createGrayTexels([0, 255, 255, 0]), 2, 2);

            textureCache.updateOrCreateTextureView(texture);

            const mipLevelBytes = await readTextureMipLevel(renderDevice, findGPUTexture(0), 1);

            assertArrayClose(mipLevelBytes, createGrayTexels([188]), TOLERANCE);
        });

        it('changes the mip levels for new pixels of the same size', async (context) => {
            const { textureCache, findGPUTexture } = createSubject(context);
            const texture = new Texture(TextureColorSpace.LINEAR);

            texture.setFromBytes(createGrayTexels([0, 255, 255, 0]), 2, 2);
            textureCache.updateOrCreateTextureView(texture);
            texture.setFromBytes(createGrayTexels([40, 60, 80, 100]), 2, 2);
            textureCache.updateOrCreateTextureView(texture);

            const mipLevelBytes = await readTextureMipLevel(renderDevice, findGPUTexture(0), 1);

            assertArrayClose(mipLevelBytes, createGrayTexels([70]), TOLERANCE);
        });

        it('fills the mip levels after another texture exceeds the limit of the device', async (context) => {
            const { textureCache, findGPUTexture } = createSubject(context);
            const gpuDevice = readGPUDevice(renderDevice);

            const oversizedWidth = renderDevice.limits.maxTextureDimension2D + 1;
            const oversizedBytes = new Uint8Array(4 * oversizedWidth);
            const oversizedTexture = new Texture().setFromBytes(oversizedBytes, oversizedWidth, 1);

            const texture = new Texture(TextureColorSpace.LINEAR);

            texture.setFromBytes(createGrayTexels([40, 60, 80, 100]), 2, 2);

            gpuDevice.pushErrorScope('validation');
            textureCache.updateOrCreateTextureView(oversizedTexture);
            textureCache.updateOrCreateTextureView(texture);

            const error = await gpuDevice.popErrorScope();
            const mipLevelBytes = await readTextureMipLevel(renderDevice, findGPUTexture(1), 1);

            assert.ok(error);
            assertArrayClose(mipLevelBytes, createGrayTexels([70]), TOLERANCE);
        });
    });
});
