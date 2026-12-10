import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector3 } from '../math/index.ts';

import { SceneNode } from '../scene/index.ts';

import {
    InputSystem,
    InputMouseDevice,
    InputDeviceType,
    InputMouseDeviceControl,
    InputControlSource,
    InputMappingContext,
    InputMapping,
    InputAction,
    InputActionValueType,
} from '../input/index.ts';

import { LookControllerBehavior } from './look-controller-behavior.ts';

import { assertClose, assertArrayClose } from '../testing/index.ts';

const INVALID_PITCHES = Object.freeze([Math.PI / 2 + 1e-9, -Math.PI / 2 - 1e-9, NaN]);

function createMouseMoveEvent(movementX: number, movementY: number) {
    const event = new Event('mousemove');

    Object.defineProperties(event, {
        button: { value: 0 },
        buttons: { value: 0 },
        movementX: { value: movementX },
        movementY: { value: movementY },
    });

    return event;
}

function createSubject() {
    const eventTarget = new EventTarget() as unknown as GlobalEventHandlers & EventTarget;
    const action = new InputAction(InputActionValueType.VECTOR2);
    const system = new InputSystem();

    const mapping = new InputMapping(action, new InputControlSource({
        deviceType: InputDeviceType.MOUSE,
        control: InputMouseDeviceControl.DELTA,
    }));

    system.addDevice(new InputMouseDevice(eventTarget));
    system.addMappingContext(0, new InputMappingContext().addMapping(mapping));

    const behavior = new LookControllerBehavior(system.getActionState(action));
    const node = new SceneNode();

    const move = (yawIncrement: number, pitchIncrement: number) => {
        eventTarget.dispatchEvent(createMouseMoveEvent(yawIncrement, -pitchIncrement));
        system.update();
    };

    return { behavior, node, move };
}

function computeForwardDirection(node: SceneNode) {
    return new Vector3(0, 0, -1).rotate(node.transform.rotation).writeToArray([]);
}

function computeRightDirection(node: SceneNode) {
    return new Vector3(1, 0, 0).rotate(node.transform.rotation).writeToArray([]);
}

