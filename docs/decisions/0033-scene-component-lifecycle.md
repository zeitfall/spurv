# 0033. Scene component lifecycle

- Status: Accepted
- Date: 2026-12-06

## Context

This ADR supersedes [0018](0018-encapsulation-and-inheritance.md). It keeps the rules of 0018 on encapsulation and widens the contract of the classes that other modules extend.

Milestone 5 ([architecture.md](../architecture.md#milestones)) adds controllers, which are components that move their node on every frame ([0034](0034-controllers.md)). Components therefore require two capabilities that the component model lacks: a notification of attachment and detachment, through which a controller reads the state of its node, such as the current rotation, before it changes that state, and an update on every frame.

The answers build on these decisions:

- [0018](0018-encapsulation-and-inheritance.md), inheritance: a class of any module extends `SceneComponent` directly, which is acceptable because the contract consists of the single read-only property `node`.
- [0026](0026-scene-components-and-meshes.md), components: a component belongs to exactly one node, `addComponent` and `removeComponent` attach and detach it, and a node holds at most one component of each class.
- [0014](0014-scene-and-scene-nodes.md), scene: `scene.update()` is the single entry point of the update pass of a frame, and the hierarchy changes only from the side of the parent.
- [0035](0035-scene-update-pass.md), transforms: the pass updates the world matrices from the root down, and `node.updateWorldMatrix()` updates the chain of one node with the same result as the full pass.
- [0038](0038-renderer-and-render-views.md), renderer: the library owns no frame loop, and the consumer calls `scene.update()` and `render` on every frame.
- [0031](0031-input-system.md), input: the library holds no clock, the consumer passes the current time in seconds to `update`, and the system derives the duration of a frame from the times of two consecutive updates.
- [code-style.md](../code-style.md#types), code style: a non-null assertion is forbidden.

Bevy, the architectural reference of the project, notifies a component of its addition and removal through the component hooks `on_add` and `on_remove`. It runs the systems of a frame in the schedule `Update` and propagates the transforms afterwards, in the schedule `PostUpdate`.

## Decision

### Encapsulation and inheritance

- Every field of a class that is not a math value type ([0005](0005-math-conventions.md)) is a `#private` field, exposed through getters and assigned through methods as needed, and the TypeScript modifiers `readonly` and `private` are never relied on for protection.
- Internal collections are never returned, so access to them goes through methods and iterators such as `children()`.
- The modifier `protected` is an exception that is justified in the TSDoc `@remarks` of the member.
- Inheritance is permitted in two forms. The first is a contract inside a module, such as `Projection`, in which an abstract base owns its state and calls abstract hooks that its subclasses implement.
- The second form is the extension of a base that the library offers for extension: `SceneComponent` and `ControllerBehavior` of 0034. A class of any module or of a consumer extends such a base directly and is not extended further.
- The second form crosses a module boundary. It is acceptable because the base holds no state that a hook maintains and its callbacks have empty bodies, so a subclass that overrides a hook without calling the base breaks nothing.
- Scene nodes gain behavior through components ([0003](0003-scene-graph-with-components.md)) and are never subclassed.

### Hooks

- `SceneComponent` declares three public methods with empty bodies, which a subclass overrides as needed: `attachedCallback(node)`, `detachedCallback(node)`, and `update(node, deltaTime)`.
- `addComponent` calls `attachedCallback` after it has attached the component, so the getter `node` already returns the node. `removeComponent` calls `detachedCallback` before it detaches the component, so the component still reads its node.
- `scene.update(time)` calls `update` ([Scene update](#scene-update)).
- Every hook receives the node of the component as its first parameter.
- The names `attachedCallback` and `detachedCallback` state the event from the side of the component, and the suffix `Callback` states that the library calls the method. `update` is a command of the scene to the component and carries no suffix, as `scene.update` and `inputSystem.update` carry none.
- The hooks are public, because `SceneNode` and `Scene` do not extend `SceneComponent` and the modifier `protected` exists only at compile time. A consumer that calls a hook itself changes only what the subclass changes in that hook.
- The hooks are not abstract, so `Camera` and `Mesh` remain unchanged.

### Scene update

- `scene.update(time)` takes the current time in seconds, which the consumer derives from the timestamp of `requestAnimationFrame`, as 0031 decides for `InputSystem.update`. The consumer passes the same value to both, so the input system and the scene derive the same duration of a frame.
- The scene keeps the time of its previous update and passes the difference to the hooks as `deltaTime`, in seconds. The first update passes 0.
- The scene neither validates nor limits the time, because the pass is a hot path. A consumer that requires a pause, a slow motion, or a limit of the duration passes the time of a clock of its own.
- The pass consists of two traversals. The first visits the nodes in preorder from the root and calls `update` of each component of each node in the order of addition. The second updates the world matrices, as 0035 decides.
- A component therefore reads the world matrices of the previous update during its own update. A component that requires the current world matrix of a node calls `node.updateWorldMatrix()`, which 0035 guarantees to agree with the full pass.
- Only the components of the nodes of the scene receive `update`, whereas `attachedCallback` and `detachedCallback` depend on the node alone and not on its scene.
- The hooks receive no absolute time. A component that requires one accumulates the durations. A parameter for the absolute time can be added later without a breaking change, because an override with fewer parameters remains assignable to the base.

### Rejected alternatives

- Hooks named `attach` and `detach`: `component.attach(node)` reads as if the node were attached to the component.
- A method `attachTo(node)` that attaches a component as `addComponent` does: the library would offer two ways to attach a component, whereas the hierarchy changes only from the side of the parent (0014), and a subclass that overrides the method without calling the base would break the attachment.
- The names `onAttach` and `onDetach`: in the DOM, the prefix `on` names a property to which an event handler is assigned, such as `onclick`, whereas these hooks are methods that a subclass overrides.
- The participles `attached` and `detached`: the code style names boolean properties with participles.
- Hooks without parameters that read the getter `node`: the getter returns null for a detached component and the code style forbids a non-null assertion, so every hook would begin with a comparison with null that never fails.
- Abstract hooks: every component, `Camera` and `Mesh` included, would implement empty methods.
- Hooks that the library reaches through a driver, as it reaches the functions of a device, a source, or a trigger (0031, [0032](0032-input-devices.md)) and the pass of a node (0035): a consumer writes the hooks of its own components, so the function that registers a driver would become public, and the driver would hide from the consumer only its own code.
- One traversal that updates the components of a node and then its world matrix before it descends: a component that changes another node after the pass has processed it, such as an ancestor, would take effect only in the next update, and the result would depend on the shape of the tree.
- A duration as the parameter of `scene.update`: the consumer could pass different durations to the scene and to the input system, which would then disagree.
- A limit of the duration, as the maximum delta of the virtual time of Bevy: the library holds no clock.
- A registry of the components that implement `update`: 0026 rejects the bookkeeping of a registry, and the pass already visits every node.

## Consequences

- `scene.update` gains a parameter, so every consumer changes its call, the examples included. This is a breaking change.
- The update pass traverses the tree twice.
- The extract phase of the renderer runs after `scene.update`, so it reads the transforms that the components have changed in the same frame.
- A component that depends on a node of another branch, such as a camera that follows a moving target, reads the world matrix of that node from the previous update, without any error, unless it updates that matrix itself. A later phase of the pass can order such dependencies without a breaking change.
- An `attachedCallback` that throws leaves the component attached, because `addComponent` attaches it before the call. A `detachedCallback` that throws also leaves the component attached, because `removeComponent` detaches it only after the call returns.
- After a long pause, such as that of a page in a background tab, the duration covers the whole pause.
- Adding or removing nodes or components during the first traversal can skip or repeat them, as `children()` documents.
- The documents that cite 0018 for its rules cite this ADR once it is accepted, as an editorial correction.
