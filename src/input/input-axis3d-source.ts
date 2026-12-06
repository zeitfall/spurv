import type { Vector3 } from '../math/index.ts';

import { getLargestInputControlValue } from './input-control-values.ts';
import { setInputSourceDriver } from './input-source-drivers.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type {
    InputControlReader,
    InputAxis3DSourceScheme,
    InputSource,
} from './types.ts';

/**
 * A source that combines the controls of six roles into a three-dimensional vector.
 *
 * @remarks The value of a role is the largest value among its controls, and a negative value counts as zero.
 * @remarks Opposite roles cancel each other, and the value applies in the local space of a node without conversion.
 * @remarks Two roles of different axes that act together yield a vector longer than 1, which
 * `InputVector3LimitLengthModifier` shortens.
 */
class InputAxis3DSource implements InputSource {
    #scheme: InputAxis3DSourceScheme;

    /**
     * Creates a three-dimensional axis source with the given scheme.
     *
     * @param scheme - The controls of each role.
     *
     * @remarks The source keeps a copy of the given scheme, so later changes to that object have no effect.
     */
    constructor(scheme: InputAxis3DSourceScheme) {
        this.#scheme = structuredClone(scheme);

        setInputSourceDriver(this, {
            copyValueTo: (controlReader, vector) => this.#copyValueTo(controlReader, vector),
        });
    }

    /**
     * The value type of this source, which is `VECTOR3`.
     */
    get valueType() {
        return InputActionValueType.VECTOR3;
    }

    #copyValueTo(controlReader: InputControlReader, vector: Vector3) {
        const leftValue = getLargestInputControlValue(controlReader, this.#scheme.left);
        const rightValue = getLargestInputControlValue(controlReader, this.#scheme.right);
        const upValue = getLargestInputControlValue(controlReader, this.#scheme.up);
        const downValue = getLargestInputControlValue(controlReader, this.#scheme.down);
        const backwardValue = getLargestInputControlValue(controlReader, this.#scheme.backward);
        const forwardValue = getLargestInputControlValue(controlReader, this.#scheme.forward);

        return vector.set(rightValue - leftValue, upValue - downValue, backwardValue - forwardValue);
    }
}

export { InputAxis3DSource };
