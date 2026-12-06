import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputPressedTrigger } from './input-pressed-trigger.ts';
import { getInputTriggerDriver } from './input-trigger-drivers.ts';
import { InputTriggerType } from './input-trigger-type.ts';
import { InputActionPhase } from './input-action-phase.ts';

import type { InputActionReader } from './types.ts';

const ACTION_READER: InputActionReader = Object.freeze({ getPhase: () => InputActionPhase.IDLE });

describe('InputPressedTrigger', () => {
    describe('type', () => {
        it('is EXPLICIT', () => {
            const trigger = new InputPressedTrigger();

            assert.equal(trigger.type, InputTriggerType.EXPLICIT);
        });
    });

    describe('getPhase()', () => {
        it('returns TRIGGERED in the update in which the value becomes nonzero', () => {
            const driver = getInputTriggerDriver(new InputPressedTrigger());

            assert.equal(driver.getPhase(0, 1, ACTION_READER), InputActionPhase.TRIGGERED);
        });

        it('returns IDLE while the value stays nonzero', () => {
            const driver = getInputTriggerDriver(new InputPressedTrigger());

            assert.equal(driver.getPhase(1, 1, ACTION_READER), InputActionPhase.IDLE);
        });

        it('returns IDLE while the value changes without returning to zero', () => {
            const driver = getInputTriggerDriver(new InputPressedTrigger());

            assert.equal(driver.getPhase(0.5, 1, ACTION_READER), InputActionPhase.IDLE);
        });

        it('returns IDLE in the update in which the value returns to zero', () => {
            const driver = getInputTriggerDriver(new InputPressedTrigger());

            assert.equal(driver.getPhase(1, 0, ACTION_READER), InputActionPhase.IDLE);
        });

        it('returns IDLE while the value stays zero', () => {
            const driver = getInputTriggerDriver(new InputPressedTrigger());

            assert.equal(driver.getPhase(0, 0, ACTION_READER), InputActionPhase.IDLE);
        });
    });
});
