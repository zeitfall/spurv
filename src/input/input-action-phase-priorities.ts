import { InputActionPhase } from './input-action-phase.ts';

const INPUT_ACTION_PHASE_PRIORITIES = Object.freeze({
    [InputActionPhase.IDLE]: 0,
    [InputActionPhase.ONGOING]: 1,
    [InputActionPhase.TRIGGERED]: 2,
});

function getInputActionPhasePriority(phase: InputActionPhase) {
    return INPUT_ACTION_PHASE_PRIORITIES[phase];
}

export { getInputActionPhasePriority };
