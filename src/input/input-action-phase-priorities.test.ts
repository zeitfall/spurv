import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getInputActionPhasePriority } from './input-action-phase-priorities.ts';
import { InputActionPhase } from './input-action-phase.ts';

describe('getInputActionPhasePriority()', () => {
    it('ranks TRIGGERED above ONGOING', () => {
        const triggeredPriority = getInputActionPhasePriority(InputActionPhase.TRIGGERED);
        const ongoingPriority = getInputActionPhasePriority(InputActionPhase.ONGOING);

        assert.ok(triggeredPriority > ongoingPriority);
    });

    it('ranks ONGOING above IDLE', () => {
        const ongoingPriority = getInputActionPhasePriority(InputActionPhase.ONGOING);
        const idlePriority = getInputActionPhasePriority(InputActionPhase.IDLE);

        assert.ok(ongoingPriority > idlePriority);
    });
});