describe('LookControllerBehavior', () => {
    describe('constructor()', () => {
        it('starts at a yaw and a pitch of zero', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.yaw, 0);
            assert.equal(behavior.pitch, 0);
        });

        it('starts without a limit of the yaw', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.minYaw, -Infinity);
            assert.equal(behavior.maxYaw, Infinity);
        });

        it('starts with the pitch limited to the vertical', () => {
            const { behavior } = createSubject();

            assertClose(behavior.minPitch, -Math.PI / 2);
            assertClose(behavior.maxPitch, Math.PI / 2);
        });

        it('starts without damping', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.dampingRate, Infinity);
        });
    });

    describe('setYaw()', () => {
        it('assigns the yaw without damping', () => {
            const { behavior } = createSubject();

            behavior.setDampingRate(1).setYaw(1.5);

            assert.equal(behavior.yaw, 1.5);
        });

        it('assigns the target of the damping as well', () => {
            const { behavior, node, move } = createSubject();

            behavior.setDampingRate(1).setYaw(1.5);
            move(0, 0);
            behavior.update(node, 1);

            assertClose(behavior.yaw, 1.5);
        });

        it('limits the yaw to its range', () => {
            const { behavior } = createSubject();

            behavior.setMinYaw(-1).setMaxYaw(1).setYaw(2);

            assert.equal(behavior.yaw, 1);
        });

        it('throws a RangeError for a yaw that is not finite', () => {
            const { behavior } = createSubject();

            for (const yaw of [NaN, Infinity, -Infinity]) {
                assert.throws(() => behavior.setYaw(yaw), {
                    name: 'RangeError',
                    message: /^LookControllerBehavior\.setYaw: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setYaw(0), behavior);
        });
    });

    describe('setPitch()', () => {
        it('assigns the pitch without damping', () => {
            const { behavior } = createSubject();

            behavior.setDampingRate(1).setPitch(0.5);

            assert.equal(behavior.pitch, 0.5);
        });

        it('assigns the target of the damping as well', () => {
            const { behavior, node, move } = createSubject();

            behavior.setDampingRate(1).setPitch(0.5);
            move(0, 0);
            behavior.update(node, 1);

            assertClose(behavior.pitch, 0.5);
        });

        it('limits the pitch to its range', () => {
            const { behavior } = createSubject();

            behavior.setMinPitch(-0.25).setMaxPitch(0.25).setPitch(0.5);

            assert.equal(behavior.pitch, 0.25);
        });

        it('accepts a vertical pitch', () => {
            const { behavior } = createSubject();

            assert.doesNotThrow(() => behavior.setPitch(Math.PI / 2));
            assert.doesNotThrow(() => behavior.setPitch(-Math.PI / 2));
        });

        it('throws a RangeError for a pitch beyond the vertical or NaN', () => {
            const { behavior } = createSubject();

            for (const pitch of INVALID_PITCHES) {
                assert.throws(() => behavior.setPitch(pitch), {
                    name: 'RangeError',
                    message: /^LookControllerBehavior\.setPitch: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setPitch(0), behavior);
        });
    });

    describe('setMinYaw()', () => {
        it('assigns the lower limit of the yaw', () => {
            const { behavior } = createSubject();

            behavior.setMinYaw(-1);

            assert.equal(behavior.minYaw, -1);
        });

        it('accepts an infinite limit', () => {
            const { behavior } = createSubject();

            behavior.setMinYaw(-1).setMinYaw(-Infinity).setYaw(-10);

            assert.equal(behavior.yaw, -10);
        });

        it('holds the yaw at the maximum when the minimum exceeds it', () => {
            const { behavior } = createSubject();

            behavior.setMinYaw(1).setMaxYaw(-1).setYaw(0);

            assert.equal(behavior.yaw, -1);
        });

        it('throws a RangeError for NaN or positive infinity', () => {
            const { behavior } = createSubject();

            for (const minYaw of [NaN, Infinity]) {
                assert.throws(() => behavior.setMinYaw(minYaw), {
                    name: 'RangeError',
                    message: /^LookControllerBehavior\.setMinYaw: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setMinYaw(0), behavior);
        });
    });

    describe('setMaxYaw()', () => {
        it('assigns the upper limit of the yaw', () => {
            const { behavior } = createSubject();

            behavior.setMaxYaw(1);

            assert.equal(behavior.maxYaw, 1);
        });

        it('accepts an infinite limit', () => {
            const { behavior } = createSubject();

            behavior.setMaxYaw(1).setMaxYaw(Infinity).setYaw(10);

            assert.equal(behavior.yaw, 10);
        });

        it('throws a RangeError for NaN or negative infinity', () => {
            const { behavior } = createSubject();

            for (const maxYaw of [NaN, -Infinity]) {
                assert.throws(() => behavior.setMaxYaw(maxYaw), {
                    name: 'RangeError',
                    message: /^LookControllerBehavior\.setMaxYaw: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setMaxYaw(0), behavior);
        });
    });

    describe('setMinPitch()', () => {
        it('assigns the lower limit of the pitch', () => {
            const { behavior } = createSubject();

            behavior.setMinPitch(-0.5);

            assert.equal(behavior.minPitch, -0.5);
        });

        it('holds the pitch at the maximum when the minimum exceeds it', () => {
            const { behavior } = createSubject();

            behavior.setMinPitch(0.5).setMaxPitch(-0.5).setPitch(0);

            assert.equal(behavior.pitch, -0.5);
        });

        it('throws a RangeError for a pitch beyond the vertical or NaN', () => {
            const { behavior } = createSubject();

            for (const pitch of INVALID_PITCHES) {
                assert.throws(() => behavior.setMinPitch(pitch), {
                    name: 'RangeError',
                    message: /^LookControllerBehavior\.setMinPitch: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setMinPitch(0), behavior);
        });
    });

    describe('setMaxPitch()', () => {
        it('assigns the upper limit of the pitch', () => {
            const { behavior } = createSubject();

            behavior.setMaxPitch(0.5);

            assert.equal(behavior.maxPitch, 0.5);
        });

        it('throws a RangeError for a pitch beyond the vertical or NaN', () => {
            const { behavior } = createSubject();

            for (const pitch of INVALID_PITCHES) {
                assert.throws(() => behavior.setMaxPitch(pitch), {
                    name: 'RangeError',
                    message: /^LookControllerBehavior\.setMaxPitch: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setMaxPitch(0), behavior);
        });
    });

    describe('setDampingRate()', () => {
        it('assigns the damping rate', () => {
            const { behavior } = createSubject();

            behavior.setDampingRate(5);

            assert.equal(behavior.dampingRate, 5);
        });

        it('accepts an infinite rate', () => {
            const { behavior } = createSubject();

            behavior.setDampingRate(5).setDampingRate(Infinity);

            assert.equal(behavior.dampingRate, Infinity);
        });

        it('throws a RangeError for a rate that is not positive', () => {
            const { behavior } = createSubject();

            for (const dampingRate of [0, -1, NaN]) {
                assert.throws(() => behavior.setDampingRate(dampingRate), {
                    name: 'RangeError',
                    message: /^LookControllerBehavior\.setDampingRate: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setDampingRate(1), behavior);
        });
    });

    describe('attachedCallback()', () => {
        it('reads the angles from the rotation of the node', () => {
            const { behavior, node } = createSubject();

            node.transform.rotation.setFromYawPitch(0.5, 0.25);
            behavior.attachedCallback(node);

            assertClose(behavior.yaw, 0.5);
            assertClose(behavior.pitch, 0.25);
        });

        it('limits the angles that it reads to their ranges', () => {
            const { behavior, node } = createSubject();

            behavior.setMaxYaw(0.25).setMaxPitch(0.125);
            node.transform.rotation.setFromYawPitch(0.5, 0.25);
            behavior.attachedCallback(node);

            assertClose(behavior.yaw, 0.25);
            assertClose(behavior.pitch, 0.125);
        });

        it('reads the yaw between minus pi and pi before it limits the yaw to its range', () => {
            const { behavior, node } = createSubject();

            behavior.setMinYaw(Math.PI / 2).setMaxYaw(3 * Math.PI / 2);
            node.transform.rotation.setFromYawPitch(5 * Math.PI / 4, 0);
            behavior.attachedCallback(node);

            assertClose(behavior.yaw, Math.PI / 2);
        });

        it('keeps the rotation of the node in a damped update without input', () => {
            const { behavior, node, move } = createSubject();

            behavior.setDampingRate(1);
            node.transform.rotation.setFromYawPitch(0.5, 0.25);
            behavior.attachedCallback(node);
            move(0, 0);
            behavior.update(node, 1);

            assertClose(behavior.yaw, 0.5);
            assertClose(behavior.pitch, 0.25);
        });
    });

    describe('update()', () => {
        it('adds the increments of the input to the angles', () => {
            const { behavior, node, move } = createSubject();

            behavior.attachedCallback(node);
            move(0.25, 0.5);
            behavior.update(node, 0.1);

            assertClose(behavior.yaw, 0.25);
            assertClose(behavior.pitch, 0.5);
        });

        it('accumulates the increments of consecutive updates', () => {
            const { behavior, node, move } = createSubject();

            behavior.attachedCallback(node);
            move(0.25, 0);
            behavior.update(node, 0.1);
            move(0.5, 0);
            behavior.update(node, 0.1);

            assertClose(behavior.yaw, 0.75);
        });

        it('keeps the angles in an update without input', () => {
            const { behavior, node, move } = createSubject();

            behavior.attachedCallback(node);
            move(0.25, 0.5);
            behavior.update(node, 0.1);
            move(0, 0);
            behavior.update(node, 0.1);

            assertClose(behavior.yaw, 0.25);
            assertClose(behavior.pitch, 0.5);
        });

        it('accumulates the yaw beyond one turn', () => {
            const { behavior, node, move } = createSubject();

            behavior.attachedCallback(node);
            move(4, 0);
            behavior.update(node, 0.1);
            move(4, 0);
            behavior.update(node, 0.1);

            assertClose(behavior.yaw, 8);
        });

        it('limits the yaw to its range before further increments', () => {
            const { behavior, node, move } = createSubject();

            behavior.setMaxYaw(0.5).attachedCallback(node);
            move(1, 0);
            behavior.update(node, 0.1);
            move(-0.25, 0);
            behavior.update(node, 0.1);

            assertClose(behavior.yaw, 0.25);
        });

        it('limits the pitch to its range before further increments', () => {
            const { behavior, node, move } = createSubject();

            behavior.setMaxPitch(0.5).attachedCallback(node);
            move(0, 1);
            behavior.update(node, 0.1);
            move(0, -0.25);
            behavior.update(node, 0.1);

            assertClose(behavior.pitch, 0.25);
        });

        it('limits the pitch to the vertical by default', () => {
            const { behavior, node, move } = createSubject();

            behavior.attachedCallback(node);
            move(0, Math.PI);
            behavior.update(node, 0.1);

            assertClose(behavior.pitch, Math.PI / 2);
        });

        it('approaches the input by the damping over the duration', () => {
            const { behavior, node, move } = createSubject();

            behavior.setDampingRate(Math.LN2).attachedCallback(node);
            move(1, 0);
            behavior.update(node, 1);

            assertClose(behavior.yaw, 0.5);

            move(0, 0);
            behavior.update(node, 1);

            assertClose(behavior.yaw, 0.75);
        });

        it('keeps an increment of an update of zero duration for the next update', () => {
            const { behavior, node, move } = createSubject();

            behavior.attachedCallback(node);
            move(0.25, 0);
            behavior.update(node, 0);

            assertClose(behavior.yaw, 0);

            move(0, 0);
            behavior.update(node, 0.1);

            assertClose(behavior.yaw, 0.25);
        });

        it('turns the node to the left by a positive yaw and upward by a positive pitch', () => {
            const { behavior, node, move } = createSubject();

            behavior.attachedCallback(node);
            move(Math.PI / 2, Math.PI / 4);
            behavior.update(node, 0.1);

            assertArrayClose(computeForwardDirection(node), [-Math.SQRT1_2, Math.SQRT1_2, 0]);
        });

        it('keeps the right direction of the node horizontal', () => {
            const { behavior, node, move } = createSubject();

            behavior.attachedCallback(node);
            move(Math.PI / 2, Math.PI / 4);
            behavior.update(node, 0.1);

            assertArrayClose(computeRightDirection(node), [0, 0, -1]);
        });
    });
});
