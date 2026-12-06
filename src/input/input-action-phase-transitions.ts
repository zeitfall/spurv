import { InputActionPhase } from './input-action-phase.ts';
import { InputActionTransition } from './input-action-transition.ts';

const INPUT_ACTION_PHASE_TRANSITIONS = Object.freeze({
    [InputActionPhase.IDLE]: Object.freeze({
        [InputActionPhase.IDLE]: InputActionTransition.NONE,
        [InputActionPhase.ONGOING]: InputActionTransition.STARTED,
        [InputActionPhase.TRIGGERED]: InputActionTransition.STARTED,
    }),
    [InputActionPhase.ONGOING]: Object.freeze({
        [InputActionPhase.IDLE]: InputActionTransition.CANCELED,
        [InputActionPhase.ONGOING]: InputActionTransition.NONE,
        [InputActionPhase.TRIGGERED]: InputActionTransition.NONE,
    }),
    [InputActionPhase.TRIGGERED]: Object.freeze({
        [InputActionPhase.IDLE]: InputActionTransition.COMPLETED,
        [InputActionPhase.ONGOING]: InputActionTransition.NONE,
        [InputActionPhase.TRIGGERED]: InputActionTransition.NONE,
    }),
});

function getInputActionPhaseTransition(oldPhase: InputActionPhase, newPhase: InputActionPhase) {
    return INPUT_ACTION_PHASE_TRANSITIONS[oldPhase][newPhase];
}

export { getInputActionPhaseTransition };
