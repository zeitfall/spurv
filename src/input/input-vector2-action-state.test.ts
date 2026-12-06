import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector2 } from '../math/index.ts';

import { InputActionPhase } from './input-action-phase.ts';
import { InputVector2ActionState } from './input-vector2-action-state.ts';
import { getInputActionStateDriver } from './input-action-state-drivers.ts';

describe('InputVector2ActionState', () => {
    describe('copyValueTo()', () => {
        it('copies a zero vector for a new state', () => {
            const state = new InputVector2ActionState();
            const vector = new Vector2(3, 4);

            state.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [0, 0]);
        });

        it('returns the given vector', () => {
            const state = new InputVector2ActionState();
            const vector = new Vector2();

            assert.equal(state.copyValueTo(vector), vector);
        });
    });

    describe('setValue()', () => {
        it('copies the components of the given vector', () => {
            const state = new InputVector2ActionState();
            const vector = new Vector2();

            getInputActionStateDriver(state).setValue(new Vector2(3, 4));
            state.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [3, 4]);
        });

        it('keeps no reference to the given vector', () => {
            const state = new InputVector2ActionState();
            const givenVector = new Vector2(3, 4);
            const vector = new Vector2();

            getInputActionStateDriver(state).setValue(givenVector);
            givenVector.set(5, 6);
            state.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [3, 4]);
        });
    });

    describe('resetValue()', () => {
        it('returns the value to the zero vector', () => {
            const state = new InputVector2ActionState();
            const driver = getInputActionStateDriver(state);
            const vector = new Vector2();

            driver.setValue(new Vector2(3, 4));
            driver.resetValue();
            state.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [0, 0]);
        });
    });

    describe('phase', () => {
        it('is IDLE for a new state', () => {
            const state = new InputVector2ActionState();

            assert.equal(state.phase, InputActionPhase.IDLE);
        });

        it('is the phase that the driver sets', () => {
            const state = new InputVector2ActionState();

            getInputActionStateDriver(state).setPhase(InputActionPhase.ONGOING);

            assert.equal(state.phase, InputActionPhase.ONGOING);
        });
    });

    describe('started', () => {
        it('is true once the phase leaves IDLE', () => {
            const state = new InputVector2ActionState();

            getInputActionStateDriver(state).setPhase(InputActionPhase.TRIGGERED);

            assert.equal(state.started, true);
        });

        it('is false once the driver sets the same phase again', () => {
            const state = new InputVector2ActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.TRIGGERED);
            driver.setPhase(InputActionPhase.TRIGGERED);

            assert.equal(state.started, false);
        });
    });

    describe('canceled', () => {
        it('is true once the phase passes from ONGOING to IDLE', () => {
            const state = new InputVector2ActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.ONGOING);
            driver.setPhase(InputActionPhase.IDLE);

            assert.deepEqual([state.started, state.canceled, state.completed], [false, true, false]);
        });
    });

    describe('completed', () => {
        it('is true once the phase passes from TRIGGERED to IDLE', () => {
            const state = new InputVector2ActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.TRIGGERED);
            driver.setPhase(InputActionPhase.IDLE);

            assert.deepEqual([state.started, state.canceled, state.completed], [false, false, true]);
        });
    });
});
