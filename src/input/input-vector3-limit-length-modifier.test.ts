import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector3 } from '../math/index.ts';

import { InputVector3LimitLengthModifier } from './input-vector3-limit-length-modifier.ts';
import { InputAction } from './input-action.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import { assertArrayIdentical } from '../testing/index.ts';

const INVALID_MAX_LENGTHS = [-1, Number.NaN, Number.POSITIVE_INFINITY];

describe('InputVector3LimitLengthModifier', () => {
    describe('constructor()', () => {
        it('rejects a maximum length that is negative or not finite', () => {
            for (const maxLength of INVALID_MAX_LENGTHS) {
                assert.throws(() => new InputVector3LimitLengthModifier(maxLength), {
                    name: 'RangeError',
                    message: /^InputVector3LimitLengthModifier\.constructor: expected a non-negative and finite maximum length, /,
                });
            }
        });

        it('accepts a maximum length of zero', () => {
            const modifier = new InputVector3LimitLengthModifier(0);

            assert.equal(modifier.maxLength, 0);
        });
    });

    describe('valueType', () => {
        it('is VECTOR3', () => {
            const modifier = new InputVector3LimitLengthModifier(1);

            assert.equal(modifier.valueType, InputActionValueType.VECTOR3);
        });
    });

    describe('maxLength', () => {
        it('is the maximum length given to the constructor', () => {
            const modifier = new InputVector3LimitLengthModifier(2.5);

            assert.equal(modifier.maxLength, 2.5);
        });
    });

    describe('setMaxLength()', () => {
        it('sets the maximum length', () => {
            const modifier = new InputVector3LimitLengthModifier(1);

            modifier.setMaxLength(3);

            assert.equal(modifier.maxLength, 3);
        });

        it('returns the modifier', () => {
            const modifier = new InputVector3LimitLengthModifier(1);

            assert.equal(modifier.setMaxLength(3), modifier);
        });

        it('rejects a maximum length that is negative or not finite and keeps the current one', () => {
            const modifier = new InputVector3LimitLengthModifier(1);

            for (const maxLength of INVALID_MAX_LENGTHS) {
                assert.throws(() => modifier.setMaxLength(maxLength), {
                    name: 'RangeError',
                    message: /^InputVector3LimitLengthModifier\.setMaxLength: expected a non-negative and finite maximum length, /,
                });
            }

            assert.equal(modifier.maxLength, 1);
        });
    });

    describe('apply()', () => {
        it('leaves a vector shorter than the maximum length unchanged', () => {
            const modifier = new InputVector3LimitLengthModifier(1);
            const vector = new Vector3(0.2, 0.3, 0.6);

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [0.2, 0.3, 0.6]);
        });

        it('leaves a vector of exactly the maximum length unchanged', () => {
            const modifier = new InputVector3LimitLengthModifier(7);
            const vector = new Vector3(2, 3, 6);

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [2, 3, 6]);
        });

        it('shortens a longer vector to the maximum length and keeps its direction', () => {
            const modifier = new InputVector3LimitLengthModifier(3.5);
            const vector = new Vector3(2, 3, 6);

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [1, 1.5, 3]);
        });

        it('turns every vector into the zero vector for a maximum length of zero', () => {
            const modifier = new InputVector3LimitLengthModifier(0);
            const vector = new Vector3(2, 3, 6);

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [0, 0, 0]);
        });

        it('leaves the zero vector unchanged', () => {
            const modifier = new InputVector3LimitLengthModifier(1);
            const vector = new Vector3();

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [0, 0, 0]);
        });

        it('returns the given vector', () => {
            const modifier = new InputVector3LimitLengthModifier(1);
            const vector = new Vector3(2, 3, 6);

            assert.equal(modifier.apply(vector), vector);
        });

        it('uses the maximum length as it is at the time of the call', () => {
            const modifier = new InputVector3LimitLengthModifier(100);
            const vector = new Vector3(2, 3, 6);

            modifier.setMaxLength(3.5);
            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [1, 1.5, 3]);
        });
    });

    it('is accepted by a VECTOR3 action', () => {
        const action = new InputAction(InputActionValueType.VECTOR3);
        const modifier = new InputVector3LimitLengthModifier(1);

        action.addModifier(modifier);

        assertArrayIdentical([...action.modifiers()], [modifier]);
    });
});
