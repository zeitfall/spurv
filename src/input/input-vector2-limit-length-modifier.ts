import type { Vector2 } from '../math/index.ts';

import { InputActionValueType } from './input-action-value-type.ts';

import type { InputModifier } from './types.ts';

/**
 * A modifier that shortens a two-dimensional vector that is longer than a maximum length.
 */
class InputVector2LimitLengthModifier implements InputModifier<typeof InputActionValueType.VECTOR2> {
    #maxLength: number;

    /**
     * Creates a two-dimensional vector limit length modifier with the given maximum length.
     *
     * @param maxLength - The greatest length of a resulting vector.
     *
     * @throws RangeError if the given maximum length is negative or not finite.
     */
    constructor(maxLength: number) {
        assertMaxLength(maxLength, 'constructor');

        this.#maxLength = maxLength;
    }

    /**
     * The value type of this modifier, which is `VECTOR2`.
     */
    get valueType() {
        return InputActionValueType.VECTOR2;
    }

    /**
     * The greatest length of a vector that this modifier yields.
     */
    get maxLength() {
        return this.#maxLength;
    }

    /**
     * Sets this modifier to the given maximum length.
     *
     * @param maxLength - The greatest length of a resulting vector.
     *
     * @throws RangeError if the given maximum length is negative or not finite.
     */
    setMaxLength(maxLength: number) {
        assertMaxLength(maxLength, 'setMaxLength');

        this.#maxLength = maxLength;

        return this;
    }

    /**
     * Applies the maximum length of this modifier to the given vector.
     *
     * @param vector - The vector to shorten.
     *
     * @returns The given vector.
     *
     * @remarks The given vector is changed in place.
     */
    apply(vector: Vector2) {
        if (vector.lengthSquared <= this.#maxLength * this.#maxLength) {
            return vector;
        }

        return vector.scale(this.#maxLength / vector.length);
    }
}

function assertMaxLength(maxLength: number, caller: string) {
    if (maxLength < 0 || Number.isFinite(maxLength) === false) {
        throw new RangeError(`InputVector2LimitLengthModifier.${caller}: expected a non-negative and finite maximum length, received ${maxLength}.`);
    }
}

export { InputVector2LimitLengthModifier };
