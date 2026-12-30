/**
 * The modes in which a texture sampler reads a texture beyond the edges of its image.
 *
 * @remarks Each value is the string that WebGPU expects for the address mode.
 * @remarks `CLAMP_TO_EDGE` continues the pixels at the edge of the image.
 * @remarks `REPEAT` repeats the image.
 * @remarks `MIRROR_REPEAT` repeats the image and mirrors every second copy.
 */
const TextureAddressMode = Object.freeze({
    CLAMP_TO_EDGE: 'clamp-to-edge',
    REPEAT: 'repeat',
    MIRROR_REPEAT: 'mirror-repeat',
});

type TextureAddressMode = (typeof TextureAddressMode)[keyof typeof TextureAddressMode];

export { TextureAddressMode };
