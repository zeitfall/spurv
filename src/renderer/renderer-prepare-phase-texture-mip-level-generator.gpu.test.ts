import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RendererPreparePhaseTextureMipLevelGenerator } from './renderer-prepare-phase-texture-mip-level-generator.ts';

import {
    assertArrayClose,
    createTestRenderDevice,
    readTextureMipLevel,
} from '../testing/index.ts';

const TOLERANCE = 1;

function createGrayTexels(values: number[]) {
    return new Uint8Array(values.flatMap((value) => [value, value, value, 255]));
}

describe('RendererPreparePhaseTextureMipLevelGenerator', async () => {
    const renderDevice = await createTestRenderDevice();

    function createTextureWithTexels(width: number, height: number, format: GPUTextureFormat, texels: Uint8Array) {
        const texture = renderDevice.createMipmappedTexture(width, height, format);

        texture.writeBytes(texels);

        return texture;
    }

    describe('generate()', () => {
        it('averages the linear values of a texture in the format rgba8unorm-srgb', async () => {
            const mipLevelGenerator = new RendererPreparePhaseTextureMipLevelGenerator(renderDevice);
            const texture = createTextureWithTexels(2, 2, 'rgba8unorm-srgb', createGrayTexels([0, 255, 255, 0]));

            mipLevelGenerator.generate(texture);

            const mipLevelBytes = await readTextureMipLevel(renderDevice, texture.raw, 1);

            assertArrayClose(mipLevelBytes, createGrayTexels([188]), TOLERANCE);
        });

        it('averages the stored values of a texture in the format rgba8unorm', async () => {
            const mipLevelGenerator = new RendererPreparePhaseTextureMipLevelGenerator(renderDevice);
            const texture = createTextureWithTexels(2, 2, 'rgba8unorm', createGrayTexels([0, 255, 255, 0]));

            mipLevelGenerator.generate(texture);

            const mipLevelBytes = await readTextureMipLevel(renderDevice, texture.raw, 1);

            assertArrayClose(mipLevelBytes, createGrayTexels([128]), TOLERANCE);
        });

        it('averages each channel on its own', async () => {
            const mipLevelGenerator = new RendererPreparePhaseTextureMipLevelGenerator(renderDevice);
            const texels = new Uint8Array([0, 40, 80, 120, 20, 80, 140, 200]);
            const texture = createTextureWithTexels(2, 1, 'rgba8unorm', texels);

            mipLevelGenerator.generate(texture);

            const mipLevelBytes = await readTextureMipLevel(renderDevice, texture.raw, 1);

            assertArrayClose(mipLevelBytes, [10, 60, 110, 160], TOLERANCE);
        });

        it('draws each mip level from the previous one and keeps the orientation of the image', async () => {
            const mipLevelGenerator = new RendererPreparePhaseTextureMipLevelGenerator(renderDevice);
            const texture = createTextureWithTexels(4, 4, 'rgba8unorm', createGrayTexels([
                10, 10, 60, 60,
                10, 10, 60, 60,
                110, 110, 200, 200,
                110, 110, 200, 200,
            ]));

            mipLevelGenerator.generate(texture);

            const mipLevel1Bytes = await readTextureMipLevel(renderDevice, texture.raw, 1);
            const mipLevel2Bytes = await readTextureMipLevel(renderDevice, texture.raw, 2);

            assertArrayClose(mipLevel1Bytes, createGrayTexels([10, 60, 110, 200]), TOLERANCE);
            assertArrayClose(mipLevel2Bytes, createGrayTexels([95]), TOLERANCE);
        });

        it('fills the mip levels of a texture with a height of one texel', async () => {
            const mipLevelGenerator = new RendererPreparePhaseTextureMipLevelGenerator(renderDevice);
            const texture = createTextureWithTexels(4, 1, 'rgba8unorm', createGrayTexels([0, 100, 200, 40]));

            mipLevelGenerator.generate(texture);

            const mipLevel1Bytes = await readTextureMipLevel(renderDevice, texture.raw, 1);
            const mipLevel2Bytes = await readTextureMipLevel(renderDevice, texture.raw, 2);

            assertArrayClose(mipLevel1Bytes, createGrayTexels([50, 120]), TOLERANCE);
            assertArrayClose(mipLevel2Bytes, createGrayTexels([85]), TOLERANCE);
        });

        it('leaves mip level 0 unchanged', async () => {
            const mipLevelGenerator = new RendererPreparePhaseTextureMipLevelGenerator(renderDevice);
            const textureA = createTextureWithTexels(2, 1, 'rgba8unorm-srgb', createGrayTexels([30, 220]));
            const textureB = createTextureWithTexels(1, 1, 'rgba8unorm-srgb', createGrayTexels([70]));

            mipLevelGenerator.generate(textureA);
            mipLevelGenerator.generate(textureB);

            const textureABytes = await readTextureMipLevel(renderDevice, textureA.raw, 0);
            const textureBBytes = await readTextureMipLevel(renderDevice, textureB.raw, 0);

            assert.deepEqual([...textureABytes], [...createGrayTexels([30, 220])]);
            assert.deepEqual([...textureBBytes], [...createGrayTexels([70])]);
        });

        it('creates one render pipeline for each format', (context) => {
            const mipLevelGenerator = new RendererPreparePhaseTextureMipLevelGenerator(renderDevice);
            const createMock = context.mock.method(renderDevice, 'createRenderPipeline');

            mipLevelGenerator.generate(renderDevice.createMipmappedTexture(2, 2, 'rgba8unorm'));
            mipLevelGenerator.generate(renderDevice.createMipmappedTexture(4, 4, 'rgba8unorm'));
            mipLevelGenerator.generate(renderDevice.createMipmappedTexture(2, 2, 'rgba8unorm-srgb'));

            assert.equal(createMock.mock.callCount(), 2);
        });
    });
});
