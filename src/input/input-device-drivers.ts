import type { InputDeviceType } from './input-device-type.ts';
import type { InputDevice, InputDeviceDriver } from './types.ts';

const inputDeviceDrivers = new WeakMap<InputDevice, InputDeviceDriver>();

function getInputDeviceDriver<T extends InputDeviceType>(device: InputDevice<T>) {
    return inputDeviceDrivers.get(device) ?? null;
}

function setInputDeviceDriver<T extends InputDeviceType>(
    device: InputDevice<T>,
    driver: InputDeviceDriver<T>,
) {
    inputDeviceDrivers.set(device, driver);
}

export { getInputDeviceDriver, setInputDeviceDriver };
