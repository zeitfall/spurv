import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputDownTrigger } from './input-down-trigger.ts';
import { getInputTriggerDriver } from './input-trigger-drivers.ts';
import { InputTriggerType } from './input-trigger-type.ts';
import { InputActionPhase } from './input-action-phase.ts';

import type { InputActionReader } from './types.ts';

const ACTION_READER: InputActionReader = Object.freeze({ getPhase: () => InputActionPhase.IDLE });

describe('InputDownTrigger', () => {
    describe('type', () => {
        it('is EXPLICIT', () => {
            const trigger = new InputDownTrigger();

            assert.equal(trigger.type, InputTriggerType.EXPLICIT);
        });
    });

    describe('getPhase()', () => {
        it('returns TRIGGERED while the current value is not zero', () => {
            const driver = getInputTriggerDriver(new InputDownTrigger());

            assert.equal(driver.getPhase(0, 1, ACTION_READER), InputActionPhase.TRIGGERED);
        });

        it('returns TRIGGERED in every update while the value stays nonzero', () => {
            const driver = getInputTriggerDriver(new InputDownTrigger());

            assert.equal(driver.getPhase(1, 1, ACTION_READER), InputActionPhase.TRIGGERED);
        });

        it('returns IDLE while the current value is zero', () => {
            const driver = getInputTriggerDriver(new InputDownTrigger());

            assert.equal(driver.getPhase(0, 0, ACTION_READER), InputActionPhase.IDLE);
        });

        it('returns IDLE once the value returns to zero', () => {
            const driver = getInputTriggerDriver(new InputDownTrigger());

            assert.equal(driver.getPhase(1, 0, ACTION_READER), InputActionPhase.IDLE);
        });

        it('triggers for a small value', () => {
            const driver = getInputTriggerDriver(new InputDownTrigger());

            assert.equal(driver.getPhase(0, 0.001, ACTION_READER), InputActionPhase.TRIGGERED);
        });
    });
});
