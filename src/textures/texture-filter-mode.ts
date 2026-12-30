/**
 * The modes in which a texture sampler reads the pixels around a point of an image.
 *
 * @remarks Each value is the string that WebGPU expects for the filter mode.
 * @remarks `NEAREST` takes the closest pixel, so the pixels of an enlarged image have sharp edges.
 * @remarks `LINEAR` blends the closest pixels, so an enlarged image appears smooth.
 */
const TextureFilterMode = Object.freeze({
    NEAREST: 'nearest',
    LINEAR: 'linear',
});

type TextureFilterMode = (typeof TextureFilterMode)[keyof typeof TextureFilterMode];

export { TextureFilterMode };
