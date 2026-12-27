# 0038. Renderer and render views

- Status: Accepted
- Date: 2026-12-14

## Context

This ADR decides which object holds the settings that belong to one view of a scene, and how these settings reach the renderer. It supersedes [0027](0027-renderer.md).

This ADR keeps the rules of 0027 on the creation of a renderer, on the size of the canvas, and on errors. It also keeps the rules that the library owns no frame loop and that `render` does not call `scene.update()`. It keeps the rule that a setting that belongs to one view never becomes mutable state of the renderer. This ADR replaces three statements of 0027:

- Under 0027, `render` accepts a scene and a camera. Under this ADR, `render` accepts a render view.
- Under 0027, a setting that belongs to one view becomes a member of the camera or of an object that is passed to `render`. Under this ADR, such a setting becomes a member of the render view.
- Under 0027, the clear color of milestone 3 is a constant of the renderer. Under this ADR, the clear color is a member of the render view.

Milestone 6 ([architecture.md](../architecture.md#milestones)) introduces the first setting that belongs to one view, the tone mapper. Later features add a viewport, rendering into a texture, antialiasing, and bloom. These settings describe the processing of an image and have no spatial meaning. By contrast, a camera is a component of a node.

Filament separates a `Camera` from a `View`. The `Camera` holds the projection and the exposure. The `View` refers to a scene and a camera and holds the viewport, the render target, the color grading, and the post-processing. The `Renderer` of Filament renders a `View`. Bevy, the architectural reference of the project, attaches such settings as components to the entity of a camera. This entity also holds the render target and the viewport.

The decision builds on these ADRs:

- [0004](0004-frame-phases.md), frame phases: the renderer copies the data of a frame from the main world of the consumer into its own render world.
- [0021](0021-render-device.md), render device: an asynchronous static method creates a `RenderDevice`. `RenderDevice` reports errors through the events `devicelost`, `uncapturederror`, and `compilationerror`. It dispatches no `devicelost` event for the reason `destroyed`. The name `Device` is too general to identify the class outside its module.
- [0022](0022-render-device-resources.md), device resources: a resize replaces a texture. A resize to the current size does nothing.
- [0023](0023-camera-and-projection.md), cameras: a camera is a component of a node. The renderer passes the aspect ratio to the camera. A camera without a node throws an error. The renderer does not write to the main world.
- [0035](0035-scene-update-pass.md), scene update: `scene.update()` updates the world matrices of the whole tree of the scene.
- [0036](0036-color-and-tone-mapping.md), tone mapping: the tone mapper of a render view maps the whole image of a frame, which includes the clear color.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: `src/index.ts` defines the public API. Among the modules of the library, only `renderer` imports `gpu`, so `RenderDevice` is not part of the public API.
- [0041](0041-color.md), color: a `Color` holds linear values. It is mutable, so a consumer can change it in place.
- [0043](0043-standard-material.md), render world: the extract phase is the only phase that reads the scene, its nodes, and the camera. The types of the data that the phases pass to one another carry the prefix `Render`.

## Decision

### Creation

These rules are kept from 0027, except the last rule. The last rule states the constructor, which 0027 does not mention.

- A renderer is created by the asynchronous static method `Renderer.create(canvas)`, which accepts an `HTMLCanvasElement`. A constructor cannot be asynchronous.
- The method creates a `RenderDevice` and configures the WebGPU context of the canvas with the format that the browser prefers. It throws when WebGPU, an adapter, or the context is unavailable.
- The method accepts no options. The first option becomes its second parameter.
- The renderer owns its `RenderDevice` and does not expose it.
- The method `destroy` destroys the GPU objects of the renderer and its device.
- The constructor of `Renderer` accepts a `RenderDevice` and a `GPUCanvasContext`. `Renderer.create` calls the constructor. A consumer cannot obtain a `RenderDevice`, because the class is not part of the public API.

### Render view

- The module `renderer` provides the class `RenderView`. A render view describes one view of a scene. It holds the scene, the camera through which the scene is viewed, and the settings of the image that the view produces.
- The consumer creates and holds a render view.
- The constructor accepts a `Scene` and a `Camera`. The getters `scene` and `camera` return them. The methods `setScene` and `setCamera` replace them, so a consumer switches between cameras without a new render view.
- A setting of a view is a setting that can differ between two views that show the same scene through the same camera. Examples are a viewport, a render target, a clear color, and a setting of the processing of the image.
- A setting of a view becomes a member of `RenderView`. It never becomes mutable state of the renderer or a member of the camera.
- A setting that cannot differ between two such views is no setting of a view. It belongs to the camera when it is a property of a physical camera, such as the projection. It belongs to the scene when it describes the content of the scene, such as a skybox.
- The getter `clearColor` returns the color that fills the image before the renderer draws the scene. The consumer changes this `Color` in place. A new render view has a dark gray clear color, whose linear components are 1/32.
- Several render views may share a scene or a camera.
- The name `RenderView` carries the prefix `Render`, so an import already states that the consumer passes the object to the renderer.
- `RenderView` is the only type of the main world with the prefix that 0043 gives to the data of the phases. The record of the render world that describes a view is therefore named `RenderViewPacket`, after `RenderFramePacket`.
- `RenderViewPacket` is introduced when the render world first separates the data of a view from the data of a frame. Until then, the data of the single view of a frame remain members of `RenderFramePacket`.

### Frame

- The library owns no frame loop. The consumer calls `scene.update()` and then `renderer.render(renderView)` whenever a frame is required.
- The method `render` does not call `scene.update()`, because it would then write to the main world.
- The method `render` accepts the render view, so the renderer holds no active view, scene, or camera.
- The extract phase is the only phase that reads the render view, its scene, and its camera.
- The method `render` throws an `Error` when the camera of the render view is not attached to a node.

### Canvas size

These rules are kept from 0027 without a change.

- The consumer assigns the width and the height of the canvas. At the start of every `render`, the renderer resizes its depth texture to that size. It also derives the aspect ratio from that size.
- For a canvas without area, `render` returns without drawing.
- The getter `maxCanvasSizePerDimension` returns the largest value that the device permits for the width and for the height of the canvas.

### Errors

These rules are kept from 0027 without a change.

- The renderer does not recover from the loss of its device. It reports the loss. The consumer then creates a new renderer for the same canvas.
- After a loss, `render` returns without drawing, because frames continue while the consumer creates the new renderer.
- After `destroy`, `render` throws an `Error`.
- `Renderer` provides `addEventListener` and `removeEventListener` with the three event types of `RenderDevice` and forwards these calls to its device.

### Rejected alternatives

- The settings of a view as members of the camera, as Bevy attaches them to the entity of a camera: a setting such as the tone mapper depends on the output of the view. A canvas of standard dynamic range requires the tone mapper, but a later view into an HDR texture must not apply it. The tone mapper therefore belongs with the target and the viewport of the view.
- A plain object in place of the class, whether it describes the whole view or only its settings beside the scene and the camera: an invalid setting would fail inside the renderer, when a frame first uses it. The method `render` runs on every frame, so it does not validate its argument ([code-style.md](../code-style.md#errors)). A method of a class rejects an invalid setting where the consumer assigns it.
- A render view that holds only the settings and is passed beside the scene and the camera: the three arguments always occur together. A view without a scene and a camera describes no image.
- A render view that the renderer creates, as the `Engine` of Filament creates a `View`: every render view would belong to one renderer. The consumer would have to create every render view again after the loss of a device.
- The name `View` of Filament: the term already denotes view space, as in the view matrix of a camera. It also denotes the view of a texture, which the module `renderer` reads through the getter `view` of `RenderDeviceTexture`. A bare `View` would therefore not identify the class outside its module, as 0021 states for `Device`. A named import also drops the namespace that qualifies the name in C++, as in `filament::View`. The consumer would read a bare `View` beside the views of user interface frameworks and beside `XRView` of WebXR. An `XRView` describes the view of one eye by a pose and a projection, as a camera does.
- The name `backgroundColor`, as in Unity and Godot: a background is a part of the content of a scene, as a skybox is, so the name remains free for the scene. The name also resembles the property of CSS, whose color reaches the screen without a tone mapper.
- The name `clearValue` of WebGPU: it also covers the textures that hold no color.
- The name `SceneView`: it names the input of the view, but the members of a view are the settings by which views of the same scene differ. The name also suggests that the class belongs to the module `scene`, which lies in a lower layer.
- A public `RenderDevice` that the consumer passes to the renderer, kept from 0027: every method of `gpu` would become public API.
- A frame loop inside the renderer, kept from 0027: it would exclude rendering on demand and several renderers in one loop.
- Cameras that the renderer finds in the scene, as in Bevy, kept from 0027: every camera would need an order, an activity flag, and a target.
- Methods of the renderer that assign the settings of a view, kept from 0027: the order of the calls would carry the logic of a frame with several views.
- A `ResizeObserver` or a method that assigns the size inside the renderer, kept from 0027: the resolution of a canvas is a policy of the page. A change of the size also clears the canvas.
- Automatic recovery from the loss of a device, kept from 0027 with another reason: WebGPU provides no way to cause an unexpected loss in a test. The method `destroy` produces the reason `destroyed`, for which 0021 dispatches no event.

## Consequences

- The replacement of `render(scene, camera)` by `render(renderView)` is a breaking change. The examples `03-renderer`, `04-input`, and `05-controllers` therefore create a render view.
- A later setting of a view joins `RenderView` without a change to the signature of `render`.
- Two canvases require two renderers and two devices, so a geometry that both canvases display is uploaded twice.
- A frame without a preceding `scene.update()` is drawn from the world matrices of the last update, without any error.
- `scene.update()` does not update a camera whose node is outside the scene of the render view. The renderer does not detect such a camera.
- The renderer does not reject a canvas that exceeds `maxCanvasSizePerDimension`. Such a canvas causes a GPU error.
- A consumer that omits the `devicelost` listener receives no notification of a loss and sees a canvas that no longer changes.
- The listeners of a renderer do not pass to the renderer that replaces it after a loss.
- The `target` of an event is an object of the device, so a listener cannot reach the renderer through the event.
- The details of the events are objects of WebGPU, so the public API contains their types.
- Automatic recovery, several render views of one canvas, and options of the device can be introduced later without a breaking change.
- The ADRs [0031](0031-input-system.md) and [0033](0033-scene-component-lifecycle.md) cite 0027 for its rules. Once the status of this ADR becomes `Accepted`, they cite this ADR instead. This change is an editorial correction. The superseded ADR [0029](0029-render-world-and-gpu-resources.md) keeps its citation of 0027 as history.
