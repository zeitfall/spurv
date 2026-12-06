import { hasInputTriggerDriver } from './input-trigger-drivers.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type { InputModifierValueType, InputModifier, InputTrigger } from './types.ts';

type InputActionModifierValueType<T extends InputActionValueType> = Extract<T, InputModifierValueType>;

/**
 * An intent of the user, such as a jump or a movement, that declares the type of its value and refers to no device.
 *
 * @typeParam T - The value type of the action.
 *
 * @remarks The phase and the value of the action are read from `InputSystem.getActionState`.
 * @remarks When several mappings are triggered at once, the action takes the value that is farthest from zero.
 */
class InputAction<T extends InputActionValueType = InputActionValueType> {
    #valueType: T;

    #modifiers: InputModifier<InputActionModifierValueType<T>>[];
    #triggers: Set<InputTrigger>;

    /**
     * Creates an action with the given value type.
     *
     * @param valueType - The type of the value of the action.
     */
    constructor(valueType: T) {
        this.#valueType = valueType;

        this.#modifiers = [];
        this.#triggers = new Set();
    }

    /**
     * The type of the value of this action.
     */
    get valueType() {
        return this.#valueType;
    }

    /**
     * Appends the given modifier to the modifiers of this action.
     *
     * @param modifier - The modifier to append.
     *
     * @throws TypeError if this action has the value type `BOOLEAN`, or if the value type of the given modifier
     * differs from the value type of this action.
     *
     * @remarks The modifiers apply in the order of their appending.
     * @remarks A modifier can be appended several times.
     */
    addModifier(modifier: InputModifier<InputActionModifierValueType<T>>) {
        if (this.#valueType === InputActionValueType.BOOLEAN) {
            throw new TypeError(`InputAction.addModifier: expected no modifier for an action of the value type BOOLEAN, received a modifier of the value type ${modifier.valueType}.`);
        }

        if (modifier.valueType !== this.#valueType) {
            throw new TypeError(`InputAction.addModifier: expected a modifier of the value type ${this.#valueType}, received a modifier of the value type ${modifier.valueType}.`);
        }

        this.#modifiers.push(modifier);

        return this;
    }

    /**
     * Removes every occurrence of the given modifier from the modifiers of this action.
     *
     * @param modifier - The modifier to remove.
     *
     * @throws RangeError if this action does not hold the given modifier.
     */
    removeModifier(modifier: InputModifier<InputActionModifierValueType<T>>) {
        const modifierAlreadyExists = this.#modifiers.includes(modifier);

        if (modifierAlreadyExists === false) {
            throw new RangeError('InputAction.removeModifier: expected a modifier of this action, received a modifier that this action does not hold.');
        }

        this.#modifiers = this.#modifiers.filter((existingModifier) => existingModifier !== modifier);

        return this;
    }

    /**
     * Creates an iterator over the modifiers of this action, in the order of their appending.
     */
    modifiers() {
        return this.#modifiers.values();
    }

    /**
     * Appends the given trigger to the triggers of this action.
     *
     * @param trigger - The trigger to append.
     *
     * @throws TypeError if the given trigger is not an instance of a trigger class of the library.
     * @throws RangeError if this action already holds the given trigger.
     *
     * @remarks An action without triggers is triggered while one of its mappings is triggered, and otherwise ongoing
     * while one of them is ongoing.
     */
    addTrigger(trigger: InputTrigger) {
        const triggerHasDriver = hasInputTriggerDriver(trigger);

        if (triggerHasDriver === false) {
            throw new TypeError('InputAction.addTrigger: expected a trigger of the library, received an object without a driver.');
        }

        const triggerAlreadyExists = this.#triggers.has(trigger);

        if (triggerAlreadyExists) {
            throw new RangeError('InputAction.addTrigger: expected a trigger that this action does not hold, received a trigger that it holds.');
        }

        this.#triggers.add(trigger);

        return this;
    }

    /**
     * Removes the given trigger from the triggers of this action.
     *
     * @param trigger - The trigger to remove.
     *
     * @throws RangeError if this action does not hold the given trigger.
     */
    removeTrigger(trigger: InputTrigger) {
        const triggerAlreadyExists = this.#triggers.has(trigger);

        if (triggerAlreadyExists === false) {
            throw new RangeError('InputAction.removeTrigger: expected a trigger of this action, received a trigger that this action does not hold.');
        }

        this.#triggers.delete(trigger);

        return this;
    }

    /**
     * Creates an iterator over the triggers of this action, in the order of their appending.
     */
    triggers() {
        return this.#triggers.values();
    }
}

export { InputAction };
