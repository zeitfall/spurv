import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputSystemEvaluator } from './input-system-evaluator.ts';
import { InputSystemDeviceRegistry } from './input-system-device-registry.ts';
import { setInputDeviceDriver } from './input-device-drivers.ts';
import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { InputSystemControlArbiter } from './input-system-control-arbiter.ts';
import { InputControlSource } from './input-control-source.ts';
import { InputChordTrigger } from './input-chord-trigger.ts';
import { InputPressedTrigger } from './input-pressed-trigger.ts';
import { InputMappingContext } from './input-mapping-context.ts';
import { InputMapping } from './input-mapping.ts';
import { InputSystemMappingContextRegistry } from './input-system-mapping-context-registry.ts';
import { InputAction } from './input-action.ts';
import { InputActionPhase } from './input-action-phase.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type { InputDevice } from './types.ts';

type KeyboardDevice = InputDevice<typeof InputDeviceType.KEYBOARD>;

function addKeyboardStub(deviceRegistry: InputSystemDeviceRegistry) {
    const device: KeyboardDevice = { type: InputDeviceType.KEYBOARD };
    const values = new Map<InputKeyboardDeviceKey, number>();

    setInputDeviceDriver(device, {
        attach: () => {},
        detach: () => {},
        purge: () => {},
        acceptRecord: () => true,
        getValue: (key) => values.get(key) ?? 0,
        getValueMagnitude: (key) => values.get(key) ?? 0,
        copyValueTo: (_key, vector) => vector.set(0, 0),
    });

    deviceRegistry.addDevice(device);

    return values;
}

function createSubject() {
    const deviceRegistry = new InputSystemDeviceRegistry();
    const mappingContextRegistry = new InputSystemMappingContextRegistry();
    const controlArbiter = new InputSystemControlArbiter(deviceRegistry, mappingContextRegistry);
    const evaluator = new InputSystemEvaluator(mappingContextRegistry, controlArbiter);
    const keyboard = addKeyboardStub(deviceRegistry);

    return { mappingContextRegistry, evaluator, keyboard };
}

function createNumberAction() {
    return new InputAction(InputActionValueType.NUMBER);
}

function createKeyMapping(action: InputAction<typeof InputActionValueType.NUMBER>, key: InputKeyboardDeviceKey) {
    return new InputMapping(action, new InputControlSource({ deviceType: InputDeviceType.KEYBOARD, control: key }));
}

function createKeyContext(action: InputAction<typeof InputActionValueType.NUMBER>, key: InputKeyboardDeviceKey) {
    return new InputMappingContext().addMapping(createKeyMapping(action, key));
}

