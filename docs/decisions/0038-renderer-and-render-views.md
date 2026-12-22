# 0038. Renderer and render views

- Status: Proposed
- Date: 2026-12-14

## Context

This ADR supersedes [0027](0027-renderer.md). It keeps the creation of a renderer, the frame loop of the consumer, the tracking of the size of the canvas, and the handling of errors of 0027. It replaces the arguments of `render` by a render view, and it replaces the rule of 0027 that a setting of a view becomes a member of the camera or of an object that is passed to `render`.

Under 0027, `render` accepts a scene and a camera, and a setting that belongs to one view of a scene becomes a member of the camera or of an object that is passed to `render`. Milestone 6 introduces the first such setting, the tone mapper, and later features add a viewport, rendering into a texture, antialiasing, and bloom. A camera is a component of a node ([0023](0023-camera-and-projection.md)), whereas these settings describe the processing of an image and have no spatial meaning. Filament separates a `Camera`, which holds the projection and the exposure, from a `View`, which refers to a scene and a camera and holds the viewport, the render target, the color grading, and the post-processing, and its `Renderer` renders a view. Bevy, the architectural reference of the project, attaches such settings as components to the entity of a camera, which also holds the render target and the viewport.

The answers build on these decisions:

- [0004](0004-frame-phases.md), frame phases: the renderer copies the data of a frame from the main world of the consumer into its own render world.
- [0021](0021-render-device.md), render device: `RenderDevice` is created by an asynchronous static method, it reports errors through the events `devicelost`, `uncapturederror`, and `compilationerror`, it dispatches no `devicelost` event for the reason `destroyed`, and the name `Device` is rejected as too general to identify the class outside its module.
- [0022](0022-render-device-resources.md), device resources: a texture is resized by a replacement, and a resize to the current size does nothing.
- [0023](0023-camera-and-projection.md), cameras: the renderer passes the aspect ratio to the camera, a camera without a node throws an error, and the renderer does not write to the main world.
- [0029](0029-render-world-and-gpu-resources.md), render world: the extract phase is the only phase that reads the scene, its nodes, and the camera, and the types of the data that the phases pass to one another carry the prefix `Render`.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: `src/index.ts` defines the public API, and among the modules of the library only `renderer` imports `gpu`, so `RenderDevice` is not part of the public API.

## Decision

### Creation

These rules are kept from 0027, and the last rule states the constructor, which 0027 leaves implicit.

- A renderer is created by the asynchronous static method `Renderer.create(canvas)`, which accepts an `HTMLCanvasElement`. A constructor cannot be asynchronous.
- The method creates a `RenderDevice` and configures the WebGPU context of the canvas with the format that the browser prefers. It throws when WebGPU, an adapter, or the context is unavailable.
- The method accepts no options. The first option becomes its second parameter.
- The renderer owns its `RenderDevice` and does not expose it.
- The method `destroy` destroys the GPU objects of the renderer and its device.
- The constructor of `Renderer` accepts a `RenderDevice` and a `GPUCanvasContext`, and `Renderer.create` calls it. A consumer cannot obtain the `RenderDevice` that it requires, because `RenderDevice` is not part of the public API.

### Render view

- The module `renderer` provides the class `RenderView`, which describes one view of a scene: the scene, the camera through which the scene is viewed, and the settings of the image that the view produces. The consumer creates and holds a render view.
- The constructor accepts a `Scene` and a `Camera`. The getters `scene` and `camera` expose them, and the methods `setScene` and `setCamera` replace them, so a consumer switches between cameras without a new render view.
- A setting of a view is a setting that can differ between two views that show the same scene through the same camera, such as a viewport, a render target, a clear color, or a setting of the processing of the image. Such a setting becomes a member of `RenderView` and never becomes mutable state of the renderer or a member of the camera. A setting that cannot differ between such views belongs to the camera when it is a property of a physical camera, such as its projection, and to the scene when it describes the content of the scene, such as a skybox.
- The clear color remains a constant of the renderer until a consumer can choose it, and it then becomes a member of `RenderView`.
- Several render views may share a scene or a camera.
- The name carries the prefix `Render`, so that the name states at the site of an import that the object is passed to the renderer. `RenderView` is the only type of the main world with the prefix that 0029 gives to the data of the phases. The record of the render world that describes a view is therefore named `RenderViewPacket`, after `RenderFramePacket`, and it is introduced when the render world first separates the data of a view from the data of a frame. Until then, the data of the single view of a frame remain members of `RenderFramePacket`.

### Frame

