# 0037. Golden image tests

- Status: Proposed
- Date: 2026-12-14

## Context

This ADR decides how a test renders a scene and compares the result with an approved image.

Milestone 6 introduces tone mapping and lighting ([architecture.md](../architecture.md#milestones)), whose correctness shows only in the pixels of a frame. However, Node provides no WebGPU. The public `Renderer.create` requires an `HTMLCanvasElement`, which exists only in a browser. The constructor of `RenderDevice` also accepts the preferred canvas format, which `RenderDevice.create` obtains from WebGPU.

The decision builds on these ADRs:

- [0011](0011-colocated-tests.md), tests: a test lives next to its subject and may import the internal files of its module.
- [0017](0017-toolchain-and-examples.md), toolchain: tests run on the `.ts` sources under `node:test`. The workflow `Continuous Integration` runs the tests on every pull request. Tests that need a GPU are deferred.
- [0021](0021-render-device.md), render device: the constructor of `RenderDevice` accepts a `GPUDevice` that is already acquired.
- [0036](0036-color-and-tone-mapping.md), color: the tone mapping pass writes into a view of the texture of the canvas in the configured format with the suffix `-srgb`.
- [0038](0038-renderer-and-render-views.md), renderer: the constructor of `Renderer` accepts a `RenderDevice` and a `GPUCanvasContext`.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: only `renderer` and `src/testing` import `gpu`. Within `src/`, only `gpu`, `renderer`, and `src/testing` use WebGPU APIs. Only `src/testing` imports the package `webgpu`. `src/testing` is imported only by test files and is excluded from the build.

## Decision

### Runtime

- A test that renders runs in Node under `node:test` with the WebGPU implementation of the package `webgpu`. The package publishes dawn.node, the Node bindings of Dawn, with prebuilt binaries for macOS, Linux, and Windows. Dawn is also the implementation of WebGPU in Chrome.
- The package is a development dependency whose version is pinned exactly, because Dawn describes its Node bindings as work in progress.
- The function `create` of the package returns a `GPU` object. When the tests of a file end, the helpers destroy the device and release their reference to that object. Node does not exit while that object exists.
- The job of the workflow `Continuous Integration` installs `mesa-vulkan-drivers` before `npm test`. On a runner without a GPU, Dawn then renders through lavapipe, a software implementation of Vulkan.
- A test that finds no GPU adapter fails and is never skipped, so a job without an adapter never passes without a comparison.

### Rendering

- A helper of `src/testing` creates a `GPUDevice` through the package and wraps it in a `RenderDevice`. The preferred canvas format of the `RenderDevice` is `rgba8unorm` on every platform, so the channels of the read pixels always have the same order.
- A second helper provides a fake canvas whose `getContext` returns a fake `GPUCanvasContext`. A test passes the fake canvas to `createCanvasContext` of the `RenderDevice`, so the configuration of the context runs as in a browser. The method `configure` of the fake context creates a texture with the configured format, view formats, and usage. The usage defaults to `RENDER_ATTACHMENT`. The method `configure` always adds `COPY_SRC` to the usage. The method `getCurrentTexture` of the fake context returns that texture.
- A test that renders a scene creates a `Renderer` through its constructor. The test renders the scene and copies the texture of the fake context into a buffer. It then reads the pixels from that buffer.
- A test that runs on a device of the package lives in a file `<subject>.gpu.test.ts` next to its subject. The tests that stub WebGPU live in other files. The helper that creates the `GPUDevice` replaces the global WebGPU constants that those tests stub. Neither kind of test depends on the order of the tests, because `node:test` runs each file in a process of its own.
- A rendered frame measures 64 by 64 pixels. A row of its pixels then occupies 256 bytes, the alignment that a copy from a texture into a buffer requires. Software rendering of a frame of this size is also fast.

### Golden images

- A golden image is the approved image of one test case. It is stored as a PNG file in `src/testing/fixtures/golden-images/` and named after the module and the case, such as `renderer-normal-material-cube.png`.
- The directory `src/testing/fixtures/` holds every file that tests read, such as the textures and models of later milestones. The build excludes this directory together with `src/testing`.
- The code under test produces a golden image. A golden image is approved by eye before it is committed.
- A golden image is the only exception to the rule of [code-style.md](../code-style.md#tests) that expected values do not depend on the code under test.
- A result that can be derived by hand is tested against the derived value. An example is the output of a tone mapper for a uniform color. The test reads the pixels at chosen coordinates for this comparison.
- A golden image is reserved for a result that only a whole image describes, such as rasterization, depth, and the orientation of a texture.
- Helpers of `src/testing` write PNG files with 8-bit RGBA pixels through `node:zlib`. They write every row with the filter type None. They read only files with this filter type, because only these helpers write golden images.
- A comparison helper loads a golden image by its name. A pixel matches when each of its channels differs from the golden image by at most 2 on the scale from 0 to 255. This number is the tolerance. The helper accepts a rendered image of the same size when at most 0.5 percent of its pixels do not match.
- A test whose golden image is missing fails, unless the variable `UPDATE_GOLDEN_IMAGES` is 1.
- The command `UPDATE_GOLDEN_IMAGES=1 npm test` writes a rendered image as the golden image of its case when the golden image is missing or does not match. The command leaves a golden image that matches unchanged, so a golden image changes only when the rendering changes beyond the tolerance.
- On a mismatch, the comparison helper writes the rendered image into the directory `test-output/`. It also writes an image of the differences when a golden image of the same size exists. Git ignores this directory, which lies at the root of the repository. The workflow uploads that directory as an artifact when the job fails. A later match or update removes the images of its case.

### Rejected alternatives

- Chrome without a window, driven by Puppeteer or Playwright: it would add a second runtime beside Node. The documentation of the package recommends Puppeteer for tests of web pages.
- The screenshot assertions of `@playwright/test` or of Vitest: either would add a second test runner beside `node:test`.
- Golden images in a directory of each module: the directory would be the only content of a module that is not code.
- A comparison of exact pixels: Metal on a development machine and lavapipe in continuous integration round floating-point values differently.
- The libraries `pngjs` and `pixelmatch`: two dependencies would replace fewer than 400 lines of helpers.
- Golden images in a directory at the root of the repository: the tests would read files outside `src/`, apart from the helpers that read them.
- The rendered images of a mismatch inside `src/testing/fixtures/`: the directory would mix generated files with the files that are committed.

## Consequences

- This ADR resolves the deferral of tests that need a GPU, which 0017 states.
- The tests do not cover the presentation of a real canvas by the browser, which the examples continue to verify by eye.
- The package contains the binaries of every platform, about 140 MB unpacked, which `npm ci` installs on every machine and in every job.
- A golden image produced on one machine can differ from the rendering of another machine within the tolerance.
- An upgrade of the package can change the rendered pixels. A change beyond the tolerance requires new golden images.
- `npm test` takes longer. It cannot pass on a development machine without a GPU adapter.
- A deleted test can leave its golden image behind. The name of the file identifies the test that owned it.
- A test of milestone 7 that decodes an image through an API of the browser, such as `createImageBitmap`, cannot run in Node. Such a test requires a decision of its own.
