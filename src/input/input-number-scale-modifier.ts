import { InputActionValueType } from './input-action-value-type.ts';

import type { InputModifier } from './types.ts';

/**
 * A modifier that multiplies a number by a factor.
 *
 * @remarks A negative factor inverts the direction of the value.
 */
class InputNumberScaleModifier implements InputModifier<typeof InputActionValueType.NUMBER> {
    #factor: number;

    /**
     * Creates a number scale modifier with the given factor.
     *
     * @param factor - The factor by which to multiply.
     *
     * @throws RangeError if the given factor is not finite.
     */
    constructor(factor: number) {
        assertFactor(factor, 'constructor');

        this.#factor = factor;
    }

    /**
     * The value type of this modifier, which is `NUMBER`.
     */
    get valueType() {
        return InputActionValueType.NUMBER;
    }

    /**
     * The factor by which this modifier multiplies a number.
     */
    get factor() {
        return this.#factor;
    }

    /**
     * Sets this modifier to the given factor.
     *
     * @param factor - The factor by which to multiply.
     *
     * @throws RangeError if the given factor is not finite.
     */
    setFactor(factor: number) {
        assertFactor(factor, 'setFactor');

        this.#factor = factor;

        return this;
    }

    /**
     * Applies the factor of this modifier to the given number.
     *
     * @param value - The number to scale.
     *
     * @returns The scaled number.
     */
    apply(value: number) {
        return value * this.#factor;
    }
}

function assertFactor(factor: number, caller: string) {
    if (Number.isFinite(factor) === false) {
        throw new RangeError(`InputNumberScaleModifier.${caller}: expected a finite factor, received ${factor}.`);
    }
}

export { InputNumberScaleModifier };
