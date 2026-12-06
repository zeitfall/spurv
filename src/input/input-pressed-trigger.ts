import { setInputTriggerDriver } from './input-trigger-drivers.ts';
import { InputTriggerType } from './input-trigger-type.ts';
import { InputActionPhase } from './input-action-phase.ts';

import type { InputTrigger } from './types.ts';

/**
 * An explicit trigger that is triggered once, in the update in which the value of its mapping or action stops being
 * zero.
 */
class InputPressedTrigger implements InputTrigger {
    /**
     * Creates a pressed trigger.
     */
    constructor() {
        setInputTriggerDriver(this, {
            getPhase: (previousValueMagnitude, currentValueMagnitude) => {
                return this.#getPhase(previousValueMagnitude, currentValueMagnitude);
            },
        });
    }

    /**
     * The type of this trigger, which is `EXPLICIT`.
     */
    get type() {
        return InputTriggerType.EXPLICIT;
    }

    #getPhase(previousValueMagnitude: number, currentValueMagnitude: number) {
        if (previousValueMagnitude === 0 && currentValueMagnitude !== 0) {
            return InputActionPhase.TRIGGERED;
        }

        return InputActionPhase.IDLE;
    }
}

export { InputPressedTrigger };
