import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputDownTrigger } from './input-down-trigger.ts';
import { InputTriggerType } from './input-trigger-type.ts';
import { InputAction } from './input-action.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type { InputModifier } from './types.ts';

import { assertArrayIdentical } from '../testing/index.ts';

function createNumberModifier(): InputModifier<typeof InputActionValueType.NUMBER> {
    return { valueType: InputActionValueType.NUMBER, apply: (value) => value };
}

function createVector2Modifier(): InputModifier<typeof InputActionValueType.VECTOR2> {
    return { valueType: InputActionValueType.VECTOR2, apply: (vector) => vector };
}

describe('InputAction', () => {
    describe('valueType', () => {
        it('is the value type given to the constructor', () => {
            const action = new InputAction(InputActionValueType.VECTOR2);

            assert.equal(action.valueType, InputActionValueType.VECTOR2);
        });
    });

    describe('addModifier()', () => {
        it('returns the action', () => {
            const action = new InputAction(InputActionValueType.NUMBER);

            assert.equal(action.addModifier(createNumberModifier()), action);
        });

        it('keeps the modifiers in the order of their addition', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const modifierA = createNumberModifier();
            const modifierB = createNumberModifier();

            action.addModifier(modifierA).addModifier(modifierB);

            assert.deepEqual([...action.modifiers()], [modifierA, modifierB]);
        });

        it('accepts a modifier that the action already holds', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const modifier = createNumberModifier();

            action.addModifier(modifier).addModifier(modifier);

            assert.deepEqual([...action.modifiers()], [modifier, modifier]);
        });

        it('rejects a modifier of a value type other than that of the action', () => {
            const action = new InputAction(InputActionValueType.NUMBER);

            assert.throws(() => {
                // @ts-expect-error TS2345: a number action does not accept a modifier of a Vector2.
                action.addModifier(createVector2Modifier());
            }, {
                name: 'TypeError',
                message: /^InputAction\.addModifier: /,
            });
        });

        it('rejects every modifier for a boolean action', () => {
            const action = new InputAction(InputActionValueType.BOOLEAN);

            assert.throws(() => {
                // @ts-expect-error TS2345: a boolean action accepts no modifier.
                action.addModifier(createNumberModifier());
            }, {
                name: 'TypeError',
                message: /^InputAction\.addModifier: expected no modifier for an action of the value type BOOLEAN, /,
            });
        });

        it('rejects a modifier of the value type BOOLEAN for a boolean action', () => {
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const modifier = { valueType: InputActionValueType.BOOLEAN, apply: (value: boolean) => value };

            assert.throws(() => {
                // @ts-expect-error TS2345: no modifier has the value type BOOLEAN.
                action.addModifier(modifier);
            }, {
                name: 'TypeError',
                message: /^InputAction\.addModifier: expected no modifier for an action of the value type BOOLEAN, /,
            });
        });

        it('rejects a modifier of the value type BOOLEAN for a number action', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const modifier = { valueType: InputActionValueType.BOOLEAN, apply: (value: boolean) => value };

            assert.throws(() => {
                // @ts-expect-error TS2345: no modifier has the value type BOOLEAN.
                action.addModifier(modifier);
            }, {
                name: 'TypeError',
                message: /^InputAction\.addModifier: expected a modifier of the value type NUMBER, /,
            });
        });

        it('rejects a modifier of another value type when the type of the action is widened', () => {
            const action: InputAction = new InputAction(InputActionValueType.NUMBER);

            assert.throws(() => action.addModifier(createVector2Modifier()), {
                name: 'TypeError',
                message: /^InputAction\.addModifier: /,
            });
        });
    });

    describe('removeModifier()', () => {
        it('returns the action', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const modifier = createNumberModifier();

            action.addModifier(modifier);

            assert.equal(action.removeModifier(modifier), action);
        });

        it('removes the given modifier and keeps the order of the others', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const modifierA = createNumberModifier();
            const modifierB = createNumberModifier();
            const modifierC = createNumberModifier();

            action.addModifier(modifierA).addModifier(modifierB).addModifier(modifierC);
            action.removeModifier(modifierB);

            assert.deepEqual([...action.modifiers()], [modifierA, modifierC]);
        });

        it('removes every occurrence of a modifier that was added several times', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const modifierA = createNumberModifier();
            const modifierB = createNumberModifier();

            action.addModifier(modifierA).addModifier(modifierB).addModifier(modifierA);
            action.removeModifier(modifierA);

            assert.deepEqual([...action.modifiers()], [modifierB]);
        });

        it('throws for a modifier that the action does not hold', () => {
            const action = new InputAction(InputActionValueType.NUMBER);

            action.addModifier(createNumberModifier());

            assert.throws(() => action.removeModifier(createNumberModifier()), {
                name: 'RangeError',
                message: /^InputAction\.removeModifier: /,
            });
        });
    });

    describe('modifiers()', () => {
        it('yields nothing for a new action', () => {
            const action = new InputAction(InputActionValueType.NUMBER);

            assert.deepEqual([...action.modifiers()], []);
        });
    });

    describe('addTrigger()', () => {
        it('returns the action', () => {
            const action = new InputAction(InputActionValueType.NUMBER);

            assert.equal(action.addTrigger(new InputDownTrigger()), action);
        });

        it('keeps the triggers in the order of their addition', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const triggerA = new InputDownTrigger();
            const triggerB = new InputDownTrigger();

            action.addTrigger(triggerA).addTrigger(triggerB);

            assertArrayIdentical([...action.triggers()], [triggerA, triggerB]);
        });

        it('throws a TypeError for an object that has the shape of a trigger but no driver', () => {
            const action = new InputAction(InputActionValueType.NUMBER);

            assert.throws(() => action.addTrigger({ type: InputTriggerType.EXPLICIT }), {
                name: 'TypeError',
                message: /^InputAction\.addTrigger: expected a trigger of the library, /,
            });
        });

        it('throws a RangeError for a trigger that the action already holds', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const trigger = new InputDownTrigger();

            action.addTrigger(trigger);

            assert.throws(() => action.addTrigger(trigger), {
                name: 'RangeError',
                message: /^InputAction\.addTrigger: /,
            });
        });
    });

    describe('removeTrigger()', () => {
        it('returns the action', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const trigger = new InputDownTrigger();

            action.addTrigger(trigger);

            assert.equal(action.removeTrigger(trigger), action);
        });

        it('removes the given trigger and keeps the order of the others', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const triggerA = new InputDownTrigger();
            const triggerB = new InputDownTrigger();
            const triggerC = new InputDownTrigger();

            action.addTrigger(triggerA).addTrigger(triggerB).addTrigger(triggerC);
            action.removeTrigger(triggerB);

            assertArrayIdentical([...action.triggers()], [triggerA, triggerC]);
        });

        it('accepts the trigger again once it is removed', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const trigger = new InputDownTrigger();

            action.addTrigger(trigger).removeTrigger(trigger).addTrigger(trigger);

            assertArrayIdentical([...action.triggers()], [trigger]);
        });

        it('throws for a trigger that the action does not hold', () => {
            const action = new InputAction(InputActionValueType.NUMBER);

            action.addTrigger(new InputDownTrigger());

            assert.throws(() => action.removeTrigger(new InputDownTrigger()), {
                name: 'RangeError',
                message: /^InputAction\.removeTrigger: /,
            });
        });
    });

    describe('triggers()', () => {
        it('yields nothing for a new action', () => {
            const action = new InputAction(InputActionValueType.NUMBER);

            assert.deepEqual([...action.triggers()], []);
        });
    });
});
