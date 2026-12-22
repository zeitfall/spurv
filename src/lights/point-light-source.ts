import { LightSource } from './light-source.ts';

const ONE_OVER_FOUR_PI = 0.25 / Math.PI;

/**
 * A light source that emits equally in every direction from a single point, as a bare bulb does.
 *
 * @remarks A light with this light source uses only the position of its node.
 */
class PointLightSource extends LightSource {
    #luminousFlux: number;
    #range: number;

    /**
     * Creates a point light source with the given luminous flux.
     *
     * @param luminousFlux - The total light that the light source emits.
     *
     * @throws RangeError if the given luminous flux is negative or not finite.
     *
     * @remarks The luminous flux is in lumens.
     * @remarks The range of a new point light source is infinite.
     */
    constructor(luminousFlux: number) {
        super();

        assertLuminousFlux(luminousFlux, 'constructor');

        this.#luminousFlux = luminousFlux;
        this.#range = Number.POSITIVE_INFINITY;
    }

    /**
     * The total light that this light source emits.
     *
     * @remarks The luminous flux is in lumens.
     */
    get luminousFlux() {
        return this.#luminousFlux;
    }

    /**
     * The luminous intensity of this light source, which is the same in every direction.
     *
     * @remarks The luminous intensity is in candelas.
     */
    get luminousIntensity() {
        return ONE_OVER_FOUR_PI * this.#luminousFlux;
    }

    /**
     * The distance at which the light of this light source ends, or positive infinity for no limit.
     *
     * @remarks The distance is in meters.
     * @remarks The light fades well before the range, so that it ends without a visible edge.
     */
    get range() {
        return this.#range;
    }

    /**
     * Sets this light source to the given luminous flux.
     *
     * @param luminousFlux - The total light that the light source emits.
     *
     * @throws RangeError if the given luminous flux is negative or not finite.
     *
     * @remarks The luminous flux is in lumens.
     */
    setLuminousFlux(luminousFlux: number) {
        assertLuminousFlux(luminousFlux, 'setLuminousFlux');

        this.#luminousFlux = luminousFlux;

        return this;
    }

    /**
     * Sets this light source to the given range.
     *
     * @param range - The distance at which the light ends, or positive infinity for no limit.
     *
     * @throws RangeError if the given range is not positive.
     *
     * @remarks The distance is in meters.
     */
    setRange(range: number) {
        if (Number.isNaN(range) || range <= 0) {
            throw new RangeError(`PointLightSource.setRange: expected a positive range, received ${range}.`);
        }

        this.#range = range;

        return this;
    }
}

function assertLuminousFlux(luminousFlux: number, caller: string) {
    if (Number.isFinite(luminousFlux) === false || luminousFlux < 0) {
        throw new RangeError(`PointLightSource.${caller}: expected a non-negative and finite luminous flux, received ${luminousFlux}.`);
    }
}

export { PointLightSource };
