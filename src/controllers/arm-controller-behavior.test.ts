import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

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

import { Controller } from './controller.ts';
import { ArmControllerBehavior } from './arm-controller-behavior.ts';
import { LookControllerBehavior } from './look-controller-behavior.ts';

import { assertClose, assertArrayClose } from '../testing/index.ts';

const INVALID_DISTANCES = Object.freeze([0, -1, Infinity, NaN]);

function createMouseMoveEvent(movementX: number) {
    const event = new Event('mousemove');

    Object.defineProperties(event, {
        button: { value: 0 },
        buttons: { value: 0 },
        movementX: { value: movementX },
        movementY: { value: 0 },
    });

    return event;
}

function createSubject() {
    const eventTarget = new EventTarget() as unknown as GlobalEventHandlers & EventTarget;
    const action = new InputAction(InputActionValueType.NUMBER);
    const system = new InputSystem();

    const mapping = new InputMapping(action, new InputControlSource({
        deviceType: InputDeviceType.MOUSE,
        control: InputMouseDeviceControl.DELTA_X,
    }));

    system.addDevice(new InputMouseDevice(eventTarget));
    system.addMappingContext(0, new InputMappingContext().addMapping(mapping));

    const behavior = new ArmControllerBehavior(system.getActionState(action));
    const node = new SceneNode();

    const zoom = (increment: number) => {
        eventTarget.dispatchEvent(createMouseMoveEvent(increment));
        system.update();
    };

    return { behavior, node, zoom };
}

function createLookBehavior() {
    const eventTarget = new EventTarget() as unknown as GlobalEventHandlers & EventTarget;
    const action = new InputAction(InputActionValueType.VECTOR2);
    const system = new InputSystem();

    const mapping = new InputMapping(action, new InputControlSource({
        deviceType: InputDeviceType.MOUSE,
        control: InputMouseDeviceControl.DELTA,
    }));

    system.addDevice(new InputMouseDevice(eventTarget));
    system.addMappingContext(0, new InputMappingContext().addMapping(mapping));

    const lookBehavior = new LookControllerBehavior(system.getActionState(action));

    const turn = (yawIncrement: number) => {
        eventTarget.dispatchEvent(createMouseMoveEvent(yawIncrement));
        system.update();
    };

    return { lookBehavior, turn };
}

