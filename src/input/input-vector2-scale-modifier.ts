import { Vector2 } from '../math/index.ts';

import { InputActionValueType } from './input-action-value-type.ts';

import type { InputModifier } from './types.ts';

/**
 * A modifier that multiplies each component of a two-dimensional vector by a factor of its own.
 *
 * @remarks A negative factor inverts the direction of the value along its axis.
 */
class InputVector2ScaleModifier implements InputModifier<typeof InputActionValueType.VECTOR2> {
    #factor: Vector2;

    /**
     * Creates a two-dimensional vector scale modifier with the given factors.
     *
     * @param factorX - The factor of the X component.
     * @param factorY - The factor of the Y component.
     *
     * @throws RangeError if a given factor is not finite.
     */
    constructor(factorX: number, factorY: number) {
        if (Number.isFinite(factorX) === false) {
            throw new RangeError(`InputVector2ScaleModifier.constructor: expected a finite factor along the X axis, received ${factorX}.`);
        }

        if (Number.isFinite(factorY) === false) {
            throw new RangeError(`InputVector2ScaleModifier.constructor: expected a finite factor along the Y axis, received ${factorY}.`);
        }

        this.#factor = new Vector2(factorX, factorY);
    }

    /**
     * The value type of this modifier, which is `VECTOR2`.
     */
    get valueType() {
        return InputActionValueType.VECTOR2;
    }

    /**
     * The factors by which this modifier multiplies the X and Y components of a vector.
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
    apply(vector: Vector2) {
        return vector.multiply(this.#factor);
    }
}

export { InputVector2ScaleModifier };
