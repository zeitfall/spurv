import type { Vector2 } from '../math/index.ts';

import { setInputDeviceDriver } from './input-device-drivers.ts';
import { getInputDeviceSystem } from './input-device-systems.ts';
import { InputDeviceType } from './input-device-type.ts';

import type { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import type { InputDevice, InputDeviceRecord } from './types.ts';

/**
 * A keyboard that supplies the state of its keys to an input system.
 */
class InputKeyboardDevice implements InputDevice {
    #eventTarget: GlobalEventHandlers;
    #abortController: AbortController | null;

    #pressedKeys: Set<InputKeyboardDeviceKey>;
    #updatedKeys: Set<InputKeyboardDeviceKey>;

    #values: Map<InputKeyboardDeviceKey, number>;

    /**
     * Creates a keyboard device with the given event target.
     *
     * @param eventTarget - The target whose keyboard events the device listens to, such as the window.
     *
     * @remarks The device listens to the target only while a system holds it.
     * @remarks The keys that are held when the target loses focus are released.
     */
    constructor(eventTarget: GlobalEventHandlers) {
        this.#eventTarget = eventTarget;
        this.#abortController = null;

        this.#pressedKeys = new Set();
        this.#updatedKeys = new Set();

        this.#values = new Map();

        setInputDeviceDriver(this, {
            attach: () => this.#attach(),
            detach: () => this.#detach(),
            purge: () => this.#purge(),
            acceptRecord: (record) => this.#acceptRecord(record),
            getValue: (key) => this.#getValue(key),
            getValueMagnitude: (key) => this.#getValue(key),
            copyValueTo: (key, vector) => this.#copyValueTo(key, vector),
        });
    }

    /**
     * The type of this device, which is `KEYBOARD`.
     */
    get type() {
        return InputDeviceType.KEYBOARD;
    }

    #attach() {
        this.#detach();

        const abortController = new AbortController();
        const eventListenerOptions = { signal: abortController.signal };

        this.#eventTarget.addEventListener(
            'keydown',
            (event) => this.#handleKeyDown(event),
            eventListenerOptions,
        );

        this.#eventTarget.addEventListener(
            'keyup',
            (event) => this.#handleKeyUp(event),
            eventListenerOptions,
        );

        this.#eventTarget.addEventListener(
            'blur',
            (event) => this.#handleBlur(event),
            eventListenerOptions,
        );

        this.#abortController = abortController;
    }

    #detach() {
        if (this.#abortController !== null) {
            this.#abortController.abort();
        }

        this.#abortController = null;

        this.#pressedKeys.clear();
        this.#updatedKeys.clear();
        this.#values.clear();
    }

    #purge() {
        this.#updatedKeys.clear();
    }

    #handleKeyDown(event: KeyboardEvent) {
        if (event.repeat) {
            return;
        }

        const key = event.code as InputKeyboardDeviceKey;

        this.#pressedKeys.add(key);
        this.#enqueueRecord(key, 1, event.timeStamp);
    }

    #handleKeyUp(event: KeyboardEvent) {
        const key = event.code as InputKeyboardDeviceKey;

        this.#pressedKeys.delete(key);
        this.#enqueueRecord(key, 0, event.timeStamp);
    }

    #handleBlur(event: FocusEvent) {
        for (const key of this.#pressedKeys) {
            this.#enqueueRecord(key, 0, event.timeStamp);
        }

        this.#pressedKeys.clear();
    }

    #acceptRecord(record: InputDeviceRecord<typeof InputDeviceType.KEYBOARD>) {
        if (this.#updatedKeys.has(record.control)) {
            return false;
        }

        this.#updatedKeys.add(record.control);

        if (record.value === 1) {
            this.#values.set(record.control, record.value);
        }
        else {
            this.#values.delete(record.control);
        }

        return true;
    }

    #enqueueRecord(key: InputKeyboardDeviceKey, value: number, eventTimeStamp: number) {
        const deviceSystem = getInputDeviceSystem(this);

        if (deviceSystem === null) {
            throw new Error('InputKeyboardDevice.#enqueueRecord: expected a device that a system holds, received a device that no system holds.');
        }

        deviceSystem.enqueueDeviceRecord({
            device: this,
            control: key,
            value,
            time: eventTimeStamp / 1000,
        });
    }

    #getValue(key: InputKeyboardDeviceKey) {
        return this.#values.get(key) ?? 0;
    }

    #copyValueTo(_key: InputKeyboardDeviceKey, vector: Vector2) {
        return vector.set(0, 0);
    }
}

export { InputKeyboardDevice };
