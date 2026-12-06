import type { InputSystem } from './input-system.ts';
import type { InputDevice } from './types.ts';

const inputDeviceSystems = new WeakMap<InputDevice, InputSystem>();

function getInputDeviceSystem(device: InputDevice) {
    return inputDeviceSystems.get(device) ?? null;
}

function setInputDeviceSystem(device: InputDevice, system: InputSystem) {
    inputDeviceSystems.set(device, system);
}

function deleteInputDeviceSystem(device: InputDevice) {
    inputDeviceSystems.delete(device);
}

export {
    getInputDeviceSystem,
    setInputDeviceSystem,
    deleteInputDeviceSystem,
};
