import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Texture } from './texture.ts';
import { getTextureSource } from './texture-sources.ts';
import { TextureColorSpace } from './texture-color-space.ts';

const INVALID_DIMENSIONS = Object.freeze([0, -1, 0.5, -Infinity, Infinity, NaN]);
const INVALID_BYTE_COUNTS = Object.freeze([0, 2, 7, 9, 16]);

function createFakeImageBitmap(width: number, height: number) {
    return { width, height } as ImageBitmap;
}

function readTextureBytes(texture: Texture) {
    const source = getTextureSource(texture);

    assert.ok(source instanceof Uint8ClampedArray);

    return Array.from(source);
}

describe('Texture', () => {
    describe('constructor()', () => {
        it('creates a texture with the color space SRGB by default', () => {
            const texture = new Texture();

            assert.equal(texture.colorSpace, TextureColorSpace.SRGB);
        });

        it('stores each given color space', () => {
            for (const colorSpace of [TextureColorSpace.SRGB, TextureColorSpace.LINEAR]) {
                const texture = new Texture(colorSpace);

                assert.equal(texture.colorSpace, colorSpace);
            }
        });

        it('creates a texture without pixels, whose width and height are zero', () => {
            const texture = new Texture();

            assert.equal(getTextureSource(texture), null);
            assert.equal(texture.width, 0);
            assert.equal(texture.height, 0);
        });

        it('throws for a value that is not a texture color space', () => {
            for (const colorSpace of ['srgb', 'DISPLAY_P3', '', 0, null]) {
                // @ts-expect-error TS2345: The argument is deliberately not a texture color space.
                assert.throws(() => new Texture(colorSpace), {
                    name: 'RangeError',
                    message: /^Texture\.constructor: /,
                });
            }
        });
    });

    describe('colorSpace', () => {
        it('remains unchanged when pixels are assigned', () => {
            const texture = new Texture(TextureColorSpace.LINEAR);

            texture.setFromBytes(new Uint8Array(4), 1, 1);
            texture.setFromImageBitmap(createFakeImageBitmap(2, 1));

            assert.equal(texture.colorSpace, TextureColorSpace.LINEAR);
        });

        it('throws on assignment', () => {
            const texture = new Texture();

            assert.throws(() => Object.assign(texture, { colorSpace: TextureColorSpace.LINEAR }), TypeError);
        });
    });

    describe('width', () => {
        it('throws on assignment', () => {
            const texture = new Texture();

            assert.throws(() => Object.assign(texture, { width: 1 }), TypeError);
        });
    });

    describe('height', () => {
        it('throws on assignment', () => {
            const texture = new Texture();

            assert.throws(() => Object.assign(texture, { height: 1 }), TypeError);
        });
    });

    describe('version', () => {
        it('starts at zero', () => {
            const texture = new Texture();

            assert.equal(texture.version, 0);
        });

        it('throws on assignment', () => {
            const texture = new Texture();

            assert.throws(() => Object.assign(texture, { version: 1 }), TypeError);
        });
    });

    describe('setFromBytes()', () => {
        it('assigns the bytes, the width, and the height', () => {
            const texture = new Texture();

            texture.setFromBytes(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 255]), 2, 1);

            assert.deepEqual(readTextureBytes(texture), [1, 2, 3, 4, 5, 6, 7, 255]);
            assert.equal(texture.width, 2);
            assert.equal(texture.height, 1);
        });

        it('accepts a clamped array, the type of the bytes of an ImageData', () => {
            const texture = new Texture();

            texture.setFromBytes(new Uint8ClampedArray([1, 2, 3, 255]), 1, 1);

            assert.deepEqual(readTextureBytes(texture), [1, 2, 3, 255]);
        });

        it('reads only the bytes of an array that covers a part of its buffer', () => {
            const texture = new Texture();
            const bytes = new Uint8Array([9, 9, 1, 2, 3, 4, 9, 9]);

            texture.setFromBytes(bytes.subarray(2, 6), 1, 1);

            assert.deepEqual(readTextureBytes(texture), [1, 2, 3, 4]);
        });

        it('copies the bytes, so a later change to the array does not affect the texture', () => {
            for (const bytes of [new Uint8Array([1, 2, 3, 4]), new Uint8ClampedArray([1, 2, 3, 4])]) {
                const texture = new Texture();

                texture.setFromBytes(bytes, 1, 1);
                bytes[0] = 9;

                assert.deepEqual(readTextureBytes(texture), [1, 2, 3, 4]);
            }
        });

        it('copies the bytes of a Buffer, whose method slice shares its memory', () => {
            const texture = new Texture();
            const bytes = Buffer.from([1, 2, 3, 4]);

            texture.setFromBytes(bytes, 1, 1);
            bytes[0] = 9;

            assert.deepEqual(readTextureBytes(texture), [1, 2, 3, 4]);
        });

        it('replaces the previous bytes with bytes of the same size', () => {
            const texture = new Texture();

            texture.setFromBytes(new Uint8Array([1, 2, 3, 4]), 1, 1);
            texture.setFromBytes(new Uint8Array([5, 6, 7, 8]), 1, 1);

            assert.deepEqual(readTextureBytes(texture), [5, 6, 7, 8]);
        });

        it('replaces the previous bytes with bytes of a larger size', () => {
            const texture = new Texture();

            texture.setFromBytes(new Uint8Array([1, 2, 3, 4]), 1, 1);
            texture.setFromBytes(new Uint8Array([5, 6, 7, 8, 9, 10, 11, 12]), 1, 2);

            assert.deepEqual(readTextureBytes(texture), [5, 6, 7, 8, 9, 10, 11, 12]);
            assert.equal(texture.width, 1);
            assert.equal(texture.height, 2);
        });

        it('replaces the previous bytes with bytes of a smaller size', () => {
            const texture = new Texture();

            texture.setFromBytes(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), 2, 1);
            texture.setFromBytes(new Uint8Array([9, 10, 11, 12]), 1, 1);

            assert.deepEqual(readTextureBytes(texture), [9, 10, 11, 12]);
            assert.equal(texture.width, 1);
            assert.equal(texture.height, 1);
        });

        it('replaces a previous image bitmap', () => {
            const texture = new Texture();

            texture.setFromImageBitmap(createFakeImageBitmap(4, 2));
            texture.setFromBytes(new Uint8Array([1, 2, 3, 4]), 1, 1);

            assert.deepEqual(readTextureBytes(texture), [1, 2, 3, 4]);
            assert.equal(texture.width, 1);
            assert.equal(texture.height, 1);
        });

        it('increases the version by one, also for bytes of the same size', () => {
            const texture = new Texture();

            texture.setFromBytes(new Uint8Array(4), 1, 1);

            assert.equal(texture.version, 1);

            texture.setFromBytes(new Uint8Array(4), 1, 1);

            assert.equal(texture.version, 2);
        });

        it('returns this texture', () => {
            const texture = new Texture();

            assert.equal(texture.setFromBytes(new Uint8Array(4), 1, 1), texture);
        });

        it('throws for a width or a height that is not a positive integer', () => {
            const texture = new Texture();

            for (const dimension of INVALID_DIMENSIONS) {
                assert.throws(() => texture.setFromBytes(new Uint8Array(8), dimension, 2), {
                    name: 'RangeError',
                    message: /^Texture\.setFromBytes: expected a width and a height /,
                });

                assert.throws(() => texture.setFromBytes(new Uint8Array(8), 2, dimension), {
                    name: 'RangeError',
                    message: /^Texture\.setFromBytes: expected a width and a height /,
                });
            }
        });

        it('throws for a negative width and a negative height whose product matches the number of bytes', () => {
            const texture = new Texture();

            assert.throws(() => texture.setFromBytes(new Uint8Array(8), -1, -2), {
                name: 'RangeError',
                message: /^Texture\.setFromBytes: expected a width and a height /,
            });
        });

        it('throws for a number of bytes that is not four times the number of pixels', () => {
            const texture = new Texture();

            for (const byteCount of INVALID_BYTE_COUNTS) {
                assert.throws(() => texture.setFromBytes(new Uint8Array(byteCount), 2, 1), {
                    name: 'RangeError',
                    message: /^Texture\.setFromBytes: expected 8 bytes, /,
                });
            }
        });

        it('keeps the previous pixels, size, and version when it throws', () => {
            const texture = new Texture().setFromBytes(new Uint8Array([1, 2, 3, 4]), 1, 1);

            assert.throws(() => texture.setFromBytes(new Uint8Array(8), 2, 0), RangeError);
            assert.throws(() => texture.setFromBytes(new Uint8Array(7), 2, 1), RangeError);

            assert.deepEqual(readTextureBytes(texture), [1, 2, 3, 4]);
            assert.equal(texture.width, 1);
            assert.equal(texture.height, 1);
            assert.equal(texture.version, 1);
        });
    });

    describe('setFromImageBitmap()', () => {
        it('holds the given image bitmap and assigns its width and its height', () => {
            const texture = new Texture();
            const imageBitmap = createFakeImageBitmap(4, 2);

            texture.setFromImageBitmap(imageBitmap);

            assert.equal(getTextureSource(texture), imageBitmap);
            assert.equal(texture.width, 4);
            assert.equal(texture.height, 2);
        });

        it('replaces a previous image bitmap', () => {
            const texture = new Texture();
            const imageBitmap = createFakeImageBitmap(1, 3);

            texture.setFromImageBitmap(createFakeImageBitmap(4, 2));
            texture.setFromImageBitmap(imageBitmap);

            assert.equal(getTextureSource(texture), imageBitmap);
            assert.equal(texture.width, 1);
            assert.equal(texture.height, 3);
        });

        it('replaces previous bytes', () => {
            const texture = new Texture();
            const imageBitmap = createFakeImageBitmap(4, 2);

            texture.setFromBytes(new Uint8Array(4), 1, 1);
            texture.setFromImageBitmap(imageBitmap);

            assert.equal(getTextureSource(texture), imageBitmap);
            assert.equal(texture.width, 4);
            assert.equal(texture.height, 2);
        });

        it('increases the version by one, also for an image bitmap of the same size', () => {
            const texture = new Texture();

            texture.setFromImageBitmap(createFakeImageBitmap(4, 2));

            assert.equal(texture.version, 1);

            texture.setFromImageBitmap(createFakeImageBitmap(4, 2));

            assert.equal(texture.version, 2);
        });

        it('returns this texture', () => {
            const texture = new Texture();

            assert.equal(texture.setFromImageBitmap(createFakeImageBitmap(4, 2)), texture);
        });

        it('throws for a closed image bitmap, whose width and height are zero', () => {
            const texture = new Texture();

            assert.throws(() => texture.setFromImageBitmap(createFakeImageBitmap(0, 0)), {
                name: 'RangeError',
                message: /^Texture\.setFromImageBitmap: /,
            });
        });

        it('keeps the previous pixels, size, and version when it throws', () => {
            const imageBitmap = createFakeImageBitmap(4, 2);
            const texture = new Texture().setFromImageBitmap(imageBitmap);

            assert.throws(() => texture.setFromImageBitmap(createFakeImageBitmap(0, 0)), RangeError);

            assert.equal(getTextureSource(texture), imageBitmap);
            assert.equal(texture.width, 4);
            assert.equal(texture.height, 2);
            assert.equal(texture.version, 1);
        });
    });
});
