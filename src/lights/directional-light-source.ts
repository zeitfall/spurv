import { LightSource } from './light-source.ts';

/**
 * A light source so far away that its rays arrive parallel from one direction, as sunlight does.
 *
 * @remarks A light with this light source uses only the rotation of its node.
 */
class DirectionalLightSource extends LightSource {
    #illuminance: number;

    /**
     * Creates a directional light source with the given illuminance.
     *
     * @param illuminance - The illuminance of a surface that faces the light.
     *
     * @throws RangeError if the given illuminance is negative or not finite.
     *
     * @remarks The illuminance is in lux.
     */
    constructor(illuminance: number) {
        super();

        assertIlluminance(illuminance, 'constructor');

        this.#illuminance = illuminance;
    }

    /**
     * The illuminance of a surface that faces this light source.
     *
     * @remarks The illuminance is in lux.
     */
    get illuminance() {
        return this.#illuminance;
    }

    /**
     * Sets this light source to the given illuminance.
     *
     * @param illuminance - The illuminance of a surface that faces the light.
     *
     * @throws RangeError if the given illuminance is negative or not finite.
     *
     * @remarks The illuminance is in lux.
     */
    setIlluminance(illuminance: number) {
        assertIlluminance(illuminance, 'setIlluminance');

        this.#illuminance = illuminance;

        return this;
    }
}

function assertIlluminance(illuminance: number, caller: string) {
    if (Number.isFinite(illuminance) === false || illuminance < 0) {
        throw new RangeError(`DirectionalLightSource.${caller}: expected a non-negative and finite illuminance, received ${illuminance}.`);
    }
}

export { DirectionalLightSource };
