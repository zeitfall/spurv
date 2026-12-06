import { getLargestInputControlValue } from './input-control-values.ts';
import { setInputSourceDriver } from './input-source-drivers.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type {
    InputControlReader,
    InputAxis1DSourceScheme,
    InputSource,
} from './types.ts';

/**
 * A source that combines the controls of two opposite roles into a number.
 *
 * @remarks The value of a role is the largest value among its controls, and a negative value counts as zero.
 * @remarks Opposite roles cancel each other.
 */
class InputAxis1DSource implements InputSource {
    #scheme: InputAxis1DSourceScheme;

    /**
     * Creates a one-dimensional axis source with the given scheme.
     *
     * @param scheme - The controls of each role.
     *
     * @remarks The source keeps a copy of the given scheme, so later changes to that object have no effect.
     */
    constructor(scheme: InputAxis1DSourceScheme) {
        this.#scheme = structuredClone(scheme);

        setInputSourceDriver(this, {
            getValue: (controlReader) => this.#getValue(controlReader),
        });
    }

    /**
     * The value type of this source, which is `NUMBER`.
     */
    get valueType() {
        return InputActionValueType.NUMBER;
    }

    #getValue(controlReader: InputControlReader) {
        const negativeValue = getLargestInputControlValue(controlReader, this.#scheme.negative);
        const positiveValue = getLargestInputControlValue(controlReader, this.#scheme.positive);

        return positiveValue - negativeValue;
    }
}

export { InputAxis1DSource };
