import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RenderDevice, type RenderDeviceTexture } from '../gpu/index.ts';

import { Texture, TextureColorSpace } from '../textures/index.ts';

import { RendererPreparePhaseTextureCache } from './renderer-prepare-phase-texture-cache.ts';

import type { RendererPreparePhaseTextureMipLevelGenerator } from './renderer-prepare-phase-texture-mip-level-generator.ts';

import { createFakeGPUDevice } from '../testing/index.ts';

interface FakeMipLevelGeneration {
    texture: GPUTexture;
    bytesWriteCount: number;
}

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const mipLevelGenerations: FakeMipLevelGeneration[] = [];

    const mipLevelGenerator = {
        generate(texture: RenderDeviceTexture) {
            mipLevelGenerations.push({ texture: texture.raw, bytesWriteCount: fakeDevice.bytesWrites.length });
        },
    } as unknown as RendererPreparePhaseTextureMipLevelGenerator;

    const textureCache = new RendererPreparePhaseTextureCache(renderDevice, mipLevelGenerator);

    return {
        textureCache,
        mipLevelGenerator,
        mipLevelGenerations,
        ...fakeDevice,
    };
}

function createFakeImageBitmap(width: number, height: number) {
    const imageBitmap = {
        width,
        height,
        close() {
            imageBitmap.width = 0;
            imageBitmap.height = 0;
        },
    };

    return imageBitmap as ImageBitmap;
}

