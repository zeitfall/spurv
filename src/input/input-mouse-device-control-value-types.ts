import { InputMouseDeviceControl } from './input-mouse-device-control.ts';
import { InputActionValueType } from './input-action-value-type.ts';

const INPUT_MOUSE_DEVICE_CONTROL_VALUE_TYPES = Object.freeze({
    [InputMouseDeviceControl.LEFT_BUTTON]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.RIGHT_BUTTON]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.MIDDLE_BUTTON]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.BACK_BUTTON]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.FORWARD_BUTTON]: InputActionValueType.NUMBER,

    [InputMouseDeviceControl.DELTA]: InputActionValueType.VECTOR2,
    [InputMouseDeviceControl.DELTA_X]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.DELTA_Y]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.DELTA_LEFT]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.DELTA_RIGHT]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.DELTA_UP]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.DELTA_DOWN]: InputActionValueType.NUMBER,

    [InputMouseDeviceControl.WHEEL]: InputActionValueType.VECTOR2,
    [InputMouseDeviceControl.WHEEL_X]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.WHEEL_Y]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.WHEEL_LEFT]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.WHEEL_RIGHT]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.WHEEL_UP]: InputActionValueType.NUMBER,
    [InputMouseDeviceControl.WHEEL_DOWN]: InputActionValueType.NUMBER,
});

function getInputMouseDeviceControlValueType<T extends InputMouseDeviceControl>(control: T) {
    return INPUT_MOUSE_DEVICE_CONTROL_VALUE_TYPES[control];
}

export { getInputMouseDeviceControlValueType };
