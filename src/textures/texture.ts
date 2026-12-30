import { setTextureSource } from './texture-sources.ts';
import { TextureColorSpace } from './texture-color-space.ts';

const TEXTURE_COLOR_SPACES = Object.freeze(Object.values(TextureColorSpace));

/**
 * An image whose pixels describe the color or another property of a surface.
 */
class Texture {
    #colorSpace: TextureColorSpace;

    #width: number;
    #height: number;

    #version: number;

    /**
     * Creates a texture with the given color space.
     *
     * @param colorSpace - The color space of the red, green, and blue channels.
     *
     * @throws RangeError if the given value is not a texture color space.
     *
     * @remarks A new texture holds no pixels, so its width and its height are zero.
     */
    constructor(colorSpace: TextureColorSpace = TextureColorSpace.SRGB) {
        if (TEXTURE_COLOR_SPACES.includes(colorSpace) === false) {
            throw new RangeError(`Texture.constructor: expected a texture color space, received ${colorSpace}.`);
        }

        this.#colorSpace = colorSpace;

        this.#width = 0;
        this.#height = 0;

        this.#version = 0;
    }

    /**
     * The color space of the red, green, and blue channels of this texture.
     *
     * @remarks The alpha channel is linear in every color space.
     * @remarks An assignment of new pixels leaves the color space unchanged.
     */
    get colorSpace() {
        return this.#colorSpace;
    }

    /**
     * The width of this texture, or zero if it holds no pixels.
     *
     * @remarks The width is in pixels.
     */
    get width() {
        return this.#width;
    }

    /**
     * The height of this texture, or zero if it holds no pixels.
     *
     * @remarks The height is in pixels.
     */
    get height() {
        return this.#height;
    }

    /**
     * The counter that increases each time the pixels of this texture are assigned.
     *
     * @remarks Two readings that differ indicate an assignment, so the pixels need not be compared.
     */
    get version() {
        return this.#version;
    }

    /**
     * Sets this texture to the pixels that the given bytes hold.
     *
     * @param data - The bytes of all pixels, row by row from the top of the image.
     * @param width - The width of the image.
     * @param height - The height of the image.
     *
     * @throws RangeError if the given width or the given height is not a positive integer, or if the number of bytes
     * is not four times the number of pixels.
     *
     * @remarks Each pixel has four bytes, in the order red, green, blue, and alpha.
     * @remarks The width and the height are in pixels.
     * @remarks The given bytes are copied, so a later change to them does not affect this texture.
     */
    setFromBytes(data: Uint8Array | Uint8ClampedArray, width: number, height: number) {
        if (
            Number.isInteger(width) === false || width <= 0 ||
            Number.isInteger(height) === false || height <= 0
        ) {
            throw new RangeError(`Texture.setFromBytes: expected a width and a height that are positive integers, received a width of ${width} and a height of ${height}.`);
        }

        const expectedByteLength = 4 * width * height;

        if (data.byteLength !== expectedByteLength) {
            throw new RangeError(`Texture.setFromBytes: expected ${expectedByteLength} bytes, received ${data.byteLength} bytes.`);
        }

        setTextureSource(this, new Uint8ClampedArray(data));

        this.#width = width;
        this.#height = height;

        this.#version++;

        return this;
    }

    /**
     * Sets this texture to the pixels of the given image bitmap.
     *
     * @param imageBitmap - The image bitmap that holds the pixels.
     *
     * @throws RangeError if the given image bitmap is closed.
     *
     * @remarks The image bitmap is not copied, so it stays open as long as this texture holds it.
     * @remarks The image bitmap is expected to be created with the options `colorSpaceConversion: 'none'` and
     * `premultiplyAlpha: 'none'`, because the browser can otherwise change its pixels without an error.
     * @remarks An image from another server requires the permission of that server through CORS, because the browser
     * otherwise does not permit the page to read its pixels.
     */
    setFromImageBitmap(imageBitmap: ImageBitmap) {
        if (imageBitmap.width === 0 || imageBitmap.height === 0) {
            throw new RangeError('Texture.setFromImageBitmap: expected an open image bitmap, received a closed image bitmap.');
        }

        setTextureSource(this, imageBitmap);

        this.#width = imageBitmap.width;
        this.#height = imageBitmap.height;

        this.#version++;

        return this;
    }
}

export { Texture };
