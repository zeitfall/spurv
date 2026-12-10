import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector3 } from '../math/index.ts';

import { InputVector3ScaleModifier } from './input-vector3-scale-modifier.ts';
import { InputAction } from './input-action.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import { assertArrayIdentical } from '../testing/index.ts';

describe('InputVector3ScaleModifier', () => {
    describe('constructor()', () => {
        it('rejects a factor that is not finite and names its axis', () => {
            assert.throws(() => new InputVector3ScaleModifier(Number.NaN, 1, 1), {
                name: 'RangeError',
                message: /^InputVector3ScaleModifier\.constructor: expected a finite factor along the X axis, /,
            });
            assert.throws(() => new InputVector3ScaleModifier(1, Number.POSITIVE_INFINITY, 1), {
                name: 'RangeError',
                message: /^InputVector3ScaleModifier\.constructor: expected a finite factor along the Y axis, /,
            });
            assert.throws(() => new InputVector3ScaleModifier(1, 1, Number.NEGATIVE_INFINITY), {
                name: 'RangeError',
                message: /^InputVector3ScaleModifier\.constructor: expected a finite factor along the Z axis, /,
            });
        });
    });

    describe('valueType', () => {
        it('is VECTOR3', () => {
            const modifier = new InputVector3ScaleModifier(1, -1, 1);

            assert.equal(modifier.valueType, InputActionValueType.VECTOR3);
        });
    });

    describe('factor', () => {
        it('holds the factors given to the constructor', () => {
            const modifier = new InputVector3ScaleModifier(2, -3, 4);

            assert.deepEqual(modifier.factor.writeToArray([]), [2, -3, 4]);
        });
    });

    describe('apply()', () => {
        it('multiplies each component by its own factor', () => {
            const modifier = new InputVector3ScaleModifier(2, -3, 4);
            const vector = new Vector3(4, 5, 6);

            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [8, -15, 24]);
        });

        it('returns the given vector', () => {
            const modifier = new InputVector3ScaleModifier(2, -3, 4);
            const vector = new Vector3(4, 5, 6);

            assert.equal(modifier.apply(vector), vector);
        });

        it('uses the factor as it is at the time of the call', () => {
            const modifier = new InputVector3ScaleModifier(2, -3, 4);
            const vector = new Vector3(4, 5, 6);

            modifier.factor.set(0.5, 1, -1);
            modifier.apply(vector);

            assert.deepEqual(vector.writeToArray([]), [2, 5, -6]);
        });
    });

    it('is accepted by a VECTOR3 action', () => {
        const action = new InputAction(InputActionValueType.VECTOR3);
        const modifier = new InputVector3ScaleModifier(1, -1, 1);

        action.addModifier(modifier);

        assertArrayIdentical([...action.modifiers()], [modifier]);
    });
});
