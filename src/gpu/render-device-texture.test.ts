import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RenderDeviceTexture } from './render-device-texture.ts';

interface FakeTexture {
    width: number;
    height: number;
    depthOrArrayLayers: number;
    dimension: GPUTextureDimension;
    format: GPUTextureFormat;
    usage: number;
    sampleCount: number;
    mipLevelCount: number;
    views: object[];
    viewDescriptors: unknown[];
    destroyCount: number;
    createView(descriptor?: unknown): object;
    destroy(): void;
}

interface FakeBytesWrite {
    texture: FakeTexture;
    mipLevel: number;
    data: ArrayBufferView;
    bytesPerRow: number | undefined;
    size: number[];
}

interface FakeImageBitmapWrite {
    texture: FakeTexture;
    mipLevel: number;
    imageBitmap: unknown;
    flipped: boolean;
    size: number[];
}

function createDescriptor(): GPUTextureDescriptor {
    return { size: [800, 600], format: 'depth32float', usage: 16 };
}

function createFakeDevice() {
    const textures: FakeTexture[] = [];
    const bytesWrites: FakeBytesWrite[] = [];
    const imageBitmapWrites: FakeImageBitmapWrite[] = [];

    function createTexture(descriptor: GPUTextureDescriptor) {
        const [width = 0, height = 1, depthOrArrayLayers = 1] = descriptor.size as number[];

        const texture: FakeTexture = {
            width,
            height,
            depthOrArrayLayers,
            dimension: descriptor.dimension ?? '2d',
            format: descriptor.format,
            usage: descriptor.usage,
            sampleCount: descriptor.sampleCount ?? 1,
            mipLevelCount: descriptor.mipLevelCount ?? 1,
            views: [],
            viewDescriptors: [],
            destroyCount: 0,
            createView(viewDescriptor?: unknown) {
                const view = {};

                texture.views.push(view);
                texture.viewDescriptors.push(viewDescriptor);

                return view;
            },
            destroy() {
                texture.destroyCount++;
            },
        };

        textures.push(texture);

        return texture;
    }

    function writeTexture(
        destination: GPUTexelCopyTextureInfo,
        data: ArrayBufferView,
        layout: GPUTexelCopyBufferLayout,
        size: GPUExtent3DStrict,
    ) {
        bytesWrites.push({
            texture: destination.texture as unknown as FakeTexture,
            mipLevel: destination.mipLevel ?? 0,
            data,
            bytesPerRow: layout.bytesPerRow,
            size: readSize(size),
        });
    }

    function copyExternalImageToTexture(
        source: GPUCopyExternalImageSourceInfo,
        destination: GPUCopyExternalImageDestInfo,
        size: GPUExtent3DStrict,
    ) {
        imageBitmapWrites.push({
            texture: destination.texture as unknown as FakeTexture,
            mipLevel: destination.mipLevel ?? 0,
            imageBitmap: source.source,
            flipped: source.flipY ?? false,
            size: readSize(size),
        });
    }

    const gpuDevice = {
        createTexture,
        queue: { writeTexture, copyExternalImageToTexture },
    } as unknown as GPUDevice;

    return { gpuDevice, textures, bytesWrites, imageBitmapWrites };
}

function readSize(size: GPUExtent3DStrict) {
    if (Symbol.iterator in size) {
        return [...size];
    }

    return [size.width, size.height ?? 1];
}

function createSubject(descriptor = createDescriptor()) {
    const { gpuDevice, textures, bytesWrites, imageBitmapWrites } = createFakeDevice();

    return {
        textures,
        bytesWrites,
        imageBitmapWrites,
        subject: RenderDeviceTexture.create(gpuDevice, descriptor),
    };
}

function textureAt(textures: FakeTexture[], index: number) {
    const texture = textures[index];

    assert.ok(texture);

    return texture;
}

