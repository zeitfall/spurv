import { TextureAddressMode } from './texture-address-mode.ts';
import { TextureFilterMode } from './texture-filter-mode.ts';

const TEXTURE_ADDRESS_MODES = Object.freeze(Object.values(TextureAddressMode));
const TEXTURE_FILTER_MODES = Object.freeze(Object.values(TextureFilterMode));

/**
 * The settings with which a material reads the pixels of a texture.
 *
 * @remarks A change of a texture sampler affects every material that holds it.
 */
class TextureSampler {
    #addressModeU: TextureAddressMode;
    #addressModeV: TextureAddressMode;

    #magFilter: TextureFilterMode;
    #minFilter: TextureFilterMode;
    #mipmapFilter: TextureFilterMode;

    #maxAnisotropy: number;

    #version: number;

    /**
     * Creates a texture sampler.
     *
     * @remarks A new texture sampler has the address mode `REPEAT` along both axes, the filter mode `LINEAR` for every
     * filter, and a largest anisotropy of 1.
     */
    constructor() {
        this.#addressModeU = TextureAddressMode.REPEAT;
        this.#addressModeV = TextureAddressMode.REPEAT;

        this.#magFilter = TextureFilterMode.LINEAR;
        this.#minFilter = TextureFilterMode.LINEAR;
        this.#mipmapFilter = TextureFilterMode.LINEAR;

        this.#maxAnisotropy = 1;

        this.#version = 0;
    }

    /**
     * The address mode of this texture sampler along the U axis, which is the horizontal axis of the image.
     */
    get addressModeU() {
        return this.#addressModeU;
    }

    /**
     * The address mode of this texture sampler along the V axis, which is the vertical axis of the image.
     */
    get addressModeV() {
        return this.#addressModeV;
    }

    /**
     * The filter mode of this texture sampler for an image that appears enlarged.
     */
    get magFilter() {
        return this.#magFilter;
    }

    /**
     * The filter mode of this texture sampler for an image that appears reduced.
     */
    get minFilter() {
        return this.#minFilter;
    }

    /**
     * The filter mode of this texture sampler between two mip levels, which are reduced copies of the image.
     */
    get mipmapFilter() {
        return this.#mipmapFilter;
    }

    /**
     * The largest anisotropy of the filtering of this texture sampler.
     *
     * @remarks A greater value keeps the image sharp on a surface at a grazing angle and increases the cost of the
     * filtering.
     * @remarks A value of 1 disables the anisotropic filtering.
     */
    get maxAnisotropy() {
        return this.#maxAnisotropy;
    }

    /**
     * The counter that increases each time a setting of this texture sampler is assigned.
     *
     * @remarks Two readings that differ indicate an assignment, so the settings need not be compared.
     */
    get version() {
        return this.#version;
    }

    /**
     * Sets this texture sampler to the given address mode along the U axis.
     *
     * @param addressModeU - The address mode along the horizontal axis of the image.
     *
     * @throws RangeError if the given value is not a texture address mode.
     */
    setAddressModeU(addressModeU: TextureAddressMode) {
        assertAddressMode(addressModeU, 'setAddressModeU');

        this.#addressModeU = addressModeU;

        this.#version++;

        return this;
    }

    /**
     * Sets this texture sampler to the given address mode along the V axis.
     *
     * @param addressModeV - The address mode along the vertical axis of the image.
     *
     * @throws RangeError if the given value is not a texture address mode.
     */
    setAddressModeV(addressModeV: TextureAddressMode) {
        assertAddressMode(addressModeV, 'setAddressModeV');

        this.#addressModeV = addressModeV;

        this.#version++;

        return this;
    }

    /**
     * Sets this texture sampler to the given filter mode for an enlarged image.
     *
     * @param magFilter - The filter mode for an image that appears enlarged.
     *
     * @throws RangeError if the given value is not a texture filter mode.
     */
    setMagFilter(magFilter: TextureFilterMode) {
        assertFilterMode(magFilter, 'setMagFilter');

        this.#magFilter = magFilter;

        this.#version++;

        return this;
    }

    /**
     * Sets this texture sampler to the given filter mode for a reduced image.
     *
     * @param minFilter - The filter mode for an image that appears reduced.
     *
     * @throws RangeError if the given value is not a texture filter mode.
     */
    setMinFilter(minFilter: TextureFilterMode) {
        assertFilterMode(minFilter, 'setMinFilter');

        this.#minFilter = minFilter;

        this.#version++;

        return this;
    }

    /**
     * Sets this texture sampler to the given filter mode between two mip levels.
     *
     * @param mipmapFilter - The filter mode between two mip levels.
     *
     * @throws RangeError if the given value is not a texture filter mode.
     */
    setMipmapFilter(mipmapFilter: TextureFilterMode) {
        assertFilterMode(mipmapFilter, 'setMipmapFilter');

        this.#mipmapFilter = mipmapFilter;

        this.#version++;

        return this;
    }

    /**
     * Sets this texture sampler to the given largest anisotropy.
     *
     * @param maxAnisotropy - The largest anisotropy of the filtering.
     *
     * @throws RangeError if the given largest anisotropy is not an integer of at least 1.
     *
     * @remarks The largest anisotropy has no effect when a filter of this texture sampler is not `LINEAR`.
     */
    setMaxAnisotropy(maxAnisotropy: number) {
        if (Number.isInteger(maxAnisotropy) === false || maxAnisotropy < 1) {
            throw new RangeError(`TextureSampler.setMaxAnisotropy: expected an integer anisotropy of at least 1, received ${maxAnisotropy}.`);
        }

        this.#maxAnisotropy = maxAnisotropy;

        this.#version++;

        return this;
    }
}

function assertAddressMode(addressMode: TextureAddressMode, caller: string) {
    if (TEXTURE_ADDRESS_MODES.includes(addressMode) === false) {
        throw new RangeError(`TextureSampler.${caller}: expected a texture address mode, received ${addressMode}.`);
    }
}

function assertFilterMode(filterMode: TextureFilterMode, caller: string) {
    if (TEXTURE_FILTER_MODES.includes(filterMode) === false) {
        throw new RangeError(`TextureSampler.${caller}: expected a texture filter mode, received ${filterMode}.`);
    }
}

export { TextureSampler };
