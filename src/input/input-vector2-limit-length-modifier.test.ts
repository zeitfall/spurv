import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector2 } from '../math/index.ts';

import { InputVector2LimitLengthModifier } from './input-vector2-limit-length-modifier.ts';
import { InputAction } from './input-action.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import { assertArrayIdentical } from '../testing/index.ts';

const INVALID_MAX_LENGTHS = [-1, Number.NaN, Number.POSITIVE_INFINITY];

describe('InputVector2LimitLengthModifier', () => {
    describe('constructor()', () => {
        it('rejects a maximum length that is negative or not finite', () => {
            for (const maxLength of INVALID_MAX_LENGTHS) {
                assert.throws(() => new InputVector2LimitLengthModifier(maxLength), {
                    name: 'RangeError',
                    message: /^InputVector2LimitLengthModifier\.constructor: expected a non-negative and finite maximum length, /,
                });
            }
        });

        it('accepts a maximum length of zero', () => {
            const modifier = new InputVector2LimitLengthModifier(0);

            assert.equal(modifier.maxLength, 0);
        });
    });

    describe('valueType', () => {
        it('is VECTOR2', () => {
            const modifier = new InputVector2LimitLengthModifier(1);

            assert.equal(modifier.valueType, InputActionValueType.VECTOR2);
        });
    });

    describe('maxLength', () => {
        it('is the maximum length given to the constructor', () => {
            const modifier = new InputVector2LimitLengthModifier(2.5);

            assert.equal(modifier.maxLength, 2.5);
        });
    });

    describe('setMaxLength()', () => {
        it('sets the maximum length', () => {
            const modifier = new InputVector2LimitLengthModifier(1);

            modifier.setMaxLength(3);

            assert.equal(modifier.maxLength, 3);
        });

        it('returns the modifier', () => {
            const modifier = new InputVector2LimitLengthModifier(1);

            assert.equal(modifier.setMaxLength(3), modifier);
        });

        it('rejects a maximum length that is negative or not finite and keeps the current one', () => {
            const modifier = new InputVector2LimitLengthModifier(1);

            for (const maxLength of INVALID_MAX_LENGTHS) {
                assert.throws(() => modifier.setMaxLength(maxLength), {
                    name: 'RangeError',
                    message: /^InputVector2LimitLengthModifier\.setMaxLength: expected a non-negative and finite maximum length, /,
                });
            }

            assert.equal(modifier.maxLength, 1);
        });
    });

    describe('apply()', () => {
        it('leaves a vector shorter than the maximum length unchanged', () => {
            const modifier = new InputVector2LimitLengthModifier(1);
            const vector = new Vector2(0.3, 0.4);

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [0.3, 0.4]);
        });

        it('leaves a vector of exactly the maximum length unchanged', () => {
            const modifier = new InputVector2LimitLengthModifier(5);
            const vector = new Vector2(3, 4);

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [3, 4]);
        });

        it('shortens a longer vector to the maximum length and keeps its direction', () => {
            const modifier = new InputVector2LimitLengthModifier(2.5);
            const vector = new Vector2(3, 4);

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [1.5, 2]);
        });

        it('turns every vector into the zero vector for a maximum length of zero', () => {
            const modifier = new InputVector2LimitLengthModifier(0);
            const vector = new Vector2(3, 4);

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [0, 0]);
        });

        it('leaves the zero vector unchanged', () => {
            const modifier = new InputVector2LimitLengthModifier(1);
            const vector = new Vector2();

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [0, 0]);
        });

        it('returns the given vector', () => {
            const modifier = new InputVector2LimitLengthModifier(1);
            const vector = new Vector2(3, 4);

            assert.equal(modifier.apply(vector), vector);
        });

        it('uses the maximum length as it is at the time of the call', () => {
            const modifier = new InputVector2LimitLengthModifier(100);
            const vector = new Vector2(3, 4);

            modifier.setMaxLength(2.5);
            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [1.5, 2]);
        });
    });

    it('is accepted by a VECTOR2 action', () => {
        const action = new InputAction(InputActionValueType.VECTOR2);
        const modifier = new InputVector2LimitLengthModifier(1);

        action.addModifier(modifier);

        assertArrayIdentical([...action.modifiers()], [modifier]);
    });
});
