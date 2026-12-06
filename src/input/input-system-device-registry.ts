import { Vector2 } from '../math/index.ts';

import { getInputDeviceDriver } from './input-device-drivers.ts';

import type { InputDeviceType } from './input-device-type.ts';

import type {
    InputDevice,
    InputDeviceDriver,
    InputDeviceRecord,
    InputControlReference,
} from './types.ts';

class InputSystemDeviceRegistry {
    #deviceDrivers: Map<InputDevice, InputDeviceDriver>;
    #deviceRecordQueue: InputDeviceRecord[];

    constructor() {
        this.#deviceDrivers = new Map();
        this.#deviceRecordQueue = [];
    }

    // Devices ----------------------------------------------------------------

    addDevice(device: InputDevice) {
        const deviceDriver = getInputDeviceDriver(device);

        if (deviceDriver === null) {
            throw new TypeError('InputSystemDeviceRegistry.addDevice: expected a device of the library, received an object without a driver.');
        }

        this.#deviceDrivers.set(device, deviceDriver);
        deviceDriver.attach();
    }

    removeDevice(device: InputDevice) {
        const deviceDriver = this.#deviceDrivers.get(device) ?? null;

        if (deviceDriver === null) {
            throw new RangeError('InputSystemDeviceRegistry.removeDevice: expected a device of this registry, received a device that this registry does not hold.');
        }

        this.#deviceDrivers.delete(device);
        deviceDriver.detach();

        this.#deviceRecordQueue = this.#deviceRecordQueue.filter((record) => record.device !== device);
    }

    devices() {
        return this.#deviceDrivers.keys();
    }

    enqueueDeviceRecord<T extends InputDeviceType>(record: InputDeviceRecord<T>) {
        if (this.#deviceDrivers.has(record.device) === false) {
            throw new RangeError('InputSystemDeviceRegistry.enqueueDeviceRecord: expected a record of a device of this registry, received a record of a device that this registry does not hold.');
        }

        this.#deviceRecordQueue.push(record);
    }

    // Controls ---------------------------------------------------------------

    getControlValue(controlReference: InputControlReference) {
        let value = 0;

        for (const [device, deviceDriver] of this.#deviceDrivers) {
            if (controlReference.deviceType !== device.type) {
                continue;
            }

            const deviceValue = deviceDriver.getValue(controlReference.control);

            if (Math.abs(value) < Math.abs(deviceValue)) {
                value = deviceValue;
            }
        }

        return value;
    }

    getControlValueMagnitude(controlReference: InputControlReference) {
        let valueMagnitude = 0;

        for (const [device, deviceDriver] of this.#deviceDrivers) {
            if (controlReference.deviceType !== device.type) {
                continue;
            }

            const deviceValueMagnitude = deviceDriver.getValueMagnitude(controlReference.control);

            if (valueMagnitude < deviceValueMagnitude) {
                valueMagnitude = deviceValueMagnitude;
            }
        }

        return valueMagnitude;
    }

    copyControlValueTo(controlReference: InputControlReference, vector: Vector2) {
        vector.set(0, 0);

        for (const [device, deviceDriver] of this.#deviceDrivers) {
            if (controlReference.deviceType !== device.type) {
                continue;
            }

            deviceDriver.copyValueTo(controlReference.control, _vector2A);

            if (vector.lengthSquared < _vector2A.lengthSquared) {
                vector.copy(_vector2A);
            }
        }

        return vector;
    }

    // Lifecycle --------------------------------------------------------------

    update() {
        this.#prepareDevicesForUpdate();
        this.#applyDeviceRecords();
    }

    // Private ----------------------------------------------------------------

    #prepareDevicesForUpdate() {
        for (const deviceDriver of this.#deviceDrivers.values()) {
            deviceDriver.purge();
        }
    }

    #applyDeviceRecords() {
        let declinedRecordCount = 0;

        for (const record of this.#deviceRecordQueue) {
            const deviceDriver = this.#deviceDrivers.get(record.device) ?? null;

            if (deviceDriver === null) {
                continue;
            }

            const recordIsAccepted = deviceDriver.acceptRecord(record);

            if (recordIsAccepted === false) {
                this.#deviceRecordQueue[declinedRecordCount++] = record;
            }
        }

        this.#deviceRecordQueue.length = declinedRecordCount;
    }
}

const _vector2A = new Vector2();

export { InputSystemDeviceRegistry };
