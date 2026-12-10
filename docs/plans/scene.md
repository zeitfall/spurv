# scene

Goal: the lifecycle of components that the controllers of milestone 5 require ([architecture.md](../architecture.md#milestones)), on the decisions of [0033](../decisions/0033-scene-component-lifecycle.md) and [0035](../decisions/0035-scene-update-pass.md).

## Components

- [x] `attachedCallback(node)`, `detachedCallback(node)`, and `update(node, deltaTime)` of `SceneComponent`, with empty bodies
- [x] The call of `attachedCallback` in `addComponent` after the attachment, and of `detachedCallback` in `removeComponent` before the detachment

## Scene update

- [x] The driver of `SceneNode` with the function `update(deltaTime)`, and its side table
- [x] The traversal in the driver that calls `update` of the components in preorder, before the update of the world matrices
- [x] `updateSubtree` as a private method of `SceneNode`
- [x] `scene.update(time)`, which derives the duration from the time of the previous update, passes 0 in the first update, and calls the driver of the root

## Consumers

- [x] The call `scene.update(time)` in the tests of `scene` and `renderer` and in the examples `02-hierarchy`, `03-renderer`, and `04-input`

## Out of scope

An order of components across branches, an absolute time in the hooks, and a limit of the duration.