describe('ArmControllerBehavior', () => {
    describe('constructor()', () => {
        it('starts with the focus point at the origin', () => {
            const { behavior } = createSubject();

            assert.deepEqual(behavior.focus.writeToArray([]), [0, 0, 0]);
        });

        it('starts with a minimum distance of 0.1 and without a maximum distance', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.minDistance, 0.1);
            assert.equal(behavior.maxDistance, Infinity);
        });

        it('starts with a zoom factor of 1.25', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.zoomFactor, 1.25);
        });

        it('starts without damping', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.dampingRate, Infinity);
        });
    });

    describe('focus', () => {
        it('returns the same instance on every access', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.focus, behavior.focus);
        });
    });

    describe('setDistance()', () => {
        it('assigns the distance without damping', () => {
            const { behavior } = createSubject();

            behavior.setDampingRate(1).setDistance(5);

            assert.equal(behavior.distance, 5);
        });

        it('assigns the target of the damping as well', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setDampingRate(1).setDistance(5);
            zoom(0);
            behavior.update(node, 1);

            assertClose(behavior.distance, 5);
        });

        it('limits the distance to its range', () => {
            const { behavior } = createSubject();

            behavior.setMinDistance(2).setMaxDistance(10).setDistance(1);

            assert.equal(behavior.distance, 2);

            behavior.setDistance(20);

            assert.equal(behavior.distance, 10);
        });

        it('throws a RangeError for a distance that is not positive or not finite', () => {
            const { behavior } = createSubject();

            for (const distance of INVALID_DISTANCES) {
                assert.throws(() => behavior.setDistance(distance), {
                    name: 'RangeError',
                    message: /^ArmControllerBehavior\.setDistance: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setDistance(1), behavior);
        });
    });

    describe('setMinDistance()', () => {
        it('assigns the lower limit of the distance', () => {
            const { behavior } = createSubject();

            behavior.setMinDistance(2);

            assert.equal(behavior.minDistance, 2);
        });

        it('holds the distance at the maximum when the minimum exceeds it', () => {
            const { behavior } = createSubject();

            behavior.setMinDistance(5).setMaxDistance(2).setDistance(3);

            assert.equal(behavior.distance, 2);
        });

        it('throws a RangeError for a distance that is not positive or not finite', () => {
            const { behavior } = createSubject();

            for (const minDistance of INVALID_DISTANCES) {
                assert.throws(() => behavior.setMinDistance(minDistance), {
                    name: 'RangeError',
                    message: /^ArmControllerBehavior\.setMinDistance: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setMinDistance(1), behavior);
        });
    });

    describe('setMaxDistance()', () => {
        it('assigns the upper limit of the distance', () => {
            const { behavior } = createSubject();

            behavior.setMaxDistance(10);

            assert.equal(behavior.maxDistance, 10);
        });

        it('accepts an infinite limit', () => {
            const { behavior } = createSubject();

            behavior.setMaxDistance(10).setMaxDistance(Infinity).setDistance(100);

            assert.equal(behavior.distance, 100);
        });

        it('throws a RangeError for a distance that is not positive', () => {
            const { behavior } = createSubject();

            for (const maxDistance of [0, -1, NaN]) {
                assert.throws(() => behavior.setMaxDistance(maxDistance), {
                    name: 'RangeError',
                    message: /^ArmControllerBehavior\.setMaxDistance: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setMaxDistance(1), behavior);
        });
    });

    describe('setZoomFactor()', () => {
        it('assigns the zoom factor', () => {
            const { behavior } = createSubject();

            behavior.setZoomFactor(1.5);

            assert.equal(behavior.zoomFactor, 1.5);
        });

        it('accepts a factor of 1', () => {
            const { behavior } = createSubject();

            behavior.setZoomFactor(2).setZoomFactor(1);

            assert.equal(behavior.zoomFactor, 1);
        });

        it('throws a RangeError for a factor that is less than 1 or not finite', () => {
            const { behavior } = createSubject();

            for (const zoomFactor of [0.5, 0, -2, Infinity, NaN]) {
                assert.throws(() => behavior.setZoomFactor(zoomFactor), {
                    name: 'RangeError',
                    message: /^ArmControllerBehavior\.setZoomFactor: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setZoomFactor(1), behavior);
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
                    message: /^ArmControllerBehavior\.setDampingRate: /,
                });
            }
        });

        it('returns this behavior', () => {
            const { behavior } = createSubject();

            assert.equal(behavior.setDampingRate(1), behavior);
        });
    });

    describe('attachedCallback()', () => {
        it('reads the distance between the node and the focus point', () => {
            const { behavior, node } = createSubject();

            behavior.focus.set(1, 1, 1);
            node.transform.position.set(3, 4, 7);
            behavior.attachedCallback(node);

            assertClose(behavior.distance, 7);
        });

        it('limits the distance that it reads to its range', () => {
            const { behavior, node } = createSubject();

            behavior.setMinDistance(2).setMaxDistance(5);
            node.transform.position.set(0, 0, 10);
            behavior.attachedCallback(node);

            assert.equal(behavior.distance, 5);

            node.transform.position.set(0, 0, 1);
            behavior.attachedCallback(node);

            assert.equal(behavior.distance, 2);
        });

        it('keeps the distance in a damped update without input', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setDampingRate(1);
            node.transform.position.set(0, 0, 4);
            behavior.attachedCallback(node);
            zoom(0);
            behavior.update(node, 1);

            assertClose(behavior.distance, 4);
        });
    });

    describe('update()', () => {
        it('places the node behind the focus point along the Z axis of the node', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setDistance(4);
            behavior.focus.set(1, 2, 3);
            zoom(0);
            behavior.update(node, 0.1);

            assertArrayClose(node.transform.position.writeToArray([]), [1, 2, 7]);
        });

        it('places the node along the rotation of the node', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setDistance(2);
            node.transform.rotation.setFromYawPitch(Math.PI / 2, Math.PI / 4);
            zoom(0);
            behavior.update(node, 0.1);

            assertArrayClose(node.transform.position.writeToArray([]), [Math.SQRT2, -Math.SQRT2, 0]);
        });

        it('leaves the rotation of the node unchanged', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setDistance(2);
            node.transform.rotation.set(0, Math.SQRT1_2, 0, Math.SQRT1_2);
            zoom(0);
            behavior.update(node, 0.1);

            assert.deepEqual(node.transform.rotation.writeToArray([]), [0, Math.SQRT1_2, 0, Math.SQRT1_2]);
        });

        it('moves the node with the focus point', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setDistance(2);
            zoom(0);
            behavior.update(node, 0.1);
            behavior.focus.set(5, 0, 0);
            zoom(0);
            behavior.update(node, 0.1);

            assertArrayClose(node.transform.position.writeToArray([]), [5, 0, 2]);
        });

        it('divides the distance by the zoom factor for a positive increment', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setZoomFactor(2).setDistance(8);
            zoom(1);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 4);
        });

        it('multiplies the distance by the zoom factor for a negative increment', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setZoomFactor(2).setDistance(8);
            zoom(-1);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 16);
        });

        it('scales the distance by the zoom factor once for each unit of the increment', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setZoomFactor(2).setDistance(8);
            zoom(3);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 1);
        });

        it('keeps the distance under a zoom factor of 1', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setZoomFactor(1).setDistance(5);
            zoom(10);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 5);
        });

        it('limits the distance to its minimum before further increments', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setZoomFactor(2).setMinDistance(2).setDistance(4);
            zoom(3);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 2);

            zoom(-1);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 4);
        });

        it('limits the distance to its maximum before further increments', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setZoomFactor(2).setMaxDistance(10).setDistance(8);
            zoom(-2);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 10);

            zoom(1);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 5);
        });

        it('approaches the zoomed distance by the damping over the duration', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setZoomFactor(2).setDampingRate(Math.LN2).setDistance(8);
            zoom(1);
            behavior.update(node, 1);

            assertClose(behavior.distance, 6);

            zoom(0);
            behavior.update(node, 1);

            assertClose(behavior.distance, 5);
        });

        it('limits an increment that would make the distance infinite to the maximum distance', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setZoomFactor(2).setMaxDistance(10).setDistance(8);
            zoom(-2000);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 10);
        });

        it('ignores an increment that would make the distance infinite without a maximum distance', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setZoomFactor(2).setDistance(8);
            zoom(-2000);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 8);

            zoom(1);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 4);
        });

        it('keeps the node at its distance from the focus point under a damped look behavior before it', () => {
            const { behavior, node, zoom } = createSubject();
            const { lookBehavior, turn } = createLookBehavior();

            const controller = new Controller()
                .addBehavior(0, lookBehavior.setDampingRate(5))
                .addBehavior(1, behavior);

            const distances: number[] = [];

            node.transform.position.set(0, 0, 4);
            node.addComponent(controller);
            zoom(0);
            turn(Math.PI / 2);

            for (let i = 0; i < 100; i++) {
                controller.update(node, 0.1);
                turn(0);
                distances.push(node.transform.position.length);
            }

            assertArrayClose(distances, new Array(100).fill(4));
            assertArrayClose(node.transform.position.writeToArray([]), [4, 0, 0]);
        });

        it('keeps an increment of an update of zero duration for the next update', () => {
            const { behavior, node, zoom } = createSubject();

            behavior.setZoomFactor(2).setDistance(8);
            zoom(1);
            behavior.update(node, 0);

            assertClose(behavior.distance, 8);

            zoom(0);
            behavior.update(node, 0.1);

            assertClose(behavior.distance, 4);
        });
    });
});
