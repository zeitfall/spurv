import { setInputTriggerDriver } from './input-trigger-drivers.ts';
import { InputTriggerType } from './input-trigger-type.ts';
import { InputActionPhase } from './input-action-phase.ts';

import type { InputTrigger } from './types.ts';

/**
 * An explicit trigger that is triggered in every update in which the value of its mapping or action is not zero.
 */
class InputDownTrigger implements InputTrigger {
    /**
     * Creates a down trigger.
     */
    constructor() {
        setInputTriggerDriver(this, {
            getPhase: (_previousValueMagnitude, currentValueMagnitude) => this.#getPhase(currentValueMagnitude),
        });
    }

    /**
     * The type of this trigger, which is `EXPLICIT`.
     */
    get type() {
        return InputTriggerType.EXPLICIT;
    }

    #getPhase(currentValueMagnitude: number) {
        if (currentValueMagnitude > 0) {
            return InputActionPhase.TRIGGERED;
        }

        return InputActionPhase.IDLE;
    }
}

export { InputDownTrigger };
