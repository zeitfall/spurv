# 0035. Scene update pass

- Status: Accepted
- Date: 2026-12-08

## Context

This ADR supersedes [0015](0015-transform-versions.md). It keeps the transform versions of 0015 and removes the public update of a subtree.

[0033](0033-scene-component-lifecycle.md) adds to the update pass of a scene a traversal that calls `update` of every component, and the plan of the module `scene` asks through which member `Scene` starts that traversal. `Scene` already starts the traversal of the world matrices through `node.updateSubtree()`, which 0015 makes public, so a consumer can treat any node as a root and run that part of the pass on its subtree. A `#private` member is visible only inside its class, so `Scene` cannot call a private method of `SceneNode`.

The answers build on these decisions:

- [0014](0014-scene-and-scene-nodes.md), scene: `scene.update()` is the single entry point of the update pass of a frame, the traversal is recursive and implemented in `SceneNode`, and a move to data-oriented storage changes only the internals behind `scene.update()`.
- [0033](0033-scene-component-lifecycle.md), lifecycle: `scene.update(time)` passes the duration of a frame to the components, the pass calls `update` of the components before it updates the world matrices, and a component that requires the current world matrix of a node calls `node.updateWorldMatrix()`.
- [0031](0031-input-system.md) and [0032](0032-input-devices.md), drivers: the system reaches the functions of a device, a source, or a trigger that a consumer must not call through a driver, an object of those functions that the instance registers in a side table of the module when it is created.
- [code-style.md](../code-style.md#lookup-tables-and-side-tables), side tables: a side table holds private state that several classes of one module share.

Bevy, the architectural reference of the project, propagates the transforms of all entities in systems of the schedule `PostUpdate`. An entity offers no method that propagates the transforms through its descendants, and the system parameter `TransformHelper` computes the global transform of a single entity on demand.

## Decision

### Transform versions

These rules are kept from 0015 without a change.

- `Transform` holds `position`, `rotation`, and `scale` as live public instances, a snapshot of the values from which it last composed its local matrix, the local matrix, and `localMatrixVersion`.
- `transform.updateLocalMatrix()` compares the current values to the snapshot. On a difference, it recomposes the local matrix, updates the snapshot, and increments `localMatrixVersion`. It returns nothing and may be called at any time.
- `SceneNode` holds the world matrix, `worldMatrixVersion`, and the two versions from which it last composed the world matrix: the `localMatrixVersion` of its transform and the `worldMatrixVersion` of its parent. When either differs from the current value, the node recomposes its world matrix and increments `worldMatrixVersion`.
- `addChild` and `removeChild` reset the remembered version of the parent to a value that no node has.
- Consumers detect changes by comparing versions that they store themselves.
- The single source of truth of a rotation is a quaternion, and Euler angles serve only as conversion helpers.

### Entry point

- `scene.update(time)` is the only member that runs the update pass, which updates the components and then the world matrices of the whole tree of the scene, as 0033 decides.
- `SceneNode` has no public member that updates a subtree, and the method `updateSubtree` of 0015 becomes private. A consumer therefore cannot run the pass or a part of it on a subtree, whether or not the subtree belongs to a scene.
- `node.updateWorldMatrix()` remains public and updates only the chain from the root to that node, because a component calls it to read the current world matrix of another node (0033). It is no entry point of the pass, since it calls no component, leaves the descendants of the node unchanged, and agrees with the result of the pass.

### Driver

- `Scene` reaches the pass through the driver of its root: an object of the function `update(deltaTime)`, which every node registers in a side table of the module when it is created, as a device and a source register their drivers (0031, 0032). The function is therefore not a member of the node, and a consumer cannot call it.
- The function runs the two traversals of 0033 on the subtree of its node.
- Both traversals remain recursive and implemented in `SceneNode`, as 0014 decides, so they read the children and the components of each node from its private fields.

### Rejected alternatives

- A public method of `SceneNode` that runs the pass on the subtree of the node, such as `update(deltaTime)`, or that runs only the traversal of the components: it is a second entry point of the pass, which also runs the components of a subtree outside any scene, and a move to data-oriented storage would have to keep a pass over an arbitrary subtree.
- A traversal of the components in `Scene` through `children()` and `components()`: it requires no driver, but `updateSubtree()` remains public, and a private `updateSubtree()` is reachable from `Scene` only through a driver, which can then serve both traversals.

## Consequences

- The open question of the plan of `scene` on the member through which `Scene` starts the traversal of the components is resolved.
- Every node creates a driver, although `Scene` calls only the driver of its root.
- The removal of `node.updateSubtree()` is a breaking change. A consumer that reads the world matrices of a subtree between two passes calls `node.updateWorldMatrix()` for each node that it reads.
- The documents that cite 0015 for its rules cite this ADR once it is accepted, as an editorial correction.
