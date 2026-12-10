import { InputSystemEvaluator } from './input-system-evaluator.ts';
import { InputSystemDeviceRegistry } from './input-system-device-registry.ts';

import {
    getInputDeviceSystem,
    setInputDeviceSystem,
    deleteInputDeviceSystem,
} from './input-device-systems.ts';

import { InputSystemControlArbiter } from './input-system-control-arbiter.ts';
import { InputSystemMappingContextRegistry } from './input-system-mapping-context-registry.ts';

import type { InputDeviceType } from './input-device-type.ts';
import type { InputMappingContext } from './input-mapping-context.ts';
import type { InputAction } from './input-action.ts';
import type { InputActionValueType } from './input-action-value-type.ts';
import type { InputDevice, InputDeviceRecord } from './types.ts';

/**
 * An input system that turns the input of its devices into the states of actions through mapping contexts.
 */
class InputSystem {
    #deviceRegistry: InputSystemDeviceRegistry;
    #mappingContextRegistry: InputSystemMappingContextRegistry;
    #controlArbiter: InputSystemControlArbiter;
    #evaluator: InputSystemEvaluator;

    /**
     * Creates an input system without devices and mapping contexts.
     */
    constructor() {
        this.#deviceRegistry = new InputSystemDeviceRegistry();
        this.#mappingContextRegistry = new InputSystemMappingContextRegistry();
        this.#controlArbiter = new InputSystemControlArbiter(this.#deviceRegistry, this.#mappingContextRegistry);
        this.#evaluator = new InputSystemEvaluator(this.#mappingContextRegistry, this.#controlArbiter);
    }

    // Devices ----------------------------------------------------------------

    /**
     * Appends the given device to the devices of this system.
     *
     * @param device - The device to append.
     *
     * @throws TypeError if the given device is not an instance of a device class of the library.
     * @throws RangeError if this system or another system already holds the given device.
     */
    addDevice(device: InputDevice) {
        const deviceSystem = getInputDeviceSystem(device);

        if (deviceSystem !== null) {
            throw new RangeError('InputSystem.addDevice: expected a device that no system holds, received a device that a system holds.');
        }

        this.#deviceRegistry.addDevice(device);
        setInputDeviceSystem(device, this);

        return this;
    }

    /**
     * Removes the given device from the devices of this system.
     *
     * @param device - The device to remove.
     *
     * @throws RangeError if this system does not hold the given device.
     */
    removeDevice(device: InputDevice) {
        const deviceSystem = getInputDeviceSystem(device);

        if (deviceSystem !== this) {
            throw new RangeError('InputSystem.removeDevice: expected a device of this system, received a device that this system does not hold.');
        }

        deleteInputDeviceSystem(device);
        this.#deviceRegistry.removeDevice(device);

        return this;
    }

    /**
     * Appends the given record to the queue of this system.
     *
     * @typeParam T - The type of the device of the record.
     *
     * @param record - The record to append.
     *
     * @throws RangeError if this system does not hold the device of the given record.
     *
     * @remarks A record simulates input of a device of this system, such as in a test or from an on-screen joystick.
     * @remarks The record takes effect at the next update.
     */
    enqueueDeviceRecord<T extends InputDeviceType>(record: InputDeviceRecord<T>) {
        this.#deviceRegistry.enqueueDeviceRecord(record);

        return this;
    }

    // Mapping contexts -------------------------------------------------------

    /**
     * Appends the given mapping context to this system with the given priority.
     *
     * @param priority - The priority of the context, where a larger number denotes a higher priority.
     * @param context - The context to append.
     *
     * @throws RangeError if the given priority is not an integer, or if this system already holds the given context.
     *
     * @remarks A control that is held when the context is appended reaches the context only after its release.
     * @remarks A control that a mapping of the context uses is withheld from the contexts of a lower priority until
     * its release, but not from the contexts of equal priority.
     */
    addMappingContext(priority: number, context: InputMappingContext) {
        this.#mappingContextRegistry.addMappingContext(priority, context);
        this.#evaluator.excludeMappingContextControls(context);

        return this;
    }

    /**
     * Removes the given mapping context from this system.
     *
     * @param context - The context to remove.
     *
     * @throws RangeError if this system does not hold the given context.
     *
     * @remarks A control that the context withholds stays withheld from the contexts of a lower priority until its
     * release.
     */
    removeMappingContext(context: InputMappingContext) {
        this.#mappingContextRegistry.removeMappingContext(context);

        return this;
    }

    // Actions ----------------------------------------------------------------

    /**
     * Looks up the state of the given action in this system.
     *
     * @typeParam T - The value type of the action.
     *
     * @param action - The action whose state to look up.
     *
     * @returns The state of the given action.
     *
     * @remarks Every call returns the same state object, which each update changes, so the state can be looked up
     * once and read in every frame.
     */
    getActionState<T extends InputActionValueType>(action: InputAction<T>) {
        return this.#evaluator.getActionState(action);
    }

    // Lifecycle --------------------------------------------------------------

    /**
     * Updates the action states of this system from the input received since the previous update.
     *
     * @remarks One call per frame is required, before any code that reads an action state.
     * @remarks A key or a button that is pressed and released between two updates is held during one update and
     * released during the next.
     */
    update() {
        this.#deviceRegistry.update();
        this.#controlArbiter.releaseClaimedControls();
        this.#evaluator.update();
    }

    /**
     * Destroys this system and removes its devices.
     *
     * @remarks The devices stop listening to their event targets, so this system leaves no event listener behind.
     */
    destroy() {
        for (const device of this.#deviceRegistry.devices()) {
            this.removeDevice(device);
        }
    }
}

export { InputSystem };
