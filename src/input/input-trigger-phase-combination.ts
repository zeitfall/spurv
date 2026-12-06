import { InputActionPhase } from './input-action-phase.ts';

function combineInputTriggerPhases(
    maxExplicitPhase: InputActionPhase | null,
    minImplicitPhase: InputActionPhase | null,
    maxBlockerPhase: InputActionPhase | null,
    currentValueMagnitude: number,
) {
    if (maxBlockerPhase === InputActionPhase.TRIGGERED) {
        return InputActionPhase.IDLE;
    }

    if (minImplicitPhase === InputActionPhase.IDLE) {
        return InputActionPhase.IDLE;
    }

    if (minImplicitPhase === null || minImplicitPhase === InputActionPhase.TRIGGERED) {
        if (maxExplicitPhase === InputActionPhase.TRIGGERED) {
            return InputActionPhase.TRIGGERED;
        }

        if (maxExplicitPhase === null && currentValueMagnitude > 0) {
            return InputActionPhase.TRIGGERED;
        }
    }

    if (
        (maxExplicitPhase !== null && maxExplicitPhase !== InputActionPhase.IDLE) ||
        minImplicitPhase !== null
    ) {
        return InputActionPhase.ONGOING;
    }

    return InputActionPhase.IDLE;
}

export { combineInputTriggerPhases };
