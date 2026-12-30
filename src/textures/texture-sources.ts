import type { Texture } from './texture.ts';
import type { TextureSource } from './types.ts';

const textureSources = new WeakMap<Texture, TextureSource>();

/**
 * Looks up the source of the pixels of the given texture.
 *
 * @param texture - The texture.
 *
 * @returns The bytes or the image bitmap, or null if the texture holds no pixels.
 *
 * @remarks The source is the storage of the texture and not a copy, so a change to it bypasses the version of
 * the texture.
 */
function getTextureSource(texture: Texture) {
    return textureSources.get(texture) ?? null;
}

function setTextureSource(texture: Texture, source: TextureSource) {
    textureSources.set(texture, source);
}

export { getTextureSource, setTextureSource };