- The library owns no frame loop. The consumer calls `scene.update()` and then `renderer.render(renderView)` whenever a frame is required.
- The method `render` does not call `scene.update()`, because it would then write to the main world.
- The method `render` accepts the render view, so the renderer holds no active view, scene, or camera.
- The extract phase reads the render view, its scene, and its camera, and it is the only phase that reads them.
- The method `render` throws an `Error` when the camera of the render view is not attached to a node.

### Canvas size

These rules are kept from 0027 without a change.

- The consumer assigns the width and the height of the canvas, and the renderer follows them. At the start of every `render`, it resizes its depth texture to the size of the canvas and derives the aspect ratio from that size.
- For a canvas without area, `render` returns without drawing.
- The getter `maxCanvasSizePerDimension` returns the largest value that the device permits for the width and for the height of the canvas.

### Errors

These rules are kept from 0027 without a change.

- The renderer does not recover from the loss of its device. It reports the loss, and the consumer creates a new renderer for the same canvas.
- After a loss, `render` returns without drawing, because frames continue while the new renderer is created. After `destroy`, `render` throws an `Error`.
- `Renderer` provides `addEventListener` and `removeEventListener` with the three event types of `RenderDevice` and forwards these calls to its device.

### Rejected alternatives

- The settings of a view as members of the camera, as Bevy attaches them to the entity of a camera: a setting such as the tone mapper depends on the output of the view, since a canvas of standard dynamic range requires it, whereas a later view into an HDR texture must not apply it, so it belongs with the target and the viewport of the view.
- A plain object in place of the class, whether it describes the whole view or only its settings beside the scene and the camera: `render` validates nothing, since it runs on every frame ([code-style.md](../code-style.md#errors)), so an invalid setting would fail only when a frame first uses it, inside the renderer, and not where the consumer assigns it.
- A render view that holds only the settings and is passed beside the scene and the camera: the three arguments always occur together, and a view without a scene and a camera describes no image.
- A render view that the renderer creates from a descriptor, as WebGPU and Filament create their objects: every render view would belong to one renderer and would have to be created again after the loss of a device.
- The name `View` of Filament: the term already denotes view space, as in the view matrix of a camera, and the view of a texture, which the module `renderer` reads through the getter `view` of `RenderDeviceTexture`, so a bare `View` would not identify the class outside its module, as 0021 observes for `Device`. A named import also drops the namespace that qualifies the name in C++, as in `filament::View`, so the consumer would read a bare `View` beside the views of user interface frameworks and beside `XRView` of WebXR, which describes the view of one eye by a pose and a projection, as a camera does.
- The name `SceneView`: it names the input of the view, whereas the members of a view are the settings by which views of the same scene differ, and it suggests that the class belongs to the module `scene`, which lies in a lower layer.
- A public `RenderDevice` that the consumer passes to the renderer, kept from 0027: every method of `gpu` would become public API.
- A frame loop inside the renderer, kept from 0027: it would exclude rendering on demand and several renderers in one loop.
- Cameras that the renderer finds in the scene, as in Bevy, kept from 0027: every camera would need an order, an activity flag, and a target.
- Methods of the renderer that assign the settings of a view, kept from 0027: the order of the calls would carry the logic of a frame with several views.
- A `ResizeObserver` or a method that assigns the size inside the renderer, kept from 0027: the resolution of a canvas is a policy of the page, and a change of the size clears the canvas.
- Automatic recovery from the loss of a device: WebGPU provides no way to cause an unexpected loss in a test, since `destroy` produces the reason `destroyed`, for which 0021 dispatches no event.

## Consequences

- The replacement of `render(scene, camera)` by `render(renderView)` is a breaking change, and the examples `03-renderer`, `04-input`, and `05-controllers` create a render view.
- A later setting of a view joins `RenderView` without a change to the signature of `render`.
- Two canvases require two renderers and two devices, and a geometry that both display is uploaded twice.
- A frame without a preceding `scene.update()` is drawn from the world matrices of the last update, without any error.
- A camera whose node is outside the scene of the render view is not updated by `scene.update()`, and the renderer does not detect it.
- A canvas that exceeds `maxCanvasSizePerDimension` is not rejected by the renderer and causes a GPU error.
- A consumer that omits the `devicelost` listener receives no notification of a loss and sees a canvas that no longer changes.
- The listeners of a renderer do not pass to the renderer that replaces it after a loss.
- The `target` of an event is an object of the device and not the renderer, and the details of the events are objects of WebGPU, so the public API contains these types.
- Automatic recovery, several render views of one canvas, and options of the device can be introduced later without a breaking change.
- The documents that cite 0027 for its rules, the ADRs 0029, 0031, and 0033, cite this ADR once it is accepted, as an editorial correction.
