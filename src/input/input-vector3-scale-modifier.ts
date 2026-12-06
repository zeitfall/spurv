import { Vector3 } from '../math/index.ts';

import { InputActionValueType } from './input-action-value-type.ts';

import type { InputModifier } from './types.ts';

/**
 * A modifier that multiplies each component of a three-dimensional vector by a factor of its own.
 *
 * @remarks A negative factor inverts the direction of the value along its axis.
 */
class InputVector3ScaleModifier implements InputModifier<typeof InputActionValueType.VECTOR3> {
    #factor: Vector3;

    /**
     * Creates a three-dimensional vector scale modifier with the given factors.
     *
     * @param factorX - The factor of the X component.
     * @param factorY - The factor of the Y component.
     * @param factorZ - The factor of the Z component.
     *
     * @throws RangeError if a given factor is not finite.
     */
    constructor(factorX: number, factorY: number, factorZ: number) {
        if (Number.isFinite(factorX) === false) {
            throw new RangeError(`InputVector3ScaleModifier.constructor: expected a finite factor along the X axis, received ${factorX}.`);
        }

        if (Number.isFinite(factorY) === false) {
            throw new RangeError(`InputVector3ScaleModifier.constructor: expected a finite factor along the Y axis, received ${factorY}.`);
        }

        if (Number.isFinite(factorZ) === false) {
            throw new RangeError(`InputVector3ScaleModifier.constructor: expected a finite factor along the Z axis, received ${factorZ}.`);
        }

        this.#factor = new Vector3(factorX, factorY, factorZ);
    }

    /**
     * The value type of this modifier, which is `VECTOR3`.
     */
    get valueType() {
        return InputActionValueType.VECTOR3;
    }

    /**
     * The factors by which this modifier multiplies the X, Y, and Z components of a vector.
     *
     * @remarks Changes take effect at the next call of `apply`.
     */
    get factor() {
        return this.#factor;
    }

    /**
     * Applies the factors of this modifier to the given vector.
     *
     * @param vector - The vector to scale.
     *
     * @returns The given vector.
     *
     * @remarks The given vector is changed in place.
     */
    apply(vector: Vector3) {
        return vector.multiply(this.#factor);
    }
}

export { InputVector3ScaleModifier };
