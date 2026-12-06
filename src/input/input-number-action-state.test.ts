import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputActionPhase } from './input-action-phase.ts';
import { InputNumberActionState } from './input-number-action-state.ts';
import { getInputActionStateDriver } from './input-action-state-drivers.ts';

describe('InputNumberActionState', () => {
    describe('value', () => {
        it('is zero for a new state', () => {
            const state = new InputNumberActionState();

            assert.equal(state.value, 0);
        });
    });

    describe('setValue()', () => {
        it('sets the value', () => {
            const state = new InputNumberActionState();

            getInputActionStateDriver(state).setValue(-0.5);

            assert.equal(state.value, -0.5);
        });
    });

    describe('resetValue()', () => {
        it('returns the value to zero', () => {
            const state = new InputNumberActionState();
            const driver = getInputActionStateDriver(state);

            driver.setValue(1);
            driver.resetValue();

            assert.equal(state.value, 0);
        });
    });

    describe('phase', () => {
        it('is IDLE for a new state', () => {
            const state = new InputNumberActionState();

            assert.equal(state.phase, InputActionPhase.IDLE);
        });

        it('is the phase that the driver sets', () => {
            const state = new InputNumberActionState();

            getInputActionStateDriver(state).setPhase(InputActionPhase.ONGOING);

            assert.equal(state.phase, InputActionPhase.ONGOING);
        });
    });

    describe('started', () => {
        it('is true once the phase leaves IDLE', () => {
            const state = new InputNumberActionState();

            getInputActionStateDriver(state).setPhase(InputActionPhase.TRIGGERED);

            assert.equal(state.started, true);
        });

        it('is false once the driver sets the same phase again', () => {
            const state = new InputNumberActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.TRIGGERED);
            driver.setPhase(InputActionPhase.TRIGGERED);

            assert.equal(state.started, false);
        });
    });

    describe('canceled', () => {
        it('is true once the phase passes from ONGOING to IDLE', () => {
            const state = new InputNumberActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.ONGOING);
            driver.setPhase(InputActionPhase.IDLE);

            assert.deepEqual([state.started, state.canceled, state.completed], [false, true, false]);
        });
    });

    describe('completed', () => {
        it('is true once the phase passes from TRIGGERED to IDLE', () => {
            const state = new InputNumberActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.TRIGGERED);
            driver.setPhase(InputActionPhase.IDLE);

            assert.deepEqual([state.started, state.canceled, state.completed], [false, false, true]);
        });
    });
});
