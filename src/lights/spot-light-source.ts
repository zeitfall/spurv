import { LightSource } from './light-source.ts';
import { SpotLightHousing } from './spot-light-housing.ts';

const ONE_OVER_FOUR_PI = 0.25 / Math.PI;

const SPOT_LIGHT_HOUSINGS = Object.freeze(Object.values(SpotLightHousing));

/**
 * A light source that emits from a single point within a cone, as a spotlight does.
 *
 * @remarks A light with this light source uses the position and the rotation of its node.
 */
class SpotLightSource extends LightSource {
    #luminousFlux: number;
    #range: number;

    #innerConeAngle: number;
    #outerConeAngle: number;
    #housing: SpotLightHousing;

    /**
     * Creates a spot light source with the given luminous flux.
     *
     * @param luminousFlux - The total light that the lamp of the light source emits.
     *
     * @throws RangeError if the given luminous flux is negative or not finite.
     *
     * @remarks The luminous flux is in lumens.
     * @remarks A new spot light source has an infinite range, an inner cone angle of zero, an outer cone angle of a
     * quarter of pi, and the housing `REFLECTOR`.
     */
    constructor(luminousFlux: number) {
        super();

        assertLuminousFlux(luminousFlux, 'constructor');

        this.#luminousFlux = luminousFlux;
        this.#range = Number.POSITIVE_INFINITY;

        this.#innerConeAngle = 0;
        this.#outerConeAngle = Math.PI / 4;
        this.#housing = SpotLightHousing.REFLECTOR;
    }

    /**
     * The total light that the lamp of this light source emits.
     *
     * @remarks The luminous flux is in lumens.
     * @remarks The housing `REFLECTOR` directs all of it into the cone, and the housing `ABSORBER` absorbs the part
     * outside the cone.
     */
    get luminousFlux() {
        return this.#luminousFlux;
    }

    /**
     * The luminous intensity of this light source along its axis.
     *
     * @remarks The luminous intensity is in candelas.
     * @remarks With the housing `REFLECTOR`, a narrower cone concentrates the same luminous flux into a greater
     * luminous intensity.
     * @remarks An inner angle that is not smaller than the outer angle counts as equal to the outer angle.
     */
    get luminousIntensity() {
        const intensity = ONE_OVER_FOUR_PI * this.#luminousFlux;

        if (this.#housing === SpotLightHousing.ABSORBER) {
            return intensity;
        }

        const sinHalfInnerConeAngle = Math.sin(0.5 * Math.min(this.#innerConeAngle, this.#outerConeAngle));
        const sinHalfOuterConeAngle = Math.sin(0.5 * this.#outerConeAngle);

        const denominator =
            2 * sinHalfInnerConeAngle * sinHalfInnerConeAngle +
            sinHalfOuterConeAngle * sinHalfOuterConeAngle;

        return 3 * intensity / denominator;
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
     * The angle between the axis of this light source and the edge of the cone within which its light is at full
     * strength.
     *
     * @remarks The angle is in radians.
     */
    get innerConeAngle() {
        return this.#innerConeAngle;
    }

    /**
     * The angle between the axis of this light source and the edge of the cone beyond which it emits no light.
     *
     * @remarks The angle is in radians.
     */
    get outerConeAngle() {
        return this.#outerConeAngle;
    }

    /**
     * The housing that decides what becomes of the light of this light source outside its cone.
     */
    get housing() {
        return this.#housing;
    }

    /**
     * Sets this light source to the given luminous flux.
     *
     * @param luminousFlux - The total light that the lamp of the light source emits.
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
            throw new RangeError(`SpotLightSource.setRange: expected a positive range, received ${range}.`);
        }

        this.#range = range;

        return this;
    }

    /**
     * Sets this light source to the given inner cone angle.
     *
     * @param innerConeAngle - The angle between the axis and the edge of the cone of full strength.
     *
     * @throws RangeError if the given angle is not between zero and pi, inclusive.
     *
     * @remarks The angle is in radians.
     * @remarks An inner angle that is not smaller than the outer angle is accepted and gives the cone a hard edge.
     */
    setInnerConeAngle(innerConeAngle: number) {
        if (Number.isNaN(innerConeAngle) || innerConeAngle < 0 || innerConeAngle > Math.PI) {
            throw new RangeError(`SpotLightSource.setInnerConeAngle: expected an inner cone angle in [0, pi], received ${innerConeAngle}.`);
        }

        this.#innerConeAngle = innerConeAngle;

        return this;
    }

    /**
     * Sets this light source to the given outer cone angle.
     *
     * @param outerConeAngle - The angle between the axis and the edge of the cone beyond which no light is emitted.
     *
     * @throws RangeError if the given angle is not greater than zero and at most pi.
     *
     * @remarks The angle is in radians.
     * @remarks An outer angle that is not greater than the inner angle is accepted and gives the cone a hard edge.
     */
    setOuterConeAngle(outerConeAngle: number) {
        if (Number.isNaN(outerConeAngle) || outerConeAngle <= 0 || outerConeAngle > Math.PI) {
            throw new RangeError(`SpotLightSource.setOuterConeAngle: expected an outer cone angle in (0, pi], received ${outerConeAngle}.`);
        }

        this.#outerConeAngle = outerConeAngle;

        return this;
    }

    /**
     * Sets this light source to the given housing.
     *
     * @param housing - The housing to use.
     *
     * @throws RangeError if the given value is not a spot light housing.
     */
    setHousing(housing: SpotLightHousing) {
        if (SPOT_LIGHT_HOUSINGS.includes(housing) === false) {
            throw new RangeError(`SpotLightSource.setHousing: expected a spot light housing, received ${housing}.`);
        }

        this.#housing = housing;

        return this;
    }
}

function assertLuminousFlux(luminousFlux: number, caller: string) {
    if (Number.isFinite(luminousFlux) === false || luminousFlux < 0) {
        throw new RangeError(`SpotLightSource.${caller}: expected a non-negative and finite luminous flux, received ${luminousFlux}.`);
    }
}

export { SpotLightSource };
