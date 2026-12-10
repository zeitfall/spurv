import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector2 } from '../math/index.ts';

import { InputVector2ScaleModifier } from './input-vector2-scale-modifier.ts';
import { InputAction } from './input-action.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import { assertArrayIdentical } from '../testing/index.ts';

describe('InputVector2ScaleModifier', () => {
    describe('constructor()', () => {
        it('rejects a factor that is not finite and names its axis', () => {
            assert.throws(() => new InputVector2ScaleModifier(Number.NaN, 1), {
                name: 'RangeError',
                message: /^InputVector2ScaleModifier\.constructor: expected a finite factor along the X axis, /,
            });
            assert.throws(() => new InputVector2ScaleModifier(1, Number.POSITIVE_INFINITY), {
                name: 'RangeError',
                message: /^InputVector2ScaleModifier\.constructor: expected a finite factor along the Y axis, /,
            });
        });
    });

    describe('valueType', () => {
        it('is VECTOR2', () => {
            const modifier = new InputVector2ScaleModifier(1, -1);

            assert.equal(modifier.valueType, InputActionValueType.VECTOR2);
        });
    });

    describe('factor', () => {
        it('holds the factors given to the constructor', () => {
            const modifier = new InputVector2ScaleModifier(2, -3);

            assert.deepEqual(modifier.factor.writeToArray([]), [2, -3]);
        });
    });

    describe('apply()', () => {
        it('multiplies each component by its own factor', () => {
            const modifier = new InputVector2ScaleModifier(2, -3);
            const vector = new Vector2(4, 5);

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [8, -15]);
        });

        it('returns the given vector', () => {
            const modifier = new InputVector2ScaleModifier(2, -3);
            const vector = new Vector2(4, 5);

            assert.equal(modifier.apply(vector), vector);
        });

        it('uses the factor as it is at the time of the call', () => {
            const modifier = new InputVector2ScaleModifier(2, -3);
            const vector = new Vector2(4, 5);

            modifier.factor.set(0.5, 1);
            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [2, 5]);
        });
    });

    it('is accepted by a VECTOR2 action', () => {
        const action = new InputAction(InputActionValueType.VECTOR2);
        const modifier = new InputVector2ScaleModifier(1, -1);

        action.addModifier(modifier);

        assertArrayIdentical([...action.modifiers()], [modifier]);
    });
});
