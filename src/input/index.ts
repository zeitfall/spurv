export { InputSystem } from './input-system.ts';

export { InputKeyboardDevice } from './input-keyboard-device.ts';
export { InputMouseDevice } from './input-mouse-device.ts';

export { InputDeviceType } from './input-device-type.ts';
export { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';

export { InputMouseDeviceControl } from './input-mouse-device-control.ts';

export { InputAxis1DSource } from './input-axis1d-source.ts';
export { InputAxis2DSource } from './input-axis2d-source.ts';
export { InputAxis3DSource } from './input-axis3d-source.ts';
export { InputControlSource } from './input-control-source.ts';

export { InputNumberScaleModifier } from './input-number-scale-modifier.ts';
export { InputVector2LimitLengthModifier } from './input-vector2-limit-length-modifier.ts';
export { InputVector2ScaleModifier } from './input-vector2-scale-modifier.ts';
export { InputVector3LimitLengthModifier } from './input-vector3-limit-length-modifier.ts';
export { InputVector3ScaleModifier } from './input-vector3-scale-modifier.ts';

export { InputChordTrigger } from './input-chord-trigger.ts';
export { InputDownTrigger } from './input-down-trigger.ts';
export { InputPressedTrigger } from './input-pressed-trigger.ts';

export { InputTriggerType } from './input-trigger-type.ts';

export { InputMappingContext } from './input-mapping-context.ts';
export { InputMapping } from './input-mapping.ts';

export { InputAction } from './input-action.ts';

export { InputActionPhase } from './input-action-phase.ts';
export { InputActionValueType } from './input-action-value-type.ts';

export { InputBooleanActionState } from './input-boolean-action-state.ts';
export { InputNumberActionState } from './input-number-action-state.ts';
export { InputVector2ActionState } from './input-vector2-action-state.ts';
export { InputVector3ActionState } from './input-vector3-action-state.ts';

export type {
    InputDevice,
    InputDeviceRecord,
    InputControlReference,
    InputAxis1DSourceScheme,
    InputAxis2DSourceScheme,
    InputAxis3DSourceScheme,
    InputSource,
    InputModifier,
    InputTrigger,
    InputMappingSource,
    InputActionState,
} from './types.ts';
