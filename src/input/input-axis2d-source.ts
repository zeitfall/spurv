import type { Vector2 } from '../math/index.ts';

import { getLargestInputControlValue } from './input-control-values.ts';
import { setInputSourceDriver } from './input-source-drivers.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type {
    InputControlReader,
    InputAxis2DSourceScheme,
    InputSource,
} from './types.ts';

/**
 * A source that combines the controls of four roles into a two-dimensional vector.
 *
 * @remarks The value of a role is the largest value among its controls, and a negative value counts as zero.
 * @remarks Opposite roles cancel each other.
 * @remarks Two roles of different axes that act together yield a vector longer than 1, which
 * `InputVector2LimitLengthModifier` shortens.
 */
class InputAxis2DSource implements InputSource {
    #scheme: InputAxis2DSourceScheme;

    /**
     * Creates a two-dimensional axis source with the given scheme.
     *
     * @param scheme - The controls of each role.
     *
     * @remarks The source keeps a copy of the given scheme, so later changes to that object have no effect.
     */
    constructor(scheme: InputAxis2DSourceScheme) {
        this.#scheme = structuredClone(scheme);

        setInputSourceDriver(this, {
            copyValueTo: (controlReader, vector) => this.#copyValueTo(controlReader, vector),
        });
    }

    /**
     * The value type of this source, which is `VECTOR2`.
     */
    get valueType() {
        return InputActionValueType.VECTOR2;
    }

    #copyValueTo(controlReader: InputControlReader, vector: Vector2) {
        const leftValue = getLargestInputControlValue(controlReader, this.#scheme.left);
        const rightValue = getLargestInputControlValue(controlReader, this.#scheme.right);
        const upValue = getLargestInputControlValue(controlReader, this.#scheme.up);
        const downValue = getLargestInputControlValue(controlReader, this.#scheme.down);

        return vector.set(rightValue - leftValue, upValue - downValue);
    }
}

export { InputAxis2DSource };
