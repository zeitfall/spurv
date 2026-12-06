import { Vector2 } from '../math/index.ts';

import { setInputDeviceDriver } from './input-device-drivers.ts';
import { getInputDeviceSystem } from './input-device-systems.ts';
import { InputDeviceType } from './input-device-type.ts';
import { getInputMouseDeviceControlValueType } from './input-mouse-device-control-value-types.ts';
import { InputMouseDeviceControl } from './input-mouse-device-control.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type { InputDevice, InputDeviceRecord } from './types.ts';

const INPUT_MOUSE_DEVICE_BUTTON_CONTROLS = Object.freeze([
    InputMouseDeviceControl.LEFT_BUTTON,
    InputMouseDeviceControl.RIGHT_BUTTON,
    InputMouseDeviceControl.MIDDLE_BUTTON,
    InputMouseDeviceControl.BACK_BUTTON,
    InputMouseDeviceControl.FORWARD_BUTTON,
]);

const INPUT_MOUSE_DEVICE_BUTTON_BIT_MASKS = Object.freeze({
    [InputMouseDeviceControl.LEFT_BUTTON]: 1,
    [InputMouseDeviceControl.RIGHT_BUTTON]: 2,
    [InputMouseDeviceControl.MIDDLE_BUTTON]: 4,
    [InputMouseDeviceControl.BACK_BUTTON]: 8,
    [InputMouseDeviceControl.FORWARD_BUTTON]: 16,
});

const INPUT_MOUSE_DEVICE_AXIS_CONTROLS = Object.freeze([
    InputMouseDeviceControl.DELTA_X,
    InputMouseDeviceControl.DELTA_Y,
    InputMouseDeviceControl.WHEEL_X,
    InputMouseDeviceControl.WHEEL_Y,
]);

const INPUT_MOUSE_DEVICE_HALF_AXIS_BASES = Object.freeze({
    [InputMouseDeviceControl.DELTA_LEFT]: InputMouseDeviceControl.DELTA_X,
    [InputMouseDeviceControl.DELTA_RIGHT]: InputMouseDeviceControl.DELTA_X,
    [InputMouseDeviceControl.DELTA_UP]: InputMouseDeviceControl.DELTA_Y,
    [InputMouseDeviceControl.DELTA_DOWN]: InputMouseDeviceControl.DELTA_Y,
    [InputMouseDeviceControl.WHEEL_LEFT]: InputMouseDeviceControl.WHEEL_X,
    [InputMouseDeviceControl.WHEEL_RIGHT]: InputMouseDeviceControl.WHEEL_X,
    [InputMouseDeviceControl.WHEEL_UP]: InputMouseDeviceControl.WHEEL_Y,
    [InputMouseDeviceControl.WHEEL_DOWN]: InputMouseDeviceControl.WHEEL_Y,
});

const INPUT_MOUSE_DEVICE_HALF_AXIS_SIGNS = Object.freeze({
    [InputMouseDeviceControl.DELTA_LEFT]: -1,
    [InputMouseDeviceControl.DELTA_RIGHT]: 1,
    [InputMouseDeviceControl.DELTA_UP]: 1,
    [InputMouseDeviceControl.DELTA_DOWN]: -1,
    [InputMouseDeviceControl.WHEEL_LEFT]: -1,
    [InputMouseDeviceControl.WHEEL_RIGHT]: 1,
    [InputMouseDeviceControl.WHEEL_UP]: 1,
    [InputMouseDeviceControl.WHEEL_DOWN]: -1,
});

const INPUT_MOUSE_DEVICE_LINE_DELTA_SCALE = 32;
const INPUT_MOUSE_DEVICE_PAGE_DELTA_SCALE = 768;

/**
 * A mouse that supplies the state of its buttons, its motion, and its wheel to an input system.
 */
class InputMouseDevice implements InputDevice {
    #eventTarget: GlobalEventHandlers;
    #abortController: AbortController | null;

    #pressedButtons: Set<InputMouseDeviceControl>;
    #updatedButtons: Set<InputMouseDeviceControl>;

    #values: Map<InputMouseDeviceControl, number>;

    /**
     * Creates a mouse device with the given event target.
     *
     * @param eventTarget - The target whose mouse events the device listens to, such as a canvas.
     *
     * @remarks The device listens to the target only while a system holds it.
     * @remarks The device never requests pointer lock, and its controls behave the same with and without it.
     */
    constructor(eventTarget: GlobalEventHandlers) {
        this.#eventTarget = eventTarget;
        this.#abortController = null;

        this.#pressedButtons = new Set();
        this.#updatedButtons = new Set();

        this.#values = new Map();

        setInputDeviceDriver(this, {
            attach: () => this.#attach(),
            detach: () => this.#detach(),
            purge: () => this.#purge(),
            acceptRecord: (record) => this.#acceptRecord(record),
            getValue: (control) => this.#getValue(control),
            getValueMagnitude: (control) => this.#getValueMagnitude(control),
            copyValueTo: (control, vector) => this.#copyValueTo(control, vector),
        });
    }

    /**
     * The type of this device, which is `MOUSE`.
     */
    get type() {
        return InputDeviceType.MOUSE;
    }

    #attach() {
        this.#detach();

        const abortController = new AbortController();
        const eventListenerOptions = { signal: abortController.signal };

