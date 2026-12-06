import { InputActionValueType } from './input-action-value-type.ts';
import { InputBooleanActionState } from './input-boolean-action-state.ts';
import { InputNumberActionState } from './input-number-action-state.ts';
import { InputVector2ActionState } from './input-vector2-action-state.ts';
import { InputVector3ActionState } from './input-vector3-action-state.ts';

import type { InputActionState } from './types.ts';

const INPUT_ACTION_STATE_CONSTRUCTORS = Object.freeze({
    [InputActionValueType.BOOLEAN]: InputBooleanActionState,
    [InputActionValueType.NUMBER]: InputNumberActionState,
    [InputActionValueType.VECTOR2]: InputVector2ActionState,
    [InputActionValueType.VECTOR3]: InputVector3ActionState,
});

function createInputActionState<T extends InputActionValueType>(valueType: T) {
    const actionStateConstructor = INPUT_ACTION_STATE_CONSTRUCTORS[valueType];

    return new actionStateConstructor() as InputActionState<T>;
}

export { createInputActionState };
