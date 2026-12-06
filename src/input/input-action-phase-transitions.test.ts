import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getInputActionPhaseTransition } from './input-action-phase-transitions.ts';
import { InputActionPhase } from './input-action-phase.ts';
import { InputActionTransition } from './input-action-transition.ts';

describe('getInputActionPhaseTransition()', () => {
    it('returns STARTED when the phase leaves IDLE', () => {
        assert.equal(
            getInputActionPhaseTransition(InputActionPhase.IDLE, InputActionPhase.ONGOING),
            InputActionTransition.STARTED,
        );
        assert.equal(
            getInputActionPhaseTransition(InputActionPhase.IDLE, InputActionPhase.TRIGGERED),
            InputActionTransition.STARTED,
        );
    });

    it('returns CANCELED when the phase passes from ONGOING to IDLE', () => {
        assert.equal(
            getInputActionPhaseTransition(InputActionPhase.ONGOING, InputActionPhase.IDLE),
            InputActionTransition.CANCELED,
        );
    });

    it('returns COMPLETED when the phase passes from TRIGGERED to IDLE', () => {
        assert.equal(
            getInputActionPhaseTransition(InputActionPhase.TRIGGERED, InputActionPhase.IDLE),
            InputActionTransition.COMPLETED,
        );
    });

    it('returns NONE when the phase neither leaves nor returns to IDLE', () => {
        const unchangedPhasePairs = [
            [InputActionPhase.IDLE, InputActionPhase.IDLE],
            [InputActionPhase.ONGOING, InputActionPhase.ONGOING],
            [InputActionPhase.ONGOING, InputActionPhase.TRIGGERED],
            [InputActionPhase.TRIGGERED, InputActionPhase.ONGOING],
            [InputActionPhase.TRIGGERED, InputActionPhase.TRIGGERED],
        ] as const;

        for (const [oldPhase, newPhase] of unchangedPhasePairs) {
            assert.equal(getInputActionPhaseTransition(oldPhase, newPhase), InputActionTransition.NONE);
        }
    });
});
