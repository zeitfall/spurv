import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector2 } from '../math/index.ts';

import { InputSystemDeviceRegistry } from './input-system-device-registry.ts';
import { setInputDeviceDriver } from './input-device-drivers.ts';
import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { InputSystemControlArbiter } from './input-system-control-arbiter.ts';
import { InputMouseDeviceControl } from './input-mouse-device-control.ts';
import { InputControlSource } from './input-control-source.ts';
import { InputMappingContext } from './input-mapping-context.ts';
import { InputMapping } from './input-mapping.ts';
import { InputSystemMappingContextRegistry } from './input-system-mapping-context-registry.ts';
import { InputAction } from './input-action.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type {
    InputDevice,
    InputDeviceControl,
    InputControlReference,
} from './types.ts';

interface DeviceStub<T extends InputDeviceType> {
    values: Map<InputDeviceControl<T>, number>;
    vectors: Map<InputDeviceControl<T>, Vector2>;
}

function addDeviceStub<T extends InputDeviceType>(deviceRegistry: InputSystemDeviceRegistry, type: T) {
    const device: InputDevice<T> = { type };
    const stub: DeviceStub<T> = { values: new Map(), vectors: new Map() };

    setInputDeviceDriver(device, {
        attach: () => {},
        detach: () => {},
        purge: () => {},
        acceptRecord: () => true,
        getValue: (control) => stub.values.get(control) ?? 0,
        getValueMagnitude: (control) => {
            const vector = stub.vectors.get(control) ?? null;

            if (vector === null) {
                return Math.abs(stub.values.get(control) ?? 0);
            }

            return vector.length;
        },
        copyValueTo: (control, vector) => {
            const stubVector = stub.vectors.get(control) ?? null;

            if (stubVector === null) {
                return vector.set(0, 0);
            }

            return vector.copy(stubVector);
        },
    });

    deviceRegistry.addDevice(device);

    return stub;
}

function createSubject() {
    const deviceRegistry = new InputSystemDeviceRegistry();
    const mappingContextRegistry = new InputSystemMappingContextRegistry();
    const arbiter = new InputSystemControlArbiter(deviceRegistry, mappingContextRegistry);
    const keyboard = addDeviceStub(deviceRegistry, InputDeviceType.KEYBOARD);
    const mouse = addDeviceStub(deviceRegistry, InputDeviceType.MOUSE);

    return { mappingContextRegistry, arbiter, keyboard, mouse };
}

function createMapping() {
    const action = new InputAction(InputActionValueType.BOOLEAN);

    return new InputMapping(action, new InputControlSource({
        deviceType: InputDeviceType.KEYBOARD,
        control: InputKeyboardDeviceKey.SPACE,
    }));
}

function addMapping(mappingContextRegistry: InputSystemMappingContextRegistry, priority: number) {
    const mapping = createMapping();

    mappingContextRegistry.addMappingContext(priority, new InputMappingContext().addMapping(mapping));

    return mapping;
}

function createKeyReference(key: InputKeyboardDeviceKey) {
    return { deviceType: InputDeviceType.KEYBOARD, control: key };
}

function createMouseReference(control: InputMouseDeviceControl) {
    return { deviceType: InputDeviceType.MOUSE, control };
}

function claimKey(arbiter: InputSystemControlArbiter, mapping: InputMapping, key: InputKeyboardDeviceKey) {
    arbiter.prepareMappingControlReader(mapping).getValue(createKeyReference(key));
    arbiter.claimMappingControls(mapping);
}

function readKey(arbiter: InputSystemControlArbiter, mapping: InputMapping, key: InputKeyboardDeviceKey) {
    return arbiter.prepareMappingControlReader(mapping).getValue(createKeyReference(key));
}

function excludeControl(
    arbiter: InputSystemControlArbiter,
    mapping: InputMapping,
    controlReference: InputControlReference,
) {
    arbiter.prepareMappingControlReader(mapping).getValue(controlReference);
    arbiter.excludeMappingControls(mapping);
}

