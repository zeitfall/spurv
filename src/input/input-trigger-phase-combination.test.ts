import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { combineInputTriggerPhases } from './input-trigger-phase-combination.ts';
import { InputActionPhase } from './input-action-phase.ts';

describe('combineInputTriggerPhases()', () => {
    it('returns IDLE while a blocker is triggered, even if every other trigger is triggered', () => {
        const phase = combineInputTriggerPhases(
            InputActionPhase.TRIGGERED,
            InputActionPhase.TRIGGERED,
            InputActionPhase.TRIGGERED,
            1,
        );

        assert.equal(phase, InputActionPhase.IDLE);
    });

    it('ignores a blocker that is idle or ongoing', () => {
        const blockerPhases = [InputActionPhase.IDLE, InputActionPhase.ONGOING];

        for (const blockerPhase of blockerPhases) {
            assert.equal(
                combineInputTriggerPhases(InputActionPhase.TRIGGERED, null, blockerPhase, 1),
                InputActionPhase.TRIGGERED,
            );
            assert.equal(
                combineInputTriggerPhases(InputActionPhase.IDLE, null, blockerPhase, 1),
                InputActionPhase.IDLE,
            );
        }
    });

    it('returns IDLE while an implicit trigger is idle, even if an explicit trigger is triggered', () => {
        const phase = combineInputTriggerPhases(InputActionPhase.TRIGGERED, InputActionPhase.IDLE, null, 1);

        assert.equal(phase, InputActionPhase.IDLE);
    });

    it('returns TRIGGERED when an explicit trigger is triggered and every implicit trigger is triggered', () => {
        const phase = combineInputTriggerPhases(InputActionPhase.TRIGGERED, InputActionPhase.TRIGGERED, null, 1);

        assert.equal(phase, InputActionPhase.TRIGGERED);
    });

    it('returns TRIGGERED when an explicit trigger is triggered and no implicit trigger exists', () => {
        const phase = combineInputTriggerPhases(InputActionPhase.TRIGGERED, null, null, 1);

        assert.equal(phase, InputActionPhase.TRIGGERED);
    });

    it('returns TRIGGERED when an explicit trigger is triggered, even if the value is zero', () => {
        const phase = combineInputTriggerPhases(InputActionPhase.TRIGGERED, null, null, 0);

        assert.equal(phase, InputActionPhase.TRIGGERED);
    });

    it('returns TRIGGERED without explicit triggers while every implicit trigger is triggered and the value is not zero', () => {
        const phase = combineInputTriggerPhases(null, InputActionPhase.TRIGGERED, null, 1);

        assert.equal(phase, InputActionPhase.TRIGGERED);
    });

    it('returns TRIGGERED without any trigger while the value is not zero', () => {
        const phase = combineInputTriggerPhases(null, null, null, 0.5);

        assert.equal(phase, InputActionPhase.TRIGGERED);
    });

    it('returns TRIGGERED with only blockers that are not triggered while the value is not zero', () => {
        const phase = combineInputTriggerPhases(null, null, InputActionPhase.ONGOING, 1);

        assert.equal(phase, InputActionPhase.TRIGGERED);
    });

    it('returns ONGOING without explicit triggers while every implicit trigger is triggered and the value is zero', () => {
        const phase = combineInputTriggerPhases(null, InputActionPhase.TRIGGERED, null, 0);

        assert.equal(phase, InputActionPhase.ONGOING);
    });

    it('returns ONGOING while every implicit trigger is triggered and every explicit trigger is idle', () => {
        const phase = combineInputTriggerPhases(InputActionPhase.IDLE, InputActionPhase.TRIGGERED, null, 1);

        assert.equal(phase, InputActionPhase.ONGOING);
    });

    it('returns ONGOING while an explicit trigger is ongoing and no implicit trigger exists', () => {
        const phase = combineInputTriggerPhases(InputActionPhase.ONGOING, null, null, 1);

        assert.equal(phase, InputActionPhase.ONGOING);
    });

    it('returns ONGOING while an implicit trigger is ongoing, even if an explicit trigger is triggered', () => {
        const phase = combineInputTriggerPhases(InputActionPhase.TRIGGERED, InputActionPhase.ONGOING, null, 1);

        assert.equal(phase, InputActionPhase.ONGOING);
    });

    it('returns IDLE while every explicit trigger is idle and no implicit trigger exists, even if the value is not zero', () => {
        const phase = combineInputTriggerPhases(InputActionPhase.IDLE, null, null, 1);

        assert.equal(phase, InputActionPhase.IDLE);
    });

    it('returns IDLE without any trigger while the value is zero', () => {
        const phase = combineInputTriggerPhases(null, null, null, 0);

        assert.equal(phase, InputActionPhase.IDLE);
    });

    it('returns IDLE with only blockers that are not triggered while the value is zero', () => {
        const phase = combineInputTriggerPhases(null, null, InputActionPhase.ONGOING, 0);

        assert.equal(phase, InputActionPhase.IDLE);
    });
});
