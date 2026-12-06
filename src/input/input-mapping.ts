import { hasInputSourceDriver } from './input-source-drivers.ts';
import { hasInputTriggerDriver } from './input-trigger-drivers.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type { InputAction } from './input-action.ts';
import type { InputModifier, InputMappingSource, InputTrigger } from './types.ts';

/**
 * A link from a source to an action, with the modifiers that transform the value of the source and the triggers that
 * decide when the mapping is triggered.
 *
 * @typeParam TActionValueType - The value type of the action.
 * @typeParam TSource - The type of the source.
 */
class InputMapping<
    TActionValueType extends InputActionValueType = InputActionValueType,
    TSource extends InputMappingSource<TActionValueType> = InputMappingSource<TActionValueType>,
> {
    #action: InputAction<TActionValueType>;
    #source: TSource;

    #modifiers: InputModifier<TSource['valueType']>[];
    #triggers: Set<InputTrigger>;

    /**
     * Creates a mapping with the given action and source.
     *
     * @param action - The action that the mapping feeds.
     * @param source - The source that the mapping reads.
     *
     * @throws TypeError if the given source is not an instance of a source class of the library, or if its value type
     * differs from the value type of the given action.
     *
     * @remarks An action of the value type `BOOLEAN` accepts a source of every value type, whose value counts as true
     * when it is not zero.
     */
    constructor(action: InputAction<TActionValueType>, source: TSource) {
        const sourceHasDriver = hasInputSourceDriver(source);

        if (sourceHasDriver === false) {
            throw new TypeError('InputMapping.constructor: expected a source of the library, received an object without a driver.');
        }

        if (action.valueType !== InputActionValueType.BOOLEAN && source.valueType !== action.valueType) {
            throw new TypeError(`InputMapping.constructor: expected a source of the value type ${action.valueType}, received a source of the value type ${source.valueType}.`);
        }

        this.#action = action;
        this.#source = source;

        this.#modifiers = [];
        this.#triggers = new Set();
    }

    /**
     * The action that this mapping feeds.
     */
    get action() {
        return this.#action;
    }

    /**
     * The source that this mapping reads.
     */
    get source() {
        return this.#source;
    }

    /**
     * Appends the given modifier to the modifiers of this mapping.
     *
     * @param modifier - The modifier to append.
     *
     * @throws TypeError if the value type of the given modifier differs from the value type of the source.
     *
     * @remarks The modifiers apply in the order of their appending.
     * @remarks A modifier can be appended several times.
     */
    addModifier(modifier: InputModifier<TSource['valueType']>) {
        if (modifier.valueType !== this.#source.valueType) {
            throw new TypeError(`InputMapping.addModifier: expected a modifier of the value type ${this.#source.valueType}, received a modifier of the value type ${modifier.valueType}.`);
        }

        this.#modifiers.push(modifier);

        return this;
    }

    /**
     * Removes every occurrence of the given modifier from the modifiers of this mapping.
     *
     * @param modifier - The modifier to remove.
     *
     * @throws RangeError if this mapping does not hold the given modifier.
     */
    removeModifier(modifier: InputModifier<TSource['valueType']>) {
        const modifierAlreadyExists = this.#modifiers.includes(modifier);

        if (modifierAlreadyExists === false) {
            throw new RangeError('InputMapping.removeModifier: expected a modifier of this mapping, received a modifier that this mapping does not hold.');
        }

        this.#modifiers = this.#modifiers.filter((existingModifier) => existingModifier !== modifier);

        return this;
    }

    /**
     * Creates an iterator over the modifiers of this mapping, in the order of their appending.
     */
    modifiers() {
        return this.#modifiers.values();
    }

    /**
     * Appends the given trigger to the triggers of this mapping.
     *
     * @param trigger - The trigger to append.
     *
     * @throws TypeError if the given trigger is not an instance of a trigger class of the library.
     * @throws RangeError if this mapping already holds the given trigger.
     *
     * @remarks A mapping without triggers is triggered while its value is not zero.
     */
    addTrigger(trigger: InputTrigger) {
        const triggerHasDriver = hasInputTriggerDriver(trigger);

        if (triggerHasDriver === false) {
            throw new TypeError('InputMapping.addTrigger: expected a trigger of the library, received an object without a driver.');
        }

        const triggerAlreadyExists = this.#triggers.has(trigger);

        if (triggerAlreadyExists) {
            throw new RangeError('InputMapping.addTrigger: expected a trigger that this mapping does not hold, received a trigger that it holds.');
        }

        this.#triggers.add(trigger);

        return this;
    }

    /**
     * Removes the given trigger from the triggers of this mapping.
     *
     * @param trigger - The trigger to remove.
     *
     * @throws RangeError if this mapping does not hold the given trigger.
     */
    removeTrigger(trigger: InputTrigger) {
        const triggerAlreadyExists = this.#triggers.has(trigger);

        if (triggerAlreadyExists === false) {
            throw new RangeError('InputMapping.removeTrigger: expected a trigger of this mapping, received a trigger that this mapping does not hold.');
        }

        this.#triggers.delete(trigger);

        return this;
    }

    /**
     * Creates an iterator over the triggers of this mapping, in the order of their appending.
     */
    triggers() {
        return this.#triggers.values();
    }
}

export { InputMapping };
