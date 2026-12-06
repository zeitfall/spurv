import { setInputTriggerDriver } from './input-trigger-drivers.ts';
import { InputTriggerType } from './input-trigger-type.ts';
import { InputActionPhase } from './input-action-phase.ts';

import type { InputAction } from './input-action.ts';
import type { InputTrigger, InputActionReader } from './types.ts';

/**
 * An implicit trigger that is triggered while another action is triggered.
 */
class InputChordTrigger implements InputTrigger {
    #targetAction: InputAction;

    /**
     * Creates a chord trigger with the given action.
     *
     * @param targetAction - The action that must be triggered for this trigger to be triggered.
     */
    constructor(targetAction: InputAction) {
        this.#targetAction = targetAction;

        setInputTriggerDriver(this, {
            getPhase: (_previousValueMagnitude, _currentValueMagnitude, actionReader) => this.#getPhase(actionReader),
        });
    }

    /**
     * The type of this trigger, which is `IMPLICIT`.
     */
    get type() {
        return InputTriggerType.IMPLICIT;
    }

    #getPhase(actionReader: InputActionReader) {
        const targetActionPhase = actionReader.getPhase(this.#targetAction);

        if (targetActionPhase === InputActionPhase.TRIGGERED) {
            return InputActionPhase.TRIGGERED;
        }

        return InputActionPhase.IDLE;
    }
}

export { InputChordTrigger };
