import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SceneNode } from '../scene/index.ts';

import {
    InputSystem,
    InputKeyboardDevice,
    InputDeviceType,
    InputKeyboardDeviceKey,
    InputAxis3DSource,
    InputMappingContext,
    InputMapping,
    InputAction,
    InputActionValueType,
} from '../input/index.ts';

import { FlyControllerBehavior } from './fly-controller-behavior.ts';

import { assertArrayClose } from '../testing/index.ts';

function createKeyboardEvent(type: string, key: InputKeyboardDeviceKey) {
    const event = new Event(type);

    Object.defineProperties(event, {
        code: { value: key },
        repeat: { value: false },
        timeStamp: { value: 0 },
    });

    return event;
}

function createKeyReference(key: InputKeyboardDeviceKey) {
    return { deviceType: InputDeviceType.KEYBOARD, control: key };
}

function createSubject() {
    const eventTarget = new EventTarget() as unknown as GlobalEventHandlers & EventTarget;
    const action = new InputAction(InputActionValueType.VECTOR3);
    const system = new InputSystem();

    const mapping = new InputMapping(action, new InputAxis3DSource({
        left: [createKeyReference(InputKeyboardDeviceKey.KEY_A)],
        right: [createKeyReference(InputKeyboardDeviceKey.KEY_D)],
        up: [createKeyReference(InputKeyboardDeviceKey.SPACE)],
        down: [createKeyReference(InputKeyboardDeviceKey.SHIFT_LEFT)],
        backward: [createKeyReference(InputKeyboardDeviceKey.KEY_S)],
        forward: [createKeyReference(InputKeyboardDeviceKey.KEY_W)],
    }));

    system.addDevice(new InputKeyboardDevice(eventTarget));
    system.addMappingContext(0, new InputMappingContext().addMapping(mapping));

    const behavior = new FlyControllerBehavior(system.getActionState(action));
    const node = new SceneNode();

    const press = (...keys: InputKeyboardDeviceKey[]) => {
        for (const key of keys) {
            eventTarget.dispatchEvent(createKeyboardEvent('keydown', key));
        }

        system.update();
    };

    const release = (...keys: InputKeyboardDeviceKey[]) => {
        for (const key of keys) {
            eventTarget.dispatchEvent(createKeyboardEvent('keyup', key));
        }

        system.update();
    };

    return { behavior, node, press, release };
}

