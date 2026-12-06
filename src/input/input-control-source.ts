import type { Vector2 } from '../math/index.ts';

import { InputDeviceType } from './input-device-type.ts';
import { getInputMouseDeviceControlValueType } from './input-mouse-device-control-value-types.ts';
import { setInputSourceDriver } from './input-source-drivers.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type { InputControlReader, InputControlReference, InputSource } from './types.ts';

type InputControlSourceValueType<T extends InputControlReference> =
    T extends InputControlReference<typeof InputDeviceType.MOUSE>
        ? ReturnType<typeof getInputMouseDeviceControlValueType<T['control']>>
        : typeof InputActionValueType.NUMBER;

/**
 * A source that reads the value of one control.
 *
 * @typeParam T - The type of the reference to the control.
 */
class InputControlSource<T extends InputControlReference = InputControlReference> implements InputSource {
    #controlReference: T;
    #valueType;

    /**
     * Creates a control source with the given reference to a control.
     *
     * @param controlReference - The reference to the control to read.
     *
     * @remarks The source keeps a copy of the given reference, so later changes to that object have no effect.
     */
    constructor(controlReference: T) {
        let valueType: InputActionValueType = InputActionValueType.NUMBER;

        if (controlReference.deviceType === InputDeviceType.MOUSE) {
            valueType = getInputMouseDeviceControlValueType(controlReference.control);
        }

        this.#controlReference = { ...controlReference };
        this.#valueType = valueType as InputControlSourceValueType<T>;

        setInputSourceDriver(this, {
            getValue: (controlReader) => this.#getValue(controlReader),
            copyValueTo: (controlReader, vector) => this.#copyValueTo(controlReader, vector),
        });
    }

    /**
     * The value type of this source, which is `VECTOR2` for `DELTA` and `WHEEL` of a mouse and `NUMBER` for every
     * other control.
     */
    get valueType() {
        return this.#valueType;
    }

    #getValue(controlReader: InputControlReader) {
        return controlReader.getValue(this.#controlReference);
    }

    #copyValueTo(controlReader: InputControlReader, vector: Vector2) {
        return controlReader.copyValueTo(this.#controlReference, vector);
    }
}

export { InputControlSource };
