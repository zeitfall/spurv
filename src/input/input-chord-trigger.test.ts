import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputChordTrigger } from './input-chord-trigger.ts';
import { getInputTriggerDriver } from './input-trigger-drivers.ts';
import { InputTriggerType } from './input-trigger-type.ts';
import { InputAction } from './input-action.ts';
import { InputActionPhase } from './input-action-phase.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type { InputActionReader } from './types.ts';

function createActionReader(actionPhases: Map<InputAction, InputActionPhase>): InputActionReader {
    return {
        getPhase: (action) => actionPhases.get(action) ?? InputActionPhase.IDLE,
    };
}

describe('InputChordTrigger', () => {
    describe('type', () => {
        it('is IMPLICIT', () => {
            const trigger = new InputChordTrigger(new InputAction(InputActionValueType.BOOLEAN));

            assert.equal(trigger.type, InputTriggerType.IMPLICIT);
        });
    });

    describe('getPhase()', () => {
        it('returns TRIGGERED while the other action is triggered', () => {
            const otherAction = new InputAction(InputActionValueType.BOOLEAN);
            const driver = getInputTriggerDriver(new InputChordTrigger(otherAction));

            const actionReader = createActionReader(new Map([[otherAction, InputActionPhase.TRIGGERED]]));

            assert.equal(driver.getPhase(0, 1, actionReader), InputActionPhase.TRIGGERED);
        });

        it('returns TRIGGERED while the other action is triggered, even if its own value is zero', () => {
            const otherAction = new InputAction(InputActionValueType.BOOLEAN);
            const driver = getInputTriggerDriver(new InputChordTrigger(otherAction));

            const actionReader = createActionReader(new Map([[otherAction, InputActionPhase.TRIGGERED]]));

            assert.equal(driver.getPhase(0, 0, actionReader), InputActionPhase.TRIGGERED);
        });

        it('returns IDLE while the other action is ongoing', () => {
            const otherAction = new InputAction(InputActionValueType.BOOLEAN);
            const driver = getInputTriggerDriver(new InputChordTrigger(otherAction));

            const actionReader = createActionReader(new Map([[otherAction, InputActionPhase.ONGOING]]));

            assert.equal(driver.getPhase(0, 1, actionReader), InputActionPhase.IDLE);
        });

        it('returns IDLE while the other action is idle', () => {
            const otherAction = new InputAction(InputActionValueType.BOOLEAN);
            const driver = getInputTriggerDriver(new InputChordTrigger(otherAction));

            const actionReader = createActionReader(new Map([[otherAction, InputActionPhase.IDLE]]));

            assert.equal(driver.getPhase(0, 1, actionReader), InputActionPhase.IDLE);
        });

        it('reads the phase of the action given to its constructor', () => {
            const otherAction = new InputAction(InputActionValueType.BOOLEAN);
            const unrelatedAction = new InputAction(InputActionValueType.BOOLEAN);
            const driver = getInputTriggerDriver(new InputChordTrigger(otherAction));

            const actionReader = createActionReader(new Map([[unrelatedAction, InputActionPhase.TRIGGERED]]));

            assert.equal(driver.getPhase(0, 1, actionReader), InputActionPhase.IDLE);
        });
    });
});