describe('RendererPreparePhaseTextureCache', () => {
    describe('updateOrCreateTextureView()', () => {
        it('returns null and creates no GPU texture for a texture without pixels', () => {
            const { textureCache, textures } = createSubject();

            const textureView = textureCache.updateOrCreateTextureView(new Texture());

            assert.equal(textureView, null);
            assert.equal(textures.length, 0);
        });

        it('creates a GPU texture once the texture receives its first pixels', () => {
            const { textureCache, textures } = createSubject();
            const texture = new Texture();

            textureCache.updateOrCreateTextureView(texture);
            texture.setFromBytes(new Uint8Array(8), 2, 1);

            const textureView = textureCache.updateOrCreateTextureView(texture);

            assert.equal(textures.length, 1);
            assert.equal(textureView, textures[0].view);
        });

        it('creates a GPU texture with the size of the texture and all mip levels', () => {
            const { textureCache, textures } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(128), 8, 4);

            const textureView = textureCache.updateOrCreateTextureView(texture);

            assert.equal(textures.length, 1);
            assert.equal(textureView, textures[0].view);
            assert.equal(textures[0].width, 8);
            assert.equal(textures[0].height, 4);
            assert.equal(textures[0].mipLevelCount, 4);
        });

        it('selects the format of the GPU texture by the color space', () => {
            const { textureCache, textures } = createSubject();
            const textureA = new Texture(TextureColorSpace.SRGB).setFromBytes(new Uint8Array(4), 1, 1);
            const textureB = new Texture(TextureColorSpace.LINEAR).setFromBytes(new Uint8Array(4), 1, 1);

            textureCache.updateOrCreateTextureView(textureA);
            textureCache.updateOrCreateTextureView(textureB);

            assert.equal(textures[0].format, 'rgba8unorm-srgb');
            assert.equal(textures[1].format, 'rgba8unorm');
        });

        it('writes the bytes of the texture', () => {
            const { textureCache, textures, bytesWrites, imageBitmapWrites } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), 2, 1);

            textureCache.updateOrCreateTextureView(texture);

            assert.equal(bytesWrites.length, 1);
            assert.equal(bytesWrites[0].texture, textures[0]);
            assert.deepEqual([...(bytesWrites[0].data as Uint8ClampedArray)], [1, 2, 3, 4, 5, 6, 7, 8]);
            assert.equal(imageBitmapWrites.length, 0);
        });

        it('writes the image bitmap of the texture', () => {
            const { textureCache, textures, bytesWrites, imageBitmapWrites } = createSubject();
            const imageBitmap = createFakeImageBitmap(4, 2);
            const texture = new Texture().setFromImageBitmap(imageBitmap);

            textureCache.updateOrCreateTextureView(texture);

            assert.equal(imageBitmapWrites.length, 1);
            assert.equal(imageBitmapWrites[0].texture, textures[0]);
            assert.equal(imageBitmapWrites[0].imageBitmap, imageBitmap);
            assert.equal(bytesWrites.length, 0);
        });

        it('returns the same view and writes nothing for an unchanged texture', () => {
            const { textureCache, textures, bytesWrites } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(8), 2, 1);

            const textureViewA = textureCache.updateOrCreateTextureView(texture);
            const textureViewB = textureCache.updateOrCreateTextureView(texture);

            assert.equal(textureViewB, textureViewA);
            assert.equal(textures.length, 1);
            assert.equal(bytesWrites.length, 1);
        });

        it('writes new pixels of the same size once into the same GPU texture', () => {
            const { textureCache, textures, bytesWrites } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(4), 1, 1);

            const textureViewA = textureCache.updateOrCreateTextureView(texture);

            texture.setFromBytes(new Uint8Array([5, 6, 7, 8]), 1, 1);

            const textureViewB = textureCache.updateOrCreateTextureView(texture);
            const textureViewC = textureCache.updateOrCreateTextureView(texture);

            assert.equal(textureViewB, textureViewA);
            assert.equal(textureViewC, textureViewA);
            assert.equal(textures.length, 1);
            assert.equal(bytesWrites.length, 2);
            assert.deepEqual([...(bytesWrites[1].data as Uint8ClampedArray)], [5, 6, 7, 8]);
        });

        it('replaces the GPU texture and destroys the previous one for pixels of another size', () => {
            const { textureCache, textures, bytesWrites } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(4), 1, 1);

            textureCache.updateOrCreateTextureView(texture);
            texture.setFromBytes(new Uint8Array(128), 8, 4);

            const textureView = textureCache.updateOrCreateTextureView(texture);

            assert.equal(textures.length, 2);
            assert.equal(textures[0].destroyCount, 1);
            assert.equal(textures[1].destroyCount, 0);
            assert.equal(textures[1].width, 8);
            assert.equal(textures[1].height, 4);
            assert.equal(textures[1].mipLevelCount, 4);
            assert.equal(textureView, textures[1].view);
            assert.equal(bytesWrites.length, 2);
            assert.equal(bytesWrites[1].texture, textures[1]);
        });

        it('generates the mip levels once for each version, after the write of the pixels', () => {
            const { textureCache, mipLevelGenerations, textures } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(4), 1, 1);

            textureCache.updateOrCreateTextureView(texture);
            textureCache.updateOrCreateTextureView(texture);
            texture.setFromBytes(new Uint8Array(4), 1, 1);
            textureCache.updateOrCreateTextureView(texture);

            assert.equal(mipLevelGenerations.length, 2);
            assert.equal(mipLevelGenerations[0].texture, textures[0]);
            assert.equal(mipLevelGenerations[0].bytesWriteCount, 1);
            assert.equal(mipLevelGenerations[1].texture, textures[0]);
            assert.equal(mipLevelGenerations[1].bytesWriteCount, 2);
        });

        it('creates a GPU texture for each texture', () => {
            const { textureCache, textures } = createSubject();
            const bytes = new Uint8Array(4);

            const textureViewA = textureCache.updateOrCreateTextureView(new Texture().setFromBytes(bytes, 1, 1));
            const textureViewB = textureCache.updateOrCreateTextureView(new Texture().setFromBytes(bytes, 1, 1));

            assert.equal(textures.length, 2);
            assert.notEqual(textureViewB, textureViewA);
        });

        it('throws an Error for an image bitmap that is closed before its upload', () => {
            const { textureCache, imageBitmapWrites } = createSubject();
            const imageBitmap = createFakeImageBitmap(4, 2);
            const texture = new Texture().setFromImageBitmap(imageBitmap);

            imageBitmap.close();

            assert.throws(() => textureCache.updateOrCreateTextureView(texture), {
                name: 'Error',
                message: 'RendererPreparePhaseTextureCache.updateOrCreateTextureView: expected an open image bitmap, received a closed image bitmap.',
            });
            assert.equal(imageBitmapWrites.length, 0);
        });

        it('returns the same view for an image bitmap that is closed after its upload', () => {
            const { textureCache, imageBitmapWrites } = createSubject();
            const imageBitmap = createFakeImageBitmap(4, 2);
            const texture = new Texture().setFromImageBitmap(imageBitmap);

            const textureViewA = textureCache.updateOrCreateTextureView(texture);

            imageBitmap.close();

            const textureViewB = textureCache.updateOrCreateTextureView(texture);

            assert.equal(textureViewB, textureViewA);
            assert.equal(imageBitmapWrites.length, 1);
        });

        it('repeats a write that an exception interrupts', (context) => {
            const { textureCache, gpuDevice, textures, imageBitmapWrites } = createSubject();
            const texture = new Texture().setFromImageBitmap(createFakeImageBitmap(4, 2));

            const copyMock = context.mock.method(gpuDevice.queue, 'copyExternalImageToTexture', () => {
                throw new Error('The image is not readable.');
            });

            assert.throws(() => textureCache.updateOrCreateTextureView(texture), {
                name: 'Error',
                message: 'The image is not readable.',
            });

            copyMock.mock.restore();
            textureCache.updateOrCreateTextureView(texture);

            assert.equal(textures.length, 1);
            assert.equal(imageBitmapWrites.length, 1);
        });

        it('repeats the write when an exception interrupts the generation of the mip levels', (context) => {
            const { textureCache, mipLevelGenerator, mipLevelGenerations, bytesWrites } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(4), 1, 1);

            const generateMock = context.mock.method(mipLevelGenerator, 'generate', () => {
                throw new Error('The mip levels are not available.');
            });

            assert.throws(() => textureCache.updateOrCreateTextureView(texture), {
                name: 'Error',
                message: 'The mip levels are not available.',
            });

            generateMock.mock.restore();
            textureCache.updateOrCreateTextureView(texture);

            assert.equal(bytesWrites.length, 2);
            assert.equal(mipLevelGenerations.length, 1);
        });
    });
});
