# scene

Goal: the scene hierarchy on top of the transform of the module `math`, for milestone 7 ([architecture.md](../architecture.md#milestones)), as [0046](../decisions/0046-transforms.md) decides.

## Transform

- [ ] `SceneNode` holds a `Transform3D` that it imports from `math` and calls its members by their new names.
- [ ] The documentation of `SceneNode.transform` states when a change of the transform reaches the world matrix.
- [ ] `src/scene/` and its `index.ts` contain no transform.
- [ ] The tests of `SceneNode` and `Scene` pass without a change of their expected values.

## Out of scope

A change of the behavior of `SceneNode` and of the update pass.
