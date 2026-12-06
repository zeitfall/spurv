import { Vector3 } from '../math/index.ts';

import { getInputActionPhaseTransition } from './input-action-phase-transitions.ts';
import { InputActionPhase } from './input-action-phase.ts';
import { InputActionTransition } from './input-action-transition.ts';
import { setInputActionStateDriver } from './input-action-state-drivers.ts';

import type { InputActionValueType } from './input-action-value-type.ts';

/**
 * A state of an action of the value type `VECTOR3`, which an input system changes at each update.
 */
class InputVector3ActionState {
    #value: Vector3;

    #phase: InputActionPhase;
    #transition: InputActionTransition;

    /**
     * Creates a three-dimensional vector action state in the idle phase with a zero vector as its value.
     *
     * @remarks Only a state that `InputSystem.getActionState` returns changes with the updates of a system.
     */
    constructor() {
        this.#value = new Vector3();

        this.#phase = InputActionPhase.IDLE;
        this.#transition = InputActionTransition.NONE;

        setInputActionStateDriver<typeof InputActionValueType.VECTOR3>(this, {
            setValue: (vector) => this.#setValue(vector),
            resetValue: () => this.#resetValue(),
            setPhase: (phase) => this.#setPhase(phase),
        });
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

    /**
     * Copies the value of the action in the latest update into the given vector.
     *
     * @param vector - The destination vector.
     *
     * @returns The given vector.
     *
     * @remarks The value is a zero vector while the action is not triggered.
     */
    copyValueTo(vector: Vector3) {
        return vector.copy(this.#value);
    }

    #setValue(vector: Vector3) {
        this.#value.copy(vector);
    }

    #resetValue() {
        this.#value.set(0, 0, 0);
    }

    #setPhase(phase: InputActionPhase) {
        this.#transition = getInputActionPhaseTransition(this.#phase, phase);
        this.#phase = phase;
    }
}

export { InputVector3ActionState };
