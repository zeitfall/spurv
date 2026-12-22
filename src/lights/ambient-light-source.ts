import { LightSource } from './light-source.ts';

/**
 * A light source that surrounds the scene and lights it equally from every direction.
 *
 * @remarks A light with this light source uses neither the position nor the rotation of its node.
 */
class AmbientLightSource extends LightSource {
    #luminance: number;

    /**
     * Creates an ambient light source with the given luminance.
     *
     * @param luminance - The luminance of the surroundings.
     *
     * @throws RangeError if the given luminance is negative or not finite.
     *
     * @remarks The luminance is in candelas per square meter.
     */
    constructor(luminance: number) {
        super();

        assertLuminance(luminance, 'constructor');

        this.#luminance = luminance;
    }

    /**
     * The luminance of the surroundings that this light source describes.
     *
     * @remarks The luminance is in candelas per square meter.
     */
    get luminance() {
        return this.#luminance;
    }

    /**
     * Sets this light source to the given luminance.
     *
     * @param luminance - The luminance of the surroundings.
     *
     * @throws RangeError if the given luminance is negative or not finite.
     *
     * @remarks The luminance is in candelas per square meter.
     */
    setLuminance(luminance: number) {
        assertLuminance(luminance, 'setLuminance');

        this.#luminance = luminance;

        return this;
    }
}

function assertLuminance(luminance: number, caller: string) {
    if (Number.isFinite(luminance) === false || luminance < 0) {
        throw new RangeError(`AmbientLightSource.${caller}: expected a non-negative and finite luminance, received ${luminance}.`);
    }
}

export { AmbientLightSource };
