/**
 * The color spaces in which a texture stores the red, green, and blue channels of its pixels.
 *
 * @remarks `SRGB` suits an image that holds colors, such as a photograph.
 * @remarks `LINEAR` suits an image that holds numbers, such as the roughness of a surface.
 */
const TextureColorSpace = Object.freeze({
    SRGB: 'SRGB',
    LINEAR: 'LINEAR',
});

type TextureColorSpace = (typeof TextureColorSpace)[keyof typeof TextureColorSpace];

export { TextureColorSpace };