function readControl(
    arbiter: InputSystemControlArbiter,
    mapping: InputMapping,
    controlReference: InputControlReference,
) {
    return arbiter.prepareMappingControlReader(mapping).getValue(controlReference);
}

describe('InputSystemControlArbiter', () => {
    describe('prepareMappingControlReader()', () => {
        it('returns the same reader for every preparation of a mapping', () => {
            const { mappingContextRegistry, arbiter } = createSubject();
            const mapping = addMapping(mappingContextRegistry, 0);

            const readerA = arbiter.prepareMappingControlReader(mapping);
            const readerB = arbiter.prepareMappingControlReader(mapping);

            assert.equal(readerA, readerB);
        });

        it('returns a reader that yields the value of a control from the devices', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const mapping = addMapping(mappingContextRegistry, 0);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);

            assert.equal(readKey(arbiter, mapping, InputKeyboardDeviceKey.KEY_A), 1);
        });

        it('returns a reader that copies the value of a two-dimensional control from the devices', () => {
            const { mappingContextRegistry, arbiter, mouse } = createSubject();
            const mapping = addMapping(mappingContextRegistry, 0);
            const vector = new Vector2();

            mouse.vectors.set(InputMouseDeviceControl.DELTA, new Vector2(3, -4));

            const result = arbiter
                .prepareMappingControlReader(mapping)
                .copyValueTo(createMouseReference(InputMouseDeviceControl.DELTA), vector);

            assert.equal(result, vector);
            assert.deepEqual([vector.x, vector.y], [3, -4]);
        });

        it('throws an Error for a mapping that no context holds', () => {
            const { arbiter } = createSubject();

            assert.throws(() => arbiter.prepareMappingControlReader(createMapping()), {
                name: 'Error',
                message: /^InputSystemControlArbiter\.prepareMappingControlReader: /,
            });
        });

        it('throws an Error for a mapping of a context that the registry does not hold', () => {
            const { arbiter } = createSubject();
            const mapping = createMapping();

            new InputMappingContext().addMapping(mapping);

            assert.throws(() => arbiter.prepareMappingControlReader(mapping), {
                name: 'Error',
                message: /^InputSystemControlArbiter\.prepareMappingControlReader: /,
            });
        });

        it('forgets the controls that the reader recorded before the preparation', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const higherMapping = addMapping(mappingContextRegistry, 1);
            const lowerMapping = addMapping(mappingContextRegistry, 0);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            readKey(arbiter, higherMapping, InputKeyboardDeviceKey.KEY_A);
            arbiter.prepareMappingControlReader(higherMapping);
            arbiter.claimMappingControls(higherMapping);

            assert.equal(readKey(arbiter, lowerMapping, InputKeyboardDeviceKey.KEY_A), 1);
        });

        it('takes the priority that the context of the mapping has at the time of the preparation', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const claimingMapping = addMapping(mappingContextRegistry, 2);
            const readingMapping = createMapping();
            const readingContext = new InputMappingContext().addMapping(readingMapping);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            mappingContextRegistry.addMappingContext(3, readingContext);
            claimKey(arbiter, claimingMapping, InputKeyboardDeviceKey.KEY_A);

            const valueAbove = readKey(arbiter, readingMapping, InputKeyboardDeviceKey.KEY_A);

            mappingContextRegistry.removeMappingContext(readingContext);
            mappingContextRegistry.addMappingContext(1, readingContext);

            const valueBelow = readKey(arbiter, readingMapping, InputKeyboardDeviceKey.KEY_A);

            assert.deepEqual([valueAbove, valueBelow], [1, 0]);
        });
    });

    describe('claimMappingControls()', () => {
        it('withholds a claimed key from the mappings of a context of a lower priority', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const higherMapping = addMapping(mappingContextRegistry, 1);
            const lowerMapping = addMapping(mappingContextRegistry, 0);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            claimKey(arbiter, higherMapping, InputKeyboardDeviceKey.KEY_A);

            assert.equal(readKey(arbiter, lowerMapping, InputKeyboardDeviceKey.KEY_A), 0);
        });

        it('passes a claimed key to the mappings of a context of the same priority', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const claimingMapping = addMapping(mappingContextRegistry, 1);
            const readingMapping = addMapping(mappingContextRegistry, 1);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            claimKey(arbiter, claimingMapping, InputKeyboardDeviceKey.KEY_A);

            assert.equal(readKey(arbiter, readingMapping, InputKeyboardDeviceKey.KEY_A), 1);
        });

        it('passes a claimed key to the mappings of a context of a higher priority', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const lowerMapping = addMapping(mappingContextRegistry, 0);
            const higherMapping = addMapping(mappingContextRegistry, 1);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            claimKey(arbiter, lowerMapping, InputKeyboardDeviceKey.KEY_A);

            assert.equal(readKey(arbiter, higherMapping, InputKeyboardDeviceKey.KEY_A), 1);
        });

        it('claims only the controls that the reader yielded as nonzero', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const higherMapping = addMapping(mappingContextRegistry, 1);
            const lowerMapping = addMapping(mappingContextRegistry, 0);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);

            const higherReader = arbiter.prepareMappingControlReader(higherMapping);

            higherReader.getValue(createKeyReference(InputKeyboardDeviceKey.KEY_A));
            higherReader.getValue(createKeyReference(InputKeyboardDeviceKey.KEY_B));
            arbiter.claimMappingControls(higherMapping);
            keyboard.values.set(InputKeyboardDeviceKey.KEY_B, 1);

            assert.deepEqual([
                readKey(arbiter, lowerMapping, InputKeyboardDeviceKey.KEY_A),
                readKey(arbiter, lowerMapping, InputKeyboardDeviceKey.KEY_B),
            ], [0, 1]);
        });

        it('withholds a claimed two-dimensional control from the mappings of a context of a lower priority', () => {
            const { mappingContextRegistry, arbiter, mouse } = createSubject();
            const higherMapping = addMapping(mappingContextRegistry, 1);
            const lowerMapping = addMapping(mappingContextRegistry, 0);
            const deltaReference = createMouseReference(InputMouseDeviceControl.DELTA);
            const vector = new Vector2(5, 5);

            mouse.vectors.set(InputMouseDeviceControl.DELTA, new Vector2(3, -4));
            arbiter.prepareMappingControlReader(higherMapping).copyValueTo(deltaReference, new Vector2());
            arbiter.claimMappingControls(higherMapping);

            const result = arbiter.prepareMappingControlReader(lowerMapping).copyValueTo(deltaReference, vector);

            assert.equal(result, vector);
            assert.deepEqual([vector.x, vector.y], [0, 0]);
        });

        it('keeps the priority of a claim when a mapping of a lower priority claims the same key', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const highestMapping = addMapping(mappingContextRegistry, 2);
            const middleMapping = addMapping(mappingContextRegistry, 1);
            const lowestMapping = addMapping(mappingContextRegistry, 0);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            readKey(arbiter, lowestMapping, InputKeyboardDeviceKey.KEY_A);
            claimKey(arbiter, highestMapping, InputKeyboardDeviceKey.KEY_A);
            arbiter.claimMappingControls(lowestMapping);

            assert.equal(readKey(arbiter, middleMapping, InputKeyboardDeviceKey.KEY_A), 0);
        });

        it('claims nothing for a mapping whose reader has never been prepared', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const higherMapping = addMapping(mappingContextRegistry, 1);
            const lowerMapping = addMapping(mappingContextRegistry, 0);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            arbiter.claimMappingControls(higherMapping);

            assert.equal(readKey(arbiter, lowerMapping, InputKeyboardDeviceKey.KEY_A), 1);
        });
    });

    describe('excludeMappingControls()', () => {
        it('withholds a held control from the reader of the mapping', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const mapping = addMapping(mappingContextRegistry, 0);
            const keyReference = createKeyReference(InputKeyboardDeviceKey.KEY_A);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            excludeControl(arbiter, mapping, keyReference);

            assert.equal(readControl(arbiter, mapping, keyReference), 0);
        });

        it('passes the control to the mapping again once the control has been released', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const mapping = addMapping(mappingContextRegistry, 0);
            const keyReference = createKeyReference(InputKeyboardDeviceKey.KEY_A);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            excludeControl(arbiter, mapping, keyReference);
            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 0);
            readControl(arbiter, mapping, keyReference);
            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);

            assert.equal(readControl(arbiter, mapping, keyReference), 1);
        });

        it('withholds nothing from the readers of other mappings', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const excludingMapping = addMapping(mappingContextRegistry, 0);
            const readingMapping = addMapping(mappingContextRegistry, 0);
            const keyReference = createKeyReference(InputKeyboardDeviceKey.KEY_A);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            excludeControl(arbiter, excludingMapping, keyReference);

            assert.equal(readControl(arbiter, readingMapping, keyReference), 1);
        });

        it('excludes nothing for a control that the reader yielded as zero', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const mapping = addMapping(mappingContextRegistry, 0);
            const keyReference = createKeyReference(InputKeyboardDeviceKey.KEY_A);

            excludeControl(arbiter, mapping, keyReference);
            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);

            assert.equal(readControl(arbiter, mapping, keyReference), 1);
        });

        it('keeps the exclusions of the mapping when a later exclusion records nothing', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const mapping = addMapping(mappingContextRegistry, 0);
            const keyReference = createKeyReference(InputKeyboardDeviceKey.KEY_A);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            excludeControl(arbiter, mapping, keyReference);
            excludeControl(arbiter, mapping, keyReference);

            assert.equal(readControl(arbiter, mapping, keyReference), 0);
        });

        it('withholds an excluded control from the record, so the mapping cannot claim it', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const higherMapping = addMapping(mappingContextRegistry, 1);
            const lowerMapping = addMapping(mappingContextRegistry, 0);
            const keyReference = createKeyReference(InputKeyboardDeviceKey.KEY_A);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            excludeControl(arbiter, higherMapping, keyReference);
            readControl(arbiter, higherMapping, keyReference);
            arbiter.claimMappingControls(higherMapping);

            assert.equal(readControl(arbiter, lowerMapping, keyReference), 1);
        });

        it('withholds a held two-dimensional control until its magnitude is zero', () => {
            const { mappingContextRegistry, arbiter, mouse } = createSubject();
            const mapping = addMapping(mappingContextRegistry, 0);
            const deltaReference = createMouseReference(InputMouseDeviceControl.DELTA);
            const delta = new Vector2(3, -4);
            const vectorWhileMoving = new Vector2();
            const vectorAfterStop = new Vector2();

            mouse.vectors.set(InputMouseDeviceControl.DELTA, delta);
            arbiter.prepareMappingControlReader(mapping).copyValueTo(deltaReference, new Vector2());
            arbiter.excludeMappingControls(mapping);
            arbiter.prepareMappingControlReader(mapping).copyValueTo(deltaReference, vectorWhileMoving);
            delta.set(0, 0);
            arbiter.prepareMappingControlReader(mapping).copyValueTo(deltaReference, new Vector2());
            delta.set(1, 0);
            arbiter.prepareMappingControlReader(mapping).copyValueTo(deltaReference, vectorAfterStop);

            assert.deepEqual([
                [vectorWhileMoving.x, vectorWhileMoving.y],
                [vectorAfterStop.x, vectorAfterStop.y],
            ], [[0, 0], [1, 0]]);
        });
    });

    describe('releaseClaimedControls()', () => {
        it('releases the claim of a key once the key is released', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const higherMapping = addMapping(mappingContextRegistry, 1);
            const lowerMapping = addMapping(mappingContextRegistry, 0);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            claimKey(arbiter, higherMapping, InputKeyboardDeviceKey.KEY_A);
            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 0);
            arbiter.releaseClaimedControls();
            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);

            assert.equal(readKey(arbiter, lowerMapping, InputKeyboardDeviceKey.KEY_A), 1);
        });

        it('keeps the claim of a key that stays held', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const higherMapping = addMapping(mappingContextRegistry, 1);
            const lowerMapping = addMapping(mappingContextRegistry, 0);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            claimKey(arbiter, higherMapping, InputKeyboardDeviceKey.KEY_A);
            arbiter.releaseClaimedControls();

            assert.equal(readKey(arbiter, lowerMapping, InputKeyboardDeviceKey.KEY_A), 0);
        });

        it('releases the claim of a two-dimensional control once its magnitude is zero', () => {
            const { mappingContextRegistry, arbiter, mouse } = createSubject();
            const higherMapping = addMapping(mappingContextRegistry, 1);
            const lowerMapping = addMapping(mappingContextRegistry, 0);
            const deltaReference = createMouseReference(InputMouseDeviceControl.DELTA);
            const delta = new Vector2(3, -4);
            const vector = new Vector2();

            mouse.vectors.set(InputMouseDeviceControl.DELTA, delta);
            arbiter.prepareMappingControlReader(higherMapping).copyValueTo(deltaReference, new Vector2());
            arbiter.claimMappingControls(higherMapping);
            delta.set(0, 0);
            arbiter.releaseClaimedControls();
            delta.set(1, 0);
            arbiter.prepareMappingControlReader(lowerMapping).copyValueTo(deltaReference, vector);

            assert.deepEqual([vector.x, vector.y], [1, 0]);
        });

        it('checks each claimed control on the devices of its own type', () => {
            const { mappingContextRegistry, arbiter, keyboard, mouse } = createSubject();
            const higherMapping = addMapping(mappingContextRegistry, 1);
            const lowerMapping = addMapping(mappingContextRegistry, 0);
            const higherReader = arbiter.prepareMappingControlReader(higherMapping);
            const keyReference = createKeyReference(InputKeyboardDeviceKey.KEY_A);
            const buttonReference = createMouseReference(InputMouseDeviceControl.LEFT_BUTTON);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            mouse.values.set(InputMouseDeviceControl.LEFT_BUTTON, 1);
            higherReader.getValue(keyReference);
            higherReader.getValue(buttonReference);
            arbiter.claimMappingControls(higherMapping);
            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 0);
            arbiter.releaseClaimedControls();
            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);

            const keyValue = readControl(arbiter, lowerMapping, keyReference);
            const buttonValue = readControl(arbiter, lowerMapping, buttonReference);

            assert.deepEqual([keyValue, buttonValue], [1, 0]);
        });

        it('keeps the claim of a removed context until the key is released', () => {
            const { mappingContextRegistry, arbiter, keyboard } = createSubject();
            const higherMapping = createMapping();
            const higherContext = new InputMappingContext().addMapping(higherMapping);
            const lowerMapping = addMapping(mappingContextRegistry, 0);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);
            mappingContextRegistry.addMappingContext(1, higherContext);
            claimKey(arbiter, higherMapping, InputKeyboardDeviceKey.KEY_A);
            mappingContextRegistry.removeMappingContext(higherContext);
            arbiter.releaseClaimedControls();

            const valueWhileHeld = readKey(arbiter, lowerMapping, InputKeyboardDeviceKey.KEY_A);

            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 0);
            arbiter.releaseClaimedControls();
            keyboard.values.set(InputKeyboardDeviceKey.KEY_A, 1);

            const valueAfterRelease = readKey(arbiter, lowerMapping, InputKeyboardDeviceKey.KEY_A);

            assert.deepEqual([valueWhileHeld, valueAfterRelease], [0, 1]);
        });
    });
});