describe('RenderDeviceTexture', () => {
    describe('create()', () => {
        it('creates a texture from the given descriptor', () => {
            const { textures } = createSubject();

            assert.equal(textures.length, 1);
            assert.equal(textureAt(textures, 0).width, 800);
            assert.equal(textureAt(textures, 0).height, 600);
            assert.equal(textureAt(textures, 0).format, 'depth32float');
            assert.equal(textureAt(textures, 0).usage, 16);
        });
    });

    describe('raw', () => {
        it('returns the wrapped WebGPU texture', () => {
            const { textures, subject } = createSubject();

            assert.equal(subject.raw, textureAt(textures, 0));
        });
    });

    describe('view', () => {
        it('returns the default view of the wrapped WebGPU texture', () => {
            const { textures, subject } = createSubject();

            assert.equal(subject.view, textureAt(textures, 0).views[0]);
            assert.deepEqual(textureAt(textures, 0).viewDescriptors, [undefined]);
        });

        it('returns the same object on every reading', () => {
            const { textures, subject } = createSubject();

            assert.equal(subject.view, subject.view);
            assert.equal(textureAt(textures, 0).views.length, 1);
        });
    });

    describe('version', () => {
        it('starts at zero', () => {
            const { subject } = createSubject();

            assert.equal(subject.version, 0);
        });
    });

    describe('createMipLevelView()', () => {
        it('creates a view of exactly the given mip level', () => {
            const { textures, subject } = createSubject({
                size: [4, 4],
                format: 'rgba8unorm',
                usage: 22,
                mipLevelCount: 3,
            });

            const view = subject.createMipLevelView(2);

            assert.equal(view, textureAt(textures, 0).views[1]);
            assert.deepEqual(textureAt(textures, 0).viewDescriptors[1], { baseMipLevel: 2, mipLevelCount: 1 });
        });
    });

    describe('writeBytes()', () => {
        it('writes the given data into the whole mip level 0', () => {
            const { textures, bytesWrites, subject } = createSubject({
                size: [3, 2],
                format: 'rgba8unorm',
                usage: 22,
                mipLevelCount: 2,
            });

            const data = new Uint8Array(24);

            subject.writeBytes(data);

            assert.equal(bytesWrites.length, 1);
            assert.equal(bytesWrites[0].texture, textureAt(textures, 0));
            assert.equal(bytesWrites[0].mipLevel, 0);
            assert.equal(bytesWrites[0].data, data);
            assert.deepEqual(bytesWrites[0].size, [3, 2]);
        });

        it('reads rows without padding from texels of 4 bytes', () => {
            const { bytesWrites, subject } = createSubject({ size: [3, 2], format: 'rgba8unorm', usage: 22 });

            subject.writeBytes(new Uint8Array(24));

            assert.equal(bytesWrites[0].bytesPerRow, 12);
        });

        it('reads rows without padding from texels of 1 byte', () => {
            const { bytesWrites, subject } = createSubject({ size: [3, 2], format: 'r8unorm', usage: 22 });

            subject.writeBytes(new Uint8Array(6));

            assert.equal(bytesWrites[0].bytesPerRow, 3);
        });
    });

    describe('writeImageBitmap()', () => {
        it('writes the given image bitmap into the whole mip level 0', () => {
            const { textures, imageBitmapWrites, subject } = createSubject({
                size: [3, 2],
                format: 'rgba8unorm',
                usage: 22,
                mipLevelCount: 2,
            });

            const imageBitmap = { width: 3, height: 2 } as ImageBitmap;

            subject.writeImageBitmap(imageBitmap);

            assert.equal(imageBitmapWrites.length, 1);
            assert.equal(imageBitmapWrites[0].texture, textureAt(textures, 0));
            assert.equal(imageBitmapWrites[0].mipLevel, 0);
            assert.equal(imageBitmapWrites[0].imageBitmap, imageBitmap);
            assert.deepEqual(imageBitmapWrites[0].size, [3, 2]);
        });

        it('keeps the top of the image in the first row', () => {
            const { imageBitmapWrites, subject } = createSubject({ size: [3, 2], format: 'rgba8unorm', usage: 22 });

            subject.writeImageBitmap({ width: 3, height: 2 } as ImageBitmap);

            assert.equal(imageBitmapWrites[0].flipped, false);
        });
    });

    describe('resize()', () => {
        it('replaces the texture with one of the given width and height', () => {
            const { textures, subject } = createSubject();

            subject.resize(1024, 768);

            assert.equal(textureAt(textures, 1).width, 1024);
            assert.equal(textureAt(textures, 1).height, 768);
            assert.equal(subject.raw, textureAt(textures, 1));
        });

        it('replaces the texture when only the width differs', () => {
            const { textures, subject } = createSubject();

            subject.resize(1024, 600);

            assert.equal(textures.length, 2);
            assert.equal(subject.version, 1);
        });

        it('replaces the texture when only the height differs', () => {
            const { textures, subject } = createSubject();

            subject.resize(800, 768);

            assert.equal(textures.length, 2);
            assert.equal(subject.version, 1);
        });

        it('replaces the view with the default view of the replacement', () => {
            const { textures, subject } = createSubject();

            subject.resize(1024, 768);

            assert.equal(subject.view, textureAt(textures, 1).views[0]);
            assert.deepEqual(textureAt(textures, 1).viewDescriptors, [undefined]);
        });

        it('retains the format, the usage, the sample count, and the number of mip levels', () => {
            const { textures, subject } = createSubject({
                size: [256, 256],
                format: 'rgba8unorm',
                usage: 20,
                sampleCount: 4,
                mipLevelCount: 3,
            });

            subject.resize(512, 512);

            assert.equal(textureAt(textures, 1).format, 'rgba8unorm');
            assert.equal(textureAt(textures, 1).usage, 20);
            assert.equal(textureAt(textures, 1).sampleCount, 4);
            assert.equal(textureAt(textures, 1).mipLevelCount, 3);
        });

        it('retains the dimension and the number of layers', () => {
            const { textures, subject } = createSubject({
                size: [64, 64, 8],
                dimension: '3d',
                format: 'rgba8unorm',
                usage: 20,
            });

            subject.resize(128, 128);

            assert.equal(textureAt(textures, 1).dimension, '3d');
            assert.equal(textureAt(textures, 1).depthOrArrayLayers, 8);
        });

        it('destroys only the previous texture', () => {
            const { textures, subject } = createSubject();

            subject.resize(1024, 768);

            assert.equal(textureAt(textures, 0).destroyCount, 1);
            assert.equal(textureAt(textures, 1).destroyCount, 0);
        });

        it('increases the version once per replacement', () => {
            const { subject } = createSubject();

            subject.resize(1024, 768);
            subject.resize(1280, 720);

            assert.equal(subject.version, 2);
        });

        it('leaves the texture, the view, and the version unchanged at the current size', () => {
            const { textures, subject } = createSubject();
            const view = subject.view;

            subject.resize(800, 600);

            assert.equal(textures.length, 1);
            assert.equal(textureAt(textures, 0).destroyCount, 0);
            assert.equal(subject.raw, textureAt(textures, 0));
            assert.equal(subject.view, view);
            assert.equal(subject.version, 0);
        });
    });

    describe('destroy()', () => {
        it('destroys the wrapped WebGPU texture', () => {
            const { textures, subject } = createSubject();

            subject.destroy();

            assert.equal(textureAt(textures, 0).destroyCount, 1);
        });

        it('destroys the replacement after a resize', () => {
            const { textures, subject } = createSubject();

            subject.resize(1024, 768);
            subject.destroy();

            assert.equal(textureAt(textures, 0).destroyCount, 1);
            assert.equal(textureAt(textures, 1).destroyCount, 1);
        });
    });
});
