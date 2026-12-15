/**
 * An image with 8-bit RGBA pixels.
 */
interface RGBAImage {
    /**
     * The width of the image.
     *
     * @remarks The width is in pixels.
     */
    width: number;

    /**
     * The height of the image.
     *
     * @remarks The height is in pixels.
     */
    height: number;

    /**
     * The pixels of the image, row by row from the top, with four bytes per pixel in the order red, green, blue,
     * and alpha.
     */
    pixels: Uint8Array;
}

export type { RGBAImage };
