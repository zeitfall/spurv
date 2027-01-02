import { TextureColorSpace } from './texture-color-space.ts';

const TEXTURE_FORMATS = Object.freeze({
    [TextureColorSpace.SRGB]: 'rgba8unorm-srgb',
    [TextureColorSpace.LINEAR]: 'rgba8unorm',
});

/**
 * Looks up the WebGPU format of a texture with the given color space.
 *
 * @param colorSpace - The color space of the texture.
 */
function getTextureFormat(colorSpace: TextureColorSpace) {
    return TEXTURE_FORMATS[colorSpace];
}

export { getTextureFormat };
