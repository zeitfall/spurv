import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector3 } from '../math/index.ts';

import { InputActionPhase } from './input-action-phase.ts';
import { InputVector3ActionState } from './input-vector3-action-state.ts';
import { getInputActionStateDriver } from './input-action-state-drivers.ts';

describe('InputVector3ActionState', () => {
    describe('copyValueTo()', () => {
        it('copies a zero vector for a new state', () => {
            const state = new InputVector3ActionState();
            const vector = new Vector3(3, 4, 5);

            state.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [0, 0, 0]);
        });

        it('returns the given vector', () => {
            const state = new InputVector3ActionState();
            const vector = new Vector3();

            assert.equal(state.copyValueTo(vector), vector);
        });
    });

    describe('setValue()', () => {
        it('copies the components of the given vector', () => {
            const state = new InputVector3ActionState();
            const vector = new Vector3();

            getInputActionStateDriver(state).setValue(new Vector3(3, 4, 5));
            state.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [3, 4, 5]);
        });

        it('keeps no reference to the given vector', () => {
            const state = new InputVector3ActionState();
            const givenVector = new Vector3(3, 4, 5);
            const vector = new Vector3();

            getInputActionStateDriver(state).setValue(givenVector);
            givenVector.set(6, 7, 8);
            state.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [3, 4, 5]);
        });
    });

    describe('resetValue()', () => {
        it('returns the value to the zero vector', () => {
            const state = new InputVector3ActionState();
            const driver = getInputActionStateDriver(state);
            const vector = new Vector3();

            driver.setValue(new Vector3(3, 4, 5));
            driver.resetValue();
            state.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [0, 0, 0]);
        });
    });

    describe('phase', () => {
        it('is IDLE for a new state', () => {
            const state = new InputVector3ActionState();

            assert.equal(state.phase, InputActionPhase.IDLE);
        });

        it('is the phase that the driver sets', () => {
            const state = new InputVector3ActionState();

            getInputActionStateDriver(state).setPhase(InputActionPhase.ONGOING);

            assert.equal(state.phase, InputActionPhase.ONGOING);
        });
    });

    describe('started', () => {
        it('is true once the phase leaves IDLE', () => {
            const state = new InputVector3ActionState();

            getInputActionStateDriver(state).setPhase(InputActionPhase.TRIGGERED);

            assert.equal(state.started, true);
        });

        it('is false once the driver sets the same phase again', () => {
            const state = new InputVector3ActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.TRIGGERED);
            driver.setPhase(InputActionPhase.TRIGGERED);

            assert.equal(state.started, false);
        });
    });

    describe('canceled', () => {
        it('is true once the phase passes from ONGOING to IDLE', () => {
            const state = new InputVector3ActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.ONGOING);
            driver.setPhase(InputActionPhase.IDLE);

            assert.deepEqual([state.started, state.canceled, state.completed], [false, true, false]);
        });
    });

    describe('completed', () => {
        it('is true once the phase passes from TRIGGERED to IDLE', () => {
            const state = new InputVector3ActionState();
            const driver = getInputActionStateDriver(state);

            driver.setPhase(InputActionPhase.TRIGGERED);
            driver.setPhase(InputActionPhase.IDLE);

            assert.deepEqual([state.started, state.canceled, state.completed], [false, false, true]);
        });
    });
});
