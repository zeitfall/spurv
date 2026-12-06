import { getInputActionPhaseTransition } from './input-action-phase-transitions.ts';
import { InputActionPhase } from './input-action-phase.ts';
import { InputActionTransition } from './input-action-transition.ts';
import { setInputActionStateDriver } from './input-action-state-drivers.ts';

import type { InputActionValueType } from './input-action-value-type.ts';

/**
 * A state of an action of the value type `NUMBER`, which an input system changes at each update.
 */
class InputNumberActionState {
    #value: number;

    #phase: InputActionPhase;
    #transition: InputActionTransition;

    /**
     * Creates a number action state in the idle phase with the value zero.
     *
     * @remarks Only a state that `InputSystem.getActionState` returns changes with the updates of a system.
     */
    constructor() {
        this.#value = 0;

        this.#phase = InputActionPhase.IDLE;
        this.#transition = InputActionTransition.NONE;

        setInputActionStateDriver<typeof InputActionValueType.NUMBER>(this, {
            setValue: (value) => this.#setValue(value),
            resetValue: () => this.#resetValue(),
            setPhase: (phase) => this.#setPhase(phase),
        });
    }

    /**
     * The value of the action in the latest update.
     *
     * @remarks The value is zero while the action is not triggered.
     */
    get value() {
        return this.#value;
    }

    /**
     * The phase of the action in the latest update.
     */
    get phase() {
        return this.#phase;
    }

    /**
     * Indicates whether the action left the idle phase in the latest update.
     *
     * @remarks An action can start and trigger in the same update, such as when a key with a down trigger is pressed.
     */
    get started() {
        return this.#transition === InputActionTransition.STARTED;
    }

    /**
     * Indicates whether the action passed from the ongoing phase to the idle phase in the latest update.
     */
    get canceled() {
        return this.#transition === InputActionTransition.CANCELED;
    }

    /**
     * Indicates whether the action passed from the triggered phase to the idle phase in the latest update.
     */
    get completed() {
        return this.#transition === InputActionTransition.COMPLETED;
    }

    #setValue(value: number) {
        this.#value = value;
    }

    #resetValue() {
        this.#value = 0;
    }

    #setPhase(phase: InputActionPhase) {
        this.#transition = getInputActionPhaseTransition(this.#phase, phase);
        this.#phase = phase;
    }
}

export { InputNumberActionState };
