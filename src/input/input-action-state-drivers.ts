import type { InputActionValueType } from './input-action-value-type.ts';
import type { InputActionState, InputActionStateDriver } from './types.ts';

const inputActionStateDrivers = new WeakMap<InputActionState, InputActionStateDriver>();

function getInputActionStateDriver<T extends InputActionValueType>(state: InputActionState<T>) {
    return inputActionStateDrivers.get(state) as InputActionStateDriver<T>;
}

function setInputActionStateDriver<T extends InputActionValueType>(
    state: InputActionState<T>,
    driver: InputActionStateDriver<T>,
) {
    inputActionStateDrivers.set(state, driver);
}

export { getInputActionStateDriver, setInputActionStateDriver };
