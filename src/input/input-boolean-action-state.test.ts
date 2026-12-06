import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputActionPhase } from './input-action-phase.ts';
import { InputBooleanActionState } from './input-boolean-action-state.ts';
import { getInputActionStateDriver } from './input-action-state-drivers.ts';

describe('InputBooleanActionState', () => {
    describe('value', () => {
        it('is false for a new state', () => {
            const state = new InputBooleanActionState();

            assert.equal(state.value, false);
        });
    });

    describe('setValue()', () => {
        it('sets the value', () => {
            const state = new InputBooleanActionState();

            getInputActionStateDriver(state).setValue(true);

            assert.equal(state.value, true);
        });
    });

    describe('resetValue()', () => {
        it('returns the value to false', () => {
            const state = new InputBooleanActionState();
            const driver = getInputActionStateDriver(state);

            driver.setValue(true);
            driver.resetValue();

            assert.equal(state.value, false);
        });
    });

    describe('phase', () => {
        it('is IDLE for a new state', () => {
            const state = new InputBooleanActionState();

            assert.equal(state.phase, InputActionPhase.IDLE);
        });

        it('is the phase that the driver sets', () => {
            const state = new InputBooleanActionState();

            getInputActionStateDriver(state).setPhase(InputActionPhase.ONGOING);

            assert.equal(state.phase, InputActionPhase.ONGOING);
        });
    });

    describe('started', () => {
        it('is true once the phase leaves IDLE', () => {
            const state = new InputBooleanActionState();

            getInputActionStateDriver(state).setPhase(InputActionPhase.TRIGGERED);

            assert.equal(state.started, true);
        });

        it('is false once the driver sets the same phase again', () => {
            const state = new InputBooleanActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.TRIGGERED);
            driver.setPhase(InputActionPhase.TRIGGERED);

            assert.equal(state.started, false);
        });
    });

    describe('canceled', () => {
        it('is true once the phase passes from ONGOING to IDLE', () => {
            const state = new InputBooleanActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.ONGOING);
            driver.setPhase(InputActionPhase.IDLE);

            assert.deepEqual([state.started, state.canceled, state.completed], [false, true, false]);
        });
    });

    describe('completed', () => {
        it('is true once the phase passes from TRIGGERED to IDLE', () => {
            const state = new InputBooleanActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.TRIGGERED);
            driver.setPhase(InputActionPhase.IDLE);

            assert.deepEqual([state.started, state.canceled, state.completed], [false, false, true]);
        });
    });
});