describe('InputSystemEvaluator', () => {
    describe('excludeMappingContextControls()', () => {
        it('withholds a held key from the mappings of the context', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const action = createNumberAction();
            const context = createKeyContext(action, InputKeyboardDeviceKey.SPACE);

            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);
            mappingContextRegistry.addMappingContext(0, context);

            evaluator.excludeMappingContextControls(context);
            evaluator.update();

            assert.equal(evaluator.getActionState(action).phase, InputActionPhase.IDLE);
            assert.equal(evaluator.getActionState(action).value, 0);
        });

        it('passes the key to the mappings of the context once the key has been released and pressed again', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const action = createNumberAction();
            const context = createKeyContext(action, InputKeyboardDeviceKey.SPACE);

            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);
            mappingContextRegistry.addMappingContext(0, context);
            evaluator.excludeMappingContextControls(context);
            evaluator.update();

            keyboard.set(InputKeyboardDeviceKey.SPACE, 0);
            evaluator.update();
            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);
            evaluator.update();

            assert.equal(evaluator.getActionState(action).phase, InputActionPhase.TRIGGERED);
        });

        it('withholds nothing from the mappings of another context', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const actionA = createNumberAction();
            const actionB = createNumberAction();
            const contextA = createKeyContext(actionA, InputKeyboardDeviceKey.SPACE);
            const contextB = createKeyContext(actionB, InputKeyboardDeviceKey.SPACE);

            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);
            mappingContextRegistry.addMappingContext(0, contextA);
            mappingContextRegistry.addMappingContext(0, contextB);

            evaluator.excludeMappingContextControls(contextA);
            evaluator.update();

            assert.equal(evaluator.getActionState(actionA).phase, InputActionPhase.IDLE);
            assert.equal(evaluator.getActionState(actionB).phase, InputActionPhase.TRIGGERED);
        });

        it('withholds nothing for a key that is released', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const action = createNumberAction();
            const context = createKeyContext(action, InputKeyboardDeviceKey.SPACE);

            mappingContextRegistry.addMappingContext(0, context);
            evaluator.excludeMappingContextControls(context);

            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);
            evaluator.update();

            assert.equal(evaluator.getActionState(action).phase, InputActionPhase.TRIGGERED);
        });
    });

    describe('getActionState()', () => {
        it('returns a state in the phase IDLE for an action that no context maps', () => {
            const { evaluator } = createSubject();
            const action = createNumberAction();

            const state = evaluator.getActionState(action);

            assert.equal(state.phase, InputActionPhase.IDLE);
            assert.equal(state.value, 0);
        });

        it('returns the same state for the same action', () => {
            const { evaluator } = createSubject();
            const action = createNumberAction();

            assert.equal(evaluator.getActionState(action), evaluator.getActionState(action));
        });

        it('returns the state that the updates change', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const action = createNumberAction();
            const state = evaluator.getActionState(action);

            mappingContextRegistry.addMappingContext(0, createKeyContext(action, InputKeyboardDeviceKey.SPACE));
            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);
            evaluator.update();

            assert.equal(state.phase, InputActionPhase.TRIGGERED);
        });

        it('returns distinct states for the same action in distinct evaluators', () => {
            const { evaluator: evaluatorA } = createSubject();
            const { evaluator: evaluatorB } = createSubject();
            const action = createNumberAction();

            assert.notEqual(evaluatorA.getActionState(action), evaluatorB.getActionState(action));
        });
    });

    describe('update()', () => {
        it('writes the value and the phase of a triggered mapping into the state of its action', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const action = createNumberAction();

            mappingContextRegistry.addMappingContext(0, createKeyContext(action, InputKeyboardDeviceKey.SPACE));
            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);

            evaluator.update();

            assert.equal(evaluator.getActionState(action).value, 1);
            assert.equal(evaluator.getActionState(action).phase, InputActionPhase.TRIGGERED);
            assert.equal(evaluator.getActionState(action).started, true);
        });

        it('completes an action once the registry no longer holds the context that feeds it', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const action = createNumberAction();
            const context = createKeyContext(action, InputKeyboardDeviceKey.SPACE);

            mappingContextRegistry.addMappingContext(0, context);
            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);
            evaluator.update();

            mappingContextRegistry.removeMappingContext(context);
            evaluator.update();

            assert.equal(evaluator.getActionState(action).value, 0);
            assert.equal(evaluator.getActionState(action).phase, InputActionPhase.IDLE);
            assert.equal(evaluator.getActionState(action).completed, true);
        });

        it('evaluates the mappings of a higher priority first, so a lower mapping reads a claimed key as zero', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const lowAction = createNumberAction();
            const highAction = createNumberAction();

            mappingContextRegistry.addMappingContext(0, createKeyContext(lowAction, InputKeyboardDeviceKey.SPACE));
            mappingContextRegistry.addMappingContext(1, createKeyContext(highAction, InputKeyboardDeviceKey.SPACE));
            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);

            evaluator.update();

            assert.equal(evaluator.getActionState(highAction).phase, InputActionPhase.TRIGGERED);
            assert.equal(evaluator.getActionState(lowAction).phase, InputActionPhase.IDLE);
        });

        it('claims nothing for a mapping that stays idle', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const lowAction = createNumberAction();
            const highAction = createNumberAction();
            const chordAction = createNumberAction();
            const highMapping = createKeyMapping(highAction, InputKeyboardDeviceKey.SPACE);

            highMapping.addTrigger(new InputChordTrigger(chordAction));
            mappingContextRegistry.addMappingContext(0, createKeyContext(lowAction, InputKeyboardDeviceKey.SPACE));
            mappingContextRegistry.addMappingContext(1, new InputMappingContext().addMapping(highMapping));
            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);

            evaluator.update();

            assert.equal(evaluator.getActionState(highAction).phase, InputActionPhase.IDLE);
            assert.equal(evaluator.getActionState(lowAction).phase, InputActionPhase.TRIGGERED);
        });

        it('gives the triggers of a mapping the magnitude of the previous update', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const action = createNumberAction();
            const mapping = createKeyMapping(action, InputKeyboardDeviceKey.SPACE);

            mapping.addTrigger(new InputPressedTrigger());
            mappingContextRegistry.addMappingContext(0, new InputMappingContext().addMapping(mapping));
            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);
            evaluator.update();

            evaluator.update();

            assert.equal(evaluator.getActionState(action).phase, InputActionPhase.IDLE);
        });

        it('gives the triggers a previous magnitude of zero after an update that did not evaluate the mapping', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const action = createNumberAction();
            const mapping = createKeyMapping(action, InputKeyboardDeviceKey.SPACE);
            const context = new InputMappingContext().addMapping(mapping);

            mapping.addTrigger(new InputPressedTrigger());
            mappingContextRegistry.addMappingContext(0, context);
            keyboard.set(InputKeyboardDeviceKey.SPACE, 1);
            evaluator.update();
            mappingContextRegistry.removeMappingContext(context);
            evaluator.update();

            mappingContextRegistry.addMappingContext(0, context);
            evaluator.update();

            assert.equal(evaluator.getActionState(action).phase, InputActionPhase.TRIGGERED);
        });

        it('evaluates the action of a chord before the mapping that holds the chord', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const action = createNumberAction();
            const chordAction = createNumberAction();
            const mapping = createKeyMapping(action, InputKeyboardDeviceKey.KEY_S);

            mapping.addTrigger(new InputChordTrigger(chordAction));
            mappingContextRegistry.addMappingContext(1, new InputMappingContext().addMapping(mapping));

            mappingContextRegistry.addMappingContext(
                0,
                createKeyContext(chordAction, InputKeyboardDeviceKey.CONTROL_LEFT),
            );

            keyboard.set(InputKeyboardDeviceKey.KEY_S, 1);
            keyboard.set(InputKeyboardDeviceKey.CONTROL_LEFT, 1);

            evaluator.update();

            assert.equal(evaluator.getActionState(action).phase, InputActionPhase.TRIGGERED);
        });

        it('evaluates an action that a chord requests only once in an update', () => {
            const { mappingContextRegistry, evaluator, keyboard } = createSubject();
            const action = createNumberAction();
            const chordAction = createNumberAction();
            const mapping = createKeyMapping(action, InputKeyboardDeviceKey.KEY_S);

            mapping.addTrigger(new InputChordTrigger(chordAction));
            mappingContextRegistry.addMappingContext(1, new InputMappingContext().addMapping(mapping));

            mappingContextRegistry.addMappingContext(
                0,
                createKeyContext(chordAction, InputKeyboardDeviceKey.CONTROL_LEFT),
            );

            keyboard.set(InputKeyboardDeviceKey.KEY_S, 1);
            keyboard.set(InputKeyboardDeviceKey.CONTROL_LEFT, 1);

            evaluator.update();

            assert.equal(evaluator.getActionState(chordAction).started, true);
        });
    });
});
