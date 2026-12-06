/**
 * The types of devices that a reference to a control names.
 */
const InputDeviceType = Object.freeze({
    KEYBOARD: 'KEYBOARD',
    MOUSE: 'MOUSE',
});

type InputDeviceType = (typeof InputDeviceType)[keyof typeof InputDeviceType];

export { InputDeviceType };