        this.#eventTarget.addEventListener(
            'mousedown',
            (event) => this.#handleMouseButtons(event),
            eventListenerOptions,
        );

        this.#eventTarget.addEventListener(
            'mouseup',
            (event) => this.#handleMouseButtons(event),
            eventListenerOptions,
        );

        this.#eventTarget.addEventListener(
            'mousemove',
            (event) => this.#handleMouseMove(event),
            eventListenerOptions,
        );

        this.#eventTarget.addEventListener(
            'wheel',
            (event) => this.#handleWheel(event),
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

        this.#pressedButtons.clear();
        this.#updatedButtons.clear();
        this.#values.clear();
    }

    #purge() {
        this.#updatedButtons.clear();

        for (const control of INPUT_MOUSE_DEVICE_AXIS_CONTROLS) {
            this.#values.delete(control);
        }
    }

    #handleMouseButtons(event: MouseEvent) {
        for (const button of INPUT_MOUSE_DEVICE_BUTTON_CONTROLS) {
            const buttonBitMask = INPUT_MOUSE_DEVICE_BUTTON_BIT_MASKS[button];
            const buttonIsPressed = (event.buttons & buttonBitMask) !== 0;
            const buttonWasPressed = this.#pressedButtons.has(button);

            if (buttonIsPressed === buttonWasPressed) {
                continue;
            }

            if (buttonIsPressed) {
                this.#pressedButtons.add(button);
                this.#enqueueRecord(button, 1, event.timeStamp);
            }
            else {
                this.#pressedButtons.delete(button);
                this.#enqueueRecord(button, 0, event.timeStamp);
            }
        }
    }

    #handleMouseMove(event: MouseEvent) {
        this.#handleMouseButtons(event);

        if (event.movementX !== 0) {
            this.#enqueueRecord(InputMouseDeviceControl.DELTA_X, event.movementX, event.timeStamp);
        }

        if (event.movementY !== 0) {
            this.#enqueueRecord(InputMouseDeviceControl.DELTA_Y, -event.movementY, event.timeStamp);
        }
    }

    #handleWheel(event: WheelEvent) {
        let deltaScale = 1;

        if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
            deltaScale = INPUT_MOUSE_DEVICE_LINE_DELTA_SCALE;
        }
        else if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
            deltaScale = INPUT_MOUSE_DEVICE_PAGE_DELTA_SCALE;
        }

        if (event.deltaX !== 0) {
            this.#enqueueRecord(InputMouseDeviceControl.WHEEL_X, deltaScale * event.deltaX, event.timeStamp);
        }

        if (event.deltaY !== 0) {
            this.#enqueueRecord(InputMouseDeviceControl.WHEEL_Y, -deltaScale * event.deltaY, event.timeStamp);
        }
    }

    #handleBlur(event: FocusEvent) {
        for (const button of this.#pressedButtons) {
            this.#enqueueRecord(button, 0, event.timeStamp);
        }

        this.#pressedButtons.clear();
    }

    #acceptRecord(record: InputDeviceRecord<typeof InputDeviceType.MOUSE>) {
        // @ts-expect-error TS2345: The array holds only the axes, and the argument is any control of the mouse.
        if (INPUT_MOUSE_DEVICE_AXIS_CONTROLS.includes(record.control)) {
            const currentValue = this.#values.get(record.control) ?? 0;

            this.#values.set(record.control, currentValue + record.value);

            return true;
        }

        if (this.#updatedButtons.has(record.control)) {
            return false;
        }

        this.#updatedButtons.add(record.control);

        if (record.value === 1) {
            this.#values.set(record.control, record.value);
        }
        else {
            this.#values.delete(record.control);
        }

        return true;
    }

    #enqueueRecord(control: InputMouseDeviceControl, value: number, eventTimeStamp: number) {
        const deviceSystem = getInputDeviceSystem(this);

        if (deviceSystem === null) {
            throw new Error('InputMouseDevice.#enqueueRecord: expected a device that a system holds, received a device that no system holds.');
        }

        deviceSystem.enqueueDeviceRecord({
            device: this,
            control,
            value,
            time: eventTimeStamp / 1000,
        });
    }

    #getValue(control: InputMouseDeviceControl) {
        // @ts-expect-error TS7053: The object holds only the half-axes, and the key is any control of the mouse.
        const halfAxisBase = INPUT_MOUSE_DEVICE_HALF_AXIS_BASES[control] ?? null;

        if (halfAxisBase === null) {
            return this.#values.get(control) ?? 0;
        }

        const halfAxisBaseValue = this.#values.get(halfAxisBase) ?? 0;

        // @ts-expect-error TS7053: The object holds only the half-axes, and the key is any control of the mouse.
        const halfAxisSign = INPUT_MOUSE_DEVICE_HALF_AXIS_SIGNS[control];

        return Math.max(0, halfAxisSign * halfAxisBaseValue);
    }

    #getValueMagnitude(control: InputMouseDeviceControl) {
        const controlValueType = getInputMouseDeviceControlValueType(control);

        if (controlValueType === InputActionValueType.VECTOR2) {
            return this.#copyValueTo(control, _vector2A).length;
        }

        return Math.abs(this.#getValue(control));
    }

    #copyValueTo(control: InputMouseDeviceControl, vector: Vector2) {
        if (control === InputMouseDeviceControl.DELTA) {
            const deltaX = this.#values.get(InputMouseDeviceControl.DELTA_X) ?? 0;
            const deltaY = this.#values.get(InputMouseDeviceControl.DELTA_Y) ?? 0;

            return vector.set(deltaX, deltaY);
        }

        if (control === InputMouseDeviceControl.WHEEL) {
            const wheelX = this.#values.get(InputMouseDeviceControl.WHEEL_X) ?? 0;
            const wheelY = this.#values.get(InputMouseDeviceControl.WHEEL_Y) ?? 0;

            return vector.set(wheelX, wheelY);
        }

        return vector.set(0, 0);
    }
}

const _vector2A = new Vector2();

export { InputMouseDevice };