describe('FlyControllerBehavior', () => {
    describe('constructor()', () => {
        it('starts at rest', () => {
            const { behavior } = createSubject();

            assert.deepEqual(behavior.velocity.writeToArray([]), [0, 0, 0]);
        });

        it('starts at a speed of 8 meters per second', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.speed, 8);
        });

        it('starts without damping', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.dampingRate, Infinity);
        });
    });

    describe('velocity', () => {
        it('returns the same instance on every access', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.velocity, behavior.velocity);
        });
    });

    describe('setSpeed()', () => {
        it('assigns the speed', () => {
            const { behavior } = createSubject();

            behavior.setSpeed(3);

            assert.equal(behavior.speed, 3);
        });

        it('accepts a zero speed', () => {
            const { behavior } = createSubject();

            behavior.setSpeed(0);

            assert.equal(behavior.speed, 0);
        });

        it('throws a RangeError for a speed that is negative or not finite', () => {
            const { behavior } = createSubject();

            for (const speed of [-1, NaN, Infinity]) {
                assert.throws(() => behavior.setSpeed(speed), {
                    name: 'RangeError',
                    message: /^FlyControllerBehavior\.setSpeed: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setSpeed(1), behavior);
        });
    });

    describe('setDampingRate()', () => {
        it('assigns the damping rate', () => {
            const { behavior } = createSubject();

            behavior.setDampingRate(2);

            assert.equal(behavior.dampingRate, 2);
        });

        it('accepts an infinite rate', () => {
            const { behavior } = createSubject();

            behavior.setDampingRate(2).setDampingRate(Infinity);

            assert.equal(behavior.dampingRate, Infinity);
        });

        it('throws a RangeError for a rate that is not positive', () => {
            const { behavior } = createSubject();

            for (const dampingRate of [0, -1, NaN]) {
                assert.throws(() => behavior.setDampingRate(dampingRate), {
                    name: 'RangeError',
                    message: /^FlyControllerBehavior\.setDampingRate: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setDampingRate(1), behavior);
        });
    });

    describe('attachedCallback()', () => {
        it('sets the velocity to zero', () => {
            const { behavior, node } = createSubject();

            behavior.velocity.set(1, 2, 3);
            behavior.attachedCallback(node);

            assert.deepEqual(behavior.velocity.writeToArray([]), [0, 0, 0]);
        });
    });

    describe('update()', () => {
        it('moves the node forward by the speed over the duration without damping', () => {
            const { behavior, node, press } = createSubject();

            behavior.setSpeed(2);
            press(InputKeyboardDeviceKey.KEY_W);
            behavior.update(node, 0.5);

            assertArrayClose(node.transform.position.writeToArray([]), [0, 0, -1]);
            assertArrayClose(behavior.velocity.writeToArray([]), [0, 0, -2]);
        });

        it('adds the displacement to the position of the node', () => {
            const { behavior, node, press } = createSubject();

            behavior.setSpeed(2);
            node.transform.position.set(1, 2, 3);
            press(InputKeyboardDeviceKey.KEY_D);
            behavior.update(node, 0.5);

            assertArrayClose(node.transform.position.writeToArray([]), [2, 2, 3]);
        });

        it('turns the horizontal motion with the yaw of the node', () => {
            const { behavior, node, press } = createSubject();

            behavior.setSpeed(1);
            node.transform.rotation.setFromYawPitch(Math.PI / 2, 0);
            press(InputKeyboardDeviceKey.KEY_W);
            behavior.update(node, 1);

            assertArrayClose(node.transform.position.writeToArray([]), [-1, 0, 0]);
        });

        it('holds the velocity in the space of the parent', () => {
            const { behavior, node, press } = createSubject();

            behavior.setSpeed(1);
            node.transform.rotation.setFromYawPitch(Math.PI / 2, 0);
            press(InputKeyboardDeviceKey.KEY_W);
            behavior.update(node, 1);

            assertArrayClose(behavior.velocity.writeToArray([]), [-1, 0, 0]);
        });

        it('moves the node forward where it looks under a pitch', () => {
            const { behavior, node, press } = createSubject();

            behavior.setSpeed(1);
            node.transform.rotation.setFromYawPitch(0, Math.PI / 4);
            press(InputKeyboardDeviceKey.KEY_W);
            behavior.update(node, 1);

            assertArrayClose(node.transform.position.writeToArray([]), [0, Math.SQRT1_2, -Math.SQRT1_2]);
        });

        it('moves the node vertically under a pitch', () => {
            const { behavior, node, press } = createSubject();

            behavior.setSpeed(1);
            node.transform.rotation.setFromYawPitch(0.5, Math.PI / 4);
            press(InputKeyboardDeviceKey.SPACE);
            behavior.update(node, 1);

            assertArrayClose(node.transform.position.writeToArray([]), [0, 1, 0]);
        });

        it('moves the node to the right horizontally under a yaw and a pitch', () => {
            const { behavior, node, press } = createSubject();

            behavior.setSpeed(1);
            node.transform.rotation.setFromYawPitch(Math.PI / 2, Math.PI / 4);
            press(InputKeyboardDeviceKey.KEY_D);
            behavior.update(node, 1);

            assertArrayClose(node.transform.position.writeToArray([]), [0, 0, -1]);
        });

        it('leaves the node and the velocity unchanged over a zero duration', () => {
            const { behavior, node, press } = createSubject();

            behavior.setSpeed(1).setDampingRate(2);
            press(InputKeyboardDeviceKey.KEY_W);
            behavior.update(node, 0);

            assertArrayClose(node.transform.position.writeToArray([]), [0, 0, 0]);
            assertArrayClose(behavior.velocity.writeToArray([]), [0, 0, 0]);
        });

        it('brings the velocity toward the target by exponential damping', () => {
            const { behavior, node, press } = createSubject();

            behavior.setSpeed(4).setDampingRate(2);
            press(InputKeyboardDeviceKey.KEY_W);
            behavior.update(node, 0.5);

            assertArrayClose(behavior.velocity.writeToArray([]), [0, 0, -4 * (1 - Math.exp(-1))]);
        });

        it('moves the node by the exact displacement of the damped velocity', () => {
            const { behavior, node, press } = createSubject();

            behavior.setSpeed(4).setDampingRate(2);
            press(InputKeyboardDeviceKey.KEY_W);
            behavior.update(node, 0.5);

            assertArrayClose(node.transform.position.writeToArray([]), [0, 0, -2 * Math.exp(-1)]);
        });

        it('reaches the same state in one update as in several shorter ones', () => {
            const subjectA = createSubject();
            const subjectB = createSubject();

            subjectA.behavior.setSpeed(4).setDampingRate(3);
            subjectA.press(InputKeyboardDeviceKey.KEY_W, InputKeyboardDeviceKey.SPACE);
            subjectA.behavior.update(subjectA.node, 1);

            subjectB.behavior.setSpeed(4).setDampingRate(3);
            subjectB.press(InputKeyboardDeviceKey.KEY_W, InputKeyboardDeviceKey.SPACE);

            for (let i = 0; i < 10; i++) {
                subjectB.behavior.update(subjectB.node, 0.1);
            }

            const expectedPosition = [0, 4 * (2 + Math.exp(-3)) / 3, -4 * (2 + Math.exp(-3)) / 3];
            const expectedVelocity = [0, 4 * (1 - Math.exp(-3)), -4 * (1 - Math.exp(-3))];

            for (const { behavior, node } of [subjectA, subjectB]) {
                assertArrayClose(node.transform.position.writeToArray([]), expectedPosition);
                assertArrayClose(behavior.velocity.writeToArray([]), expectedVelocity);
            }
        });

        it('brings the node to rest at the distance that the input covers without damping', () => {
            const { behavior, node, press, release } = createSubject();

            behavior.setSpeed(2).setDampingRate(4);
            press(InputKeyboardDeviceKey.KEY_W);
            behavior.update(node, 0.5);
            release(InputKeyboardDeviceKey.KEY_W);

            for (let i = 0; i < 100; i++) {
                behavior.update(node, 0.1);
            }

            assertArrayClose(node.transform.position.writeToArray([]), [0, 0, -1]);
            assertArrayClose(behavior.velocity.writeToArray([]), [0, 0, 0]);
        });

        it('moves the node by the written velocity divided by the damping rate without input', () => {
            const { behavior, node, press } = createSubject();

            behavior.setDampingRate(5);
            behavior.velocity.set(1, 1, 0);
            press();

            for (let i = 0; i < 100; i++) {
                behavior.update(node, 0.1);
            }

            assertArrayClose(node.transform.position.writeToArray([]), [0.2, 0.2, 0]);
            assertArrayClose(behavior.velocity.writeToArray([]), [0, 0, 0]);
        });

        it('ignores a written velocity without damping', () => {
            const { behavior, node, press } = createSubject();

            behavior.velocity.set(1, 1, 0);
            press();
            behavior.update(node, 1);

            assertArrayClose(node.transform.position.writeToArray([]), [0, 0, 0]);
            assertArrayClose(behavior.velocity.writeToArray([]), [0, 0, 0]);
        });
    });
});
