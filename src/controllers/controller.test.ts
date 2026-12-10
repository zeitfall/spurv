import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SceneNode } from '../scene/index.ts';

import { Controller } from './controller.ts';
import { ControllerBehavior } from './controller-behavior.ts';

import { assertArrayIdentical } from '../testing/index.ts';

class BehaviorA extends ControllerBehavior {
    override update(_node: SceneNode, _deltaTime: number) {}
}

describe('Controller', () => {
    describe('addBehavior()', () => {
        it('appends the behavior', () => {
            const controller = new Controller();
            const behavior = new BehaviorA();

            controller.addBehavior(0, behavior);

            assertArrayIdentical([...controller.behaviors()], [behavior]);
        });

        it('returns the controller', () => {
            const controller = new Controller();

            assert.equal(controller.addBehavior(0, new BehaviorA()), controller);
        });

        it('throws a TypeError for an object that is not an instance of ControllerBehavior', () => {
            const behavior: ControllerBehavior = {
                attachedCallback() {},
                detachedCallback() {},
                update() {},
            };
            const controller = new Controller();

            assert.throws(() => controller.addBehavior(0, behavior), {
                name: 'TypeError',
                message: /^Controller\.addBehavior: /,
            });
        });

        it('throws a RangeError for a behavior that this controller holds', () => {
            const controller = new Controller();
            const behavior = new BehaviorA();

            controller.addBehavior(0, behavior);

            assert.throws(() => controller.addBehavior(1, behavior), {
                name: 'RangeError',
                message: /^Controller\.addBehavior: /,
            });
        });

        it('throws a RangeError for a behavior that another controller holds', () => {
            const controllerA = new Controller();
            const controllerB = new Controller();
            const behavior = new BehaviorA();

            controllerA.addBehavior(0, behavior);

            assert.throws(() => controllerB.addBehavior(0, behavior), {
                name: 'RangeError',
                message: /^Controller\.addBehavior: /,
            });
            assertArrayIdentical([...controllerA.behaviors()], [behavior]);
            assert.deepEqual([...controllerB.behaviors()], []);
        });

        it('throws a RangeError for an order that is not an integer', () => {
            const controller = new Controller();

            for (const order of [0.5, NaN, Infinity]) {
                assert.throws(() => controller.addBehavior(order, new BehaviorA()), {
                    name: 'RangeError',
                    message: /^Controller\.addBehavior: /,
                });
            }
        });

        it('throws a RangeError for an order that this controller holds', () => {
            const controller = new Controller();

            controller.addBehavior(0, new BehaviorA());

            assert.throws(() => controller.addBehavior(0, new BehaviorA()), {
                name: 'RangeError',
                message: /^Controller\.addBehavior: /,
            });
        });

        it('leaves a rejected behavior free for another controller', () => {
            const controllerA = new Controller();
            const controllerB = new Controller();
            const behavior = new BehaviorA();

            controllerA.addBehavior(0, new BehaviorA());

            assert.throws(() => controllerA.addBehavior(0, behavior), RangeError);
            assert.doesNotThrow(() => controllerB.addBehavior(0, behavior));
        });

        it('calls attachedCallback of the behavior with the node of an attached controller', (context) => {
            const node = new SceneNode();
            const controller = new Controller();
            const behavior = new BehaviorA();
            const attachedCallback = context.mock.method(behavior, 'attachedCallback');

            node.addComponent(controller);
            controller.addBehavior(0, behavior);

            assert.equal(attachedCallback.mock.callCount(), 1);
            assert.equal(attachedCallback.mock.calls[0].arguments[0], node);
        });

        it('calls attachedCallback after the addition', (context) => {
            const node = new SceneNode();
            const controller = new Controller();
            const behavior = new BehaviorA();
            let behaviorsDuringCallback: ControllerBehavior[] = [];

            context.mock.method(behavior, 'attachedCallback', () => {
                behaviorsDuringCallback = [...controller.behaviors()];
            });
            node.addComponent(controller);
            controller.addBehavior(0, behavior);

            assertArrayIdentical(behaviorsDuringCallback, [behavior]);
        });

        it('does not call attachedCallback for a controller that is not attached', (context) => {
            const controller = new Controller();
            const behavior = new BehaviorA();
            const attachedCallback = context.mock.method(behavior, 'attachedCallback');

            controller.addBehavior(0, behavior);

            assert.equal(attachedCallback.mock.callCount(), 0);
        });

        it('does not call attachedCallback of a rejected behavior', (context) => {
            const node = new SceneNode();
            const controller = new Controller();
            const behavior = new BehaviorA();
            const attachedCallback = context.mock.method(behavior, 'attachedCallback');

            node.addComponent(controller);
            controller.addBehavior(0, new BehaviorA());

            assert.throws(() => controller.addBehavior(0, behavior), RangeError);
            assert.equal(attachedCallback.mock.callCount(), 0);
        });
    });

    describe('removeBehavior()', () => {
        it('removes the behavior', () => {
            const controller = new Controller();
            const behavior = new BehaviorA();

            controller.addBehavior(0, behavior);
            controller.removeBehavior(behavior);

            assert.deepEqual([...controller.behaviors()], []);
        });

        it('returns the controller', () => {
            const controller = new Controller();
            const behavior = new BehaviorA();

            controller.addBehavior(0, behavior);

            assert.equal(controller.removeBehavior(behavior), controller);
        });

        it('throws a RangeError for a behavior that this controller does not hold', () => {
            const controller = new Controller();

            assert.throws(() => controller.removeBehavior(new BehaviorA()), {
                name: 'RangeError',
                message: /^Controller\.removeBehavior: /,
            });
        });

        it('throws a RangeError for a behavior that another controller holds', () => {
            const controllerA = new Controller();
            const controllerB = new Controller();
            const behavior = new BehaviorA();

            controllerA.addBehavior(0, behavior);

            assert.throws(() => controllerB.removeBehavior(behavior), {
                name: 'RangeError',
                message: /^Controller\.removeBehavior: /,
            });
            assertArrayIdentical([...controllerA.behaviors()], [behavior]);
        });

        it('releases the behavior for another controller', () => {
            const controllerA = new Controller();
            const controllerB = new Controller();
            const behavior = new BehaviorA();

            controllerA.addBehavior(0, behavior);
            controllerA.removeBehavior(behavior);
            controllerB.addBehavior(0, behavior);

            assertArrayIdentical([...controllerB.behaviors()], [behavior]);
        });

        it('releases the order for another behavior', () => {
            const controller = new Controller();
            const behaviorA = new BehaviorA();
            const behaviorB = new BehaviorA();

            controller.addBehavior(0, behaviorA);
            controller.removeBehavior(behaviorA);
            controller.addBehavior(0, behaviorB);

            assertArrayIdentical([...controller.behaviors()], [behaviorB]);
        });

        it('keeps the orders of the other behaviors', () => {
            const controller = new Controller();
            const behaviorA = new BehaviorA();
            const behaviorB = new BehaviorA();
            const behaviorC = new BehaviorA();

            controller.addBehavior(0, behaviorA);
            controller.addBehavior(1, behaviorB);
            controller.removeBehavior(behaviorA);
            controller.addBehavior(2, behaviorC);

            assert.throws(() => controller.addBehavior(1, new BehaviorA()), RangeError);
            assertArrayIdentical([...controller.behaviors()], [behaviorB, behaviorC]);
        });

        it('calls detachedCallback of the behavior with the node of an attached controller', (context) => {
            const node = new SceneNode();
            const controller = new Controller();
            const behavior = new BehaviorA();
            const detachedCallback = context.mock.method(behavior, 'detachedCallback');

            node.addComponent(controller);
            controller.addBehavior(0, behavior);
            controller.removeBehavior(behavior);

            assert.equal(detachedCallback.mock.callCount(), 1);
            assert.equal(detachedCallback.mock.calls[0].arguments[0], node);
        });

        it('calls detachedCallback before the removal', (context) => {
            const node = new SceneNode();
            const controller = new Controller();
            const behavior = new BehaviorA();
            let behaviorsDuringCallback: ControllerBehavior[] = [];

            context.mock.method(behavior, 'detachedCallback', () => {
                behaviorsDuringCallback = [...controller.behaviors()];
            });
            node.addComponent(controller);
            controller.addBehavior(0, behavior);
            controller.removeBehavior(behavior);

            assertArrayIdentical(behaviorsDuringCallback, [behavior]);
        });

        it('removes the behavior whose detachedCallback adds a behavior of a smaller order', (context) => {
            const node = new SceneNode();
            const controller = new Controller();
            const behaviorA = new BehaviorA();
            const behaviorB = new BehaviorA();
            const behaviorC = new BehaviorA();

            context.mock.method(behaviorB, 'detachedCallback', () => {
                controller.addBehavior(0, behaviorC);
            });
            node.addComponent(controller);
            controller.addBehavior(1, behaviorA);
            controller.addBehavior(2, behaviorB);
            controller.removeBehavior(behaviorB);

            assertArrayIdentical([...controller.behaviors()], [behaviorC, behaviorA]);
            assert.doesNotThrow(() => new Controller().addBehavior(0, behaviorB));
        });

        it('does not call detachedCallback for a controller that is not attached', (context) => {
            const controller = new Controller();
            const behavior = new BehaviorA();
            const detachedCallback = context.mock.method(behavior, 'detachedCallback');

            controller.addBehavior(0, behavior);
            controller.removeBehavior(behavior);

            assert.equal(detachedCallback.mock.callCount(), 0);
        });
    });

    describe('behaviors()', () => {
        it('yields the behaviors in ascending order of their orders', () => {
            const controller = new Controller();
            const behaviorA = new BehaviorA();
            const behaviorB = new BehaviorA();
            const behaviorC = new BehaviorA();

            controller.addBehavior(1, behaviorB);
            controller.addBehavior(-2, behaviorA);
            controller.addBehavior(5, behaviorC);

            assertArrayIdentical([...controller.behaviors()], [behaviorA, behaviorB, behaviorC]);
        });

        it('yields nothing for a controller without behaviors', () => {
            const controller = new Controller();

            assert.deepEqual([...controller.behaviors()], []);
        });
    });

    describe('attachedCallback()', () => {
        it('calls attachedCallback of the behaviors in ascending order with the node', (context) => {
            const node = new SceneNode();
            const controller = new Controller();
            const behaviorA = new BehaviorA();
            const behaviorB = new BehaviorA();
            const calls: unknown[] = [];

            context.mock.method(behaviorA, 'attachedCallback', (callbackNode: SceneNode) => {
                calls.push(behaviorA, callbackNode);
            });
            context.mock.method(behaviorB, 'attachedCallback', (callbackNode: SceneNode) => {
                calls.push(behaviorB, callbackNode);
            });
            controller.addBehavior(1, behaviorB);
            controller.addBehavior(0, behaviorA);
            node.addComponent(controller);

            assertArrayIdentical(calls, [behaviorA, node, behaviorB, node]);
        });
    });

    describe('detachedCallback()', () => {
        it('calls detachedCallback of the behaviors in descending order with the node', (context) => {
            const node = new SceneNode();
            const controller = new Controller();
            const behaviorA = new BehaviorA();
            const behaviorB = new BehaviorA();
            const calls: unknown[] = [];

            context.mock.method(behaviorA, 'detachedCallback', (callbackNode: SceneNode) => {
                calls.push(behaviorA, callbackNode);
            });
            context.mock.method(behaviorB, 'detachedCallback', (callbackNode: SceneNode) => {
                calls.push(behaviorB, callbackNode);
            });
            controller.addBehavior(0, behaviorA);
            controller.addBehavior(1, behaviorB);
            node.addComponent(controller);
            node.removeComponent(controller);

            assertArrayIdentical(calls, [behaviorB, node, behaviorA, node]);
        });
    });

    describe('update()', () => {
        it('calls update of the behaviors in ascending order with the node and the duration', (context) => {
            const node = new SceneNode();
            const controller = new Controller();
            const behaviorA = new BehaviorA();
            const behaviorB = new BehaviorA();
            const calls: unknown[] = [];

            context.mock.method(behaviorA, 'update', (updateNode: SceneNode, deltaTime: number) => {
                calls.push(behaviorA, updateNode, deltaTime);
            });
            context.mock.method(behaviorB, 'update', (updateNode: SceneNode, deltaTime: number) => {
                calls.push(behaviorB, updateNode, deltaTime);
            });
            controller.addBehavior(1, behaviorB);
            controller.addBehavior(0, behaviorA);
            node.addComponent(controller);

            controller.update(node, 0.25);

            assertArrayIdentical(calls, [behaviorA, node, 0.25, behaviorB, node, 0.25]);
        });
    });
});
