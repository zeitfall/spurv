# 0037. Golden image tests

- Status: Proposed
- Date: 2026-12-14

## Context

Milestone 6 introduces tone mapping and lighting ([architecture.md](../architecture.md#milestones)), whose correctness shows only in the pixels of a frame. A test therefore has to render a scene and compare the result with an approved image. Node provides no WebGPU, and the public `Renderer.create` requires an `HTMLCanvasElement`, which exists only in a browser. The constructor of `RenderDevice` also accepts the preferred canvas format, which `RenderDevice.create` obtains from WebGPU.

The answers build on these decisions:

- [0011](0011-colocated-tests.md), tests: a test lives next to its subject and may import the internal files of its module.
- [0017](0017-toolchain-and-examples.md), toolchain: tests run on the `.ts` sources under `node:test`, the workflow `Continuous Integration` runs `npm test` on every pull request, and tests that need a GPU are deferred. This ADR resolves that deferral.
- [0021](0021-render-device.md), render device: the constructor of `RenderDevice` accepts a `GPUDevice` that is already acquired.
- [0036](0036-color-and-tone-mapping.md), color: the tone mapping pass writes into a view of the texture of the canvas in the configured format with the suffix `-srgb`.
- [0038](0038-renderer-and-render-views.md), renderer: the constructor of `Renderer` accepts a `RenderDevice` and a `GPUCanvasContext`.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: only `renderer` and `src/testing` import `gpu`, within `src/` only `gpu`, `renderer`, and `src/testing` use WebGPU APIs, only `src/testing` imports the package `webgpu`, and `src/testing` is imported only by test files and is excluded from the build.

## Decision

### Runtime

- A test that renders runs in Node under `node:test` with the WebGPU implementation of the package `webgpu`. The package publishes dawn.node, the Node bindings of Dawn, with prebuilt binaries for macOS, Linux, and Windows. Dawn is also the implementation of WebGPU in Chrome.
- The package is a development dependency whose version is pinned exactly, because Dawn describes its Node bindings as work in progress.
- The helpers destroy the device and release their reference to the `GPU` object that the function `create` of the package returns when the tests of a file end, because Node does not exit while that object exists.
- The job of the workflow `Continuous Integration` installs `mesa-vulkan-drivers` before `npm test`, so that Dawn renders through lavapipe, a software implementation of Vulkan, on a runner without a GPU.
- A test that finds no GPU adapter fails and is not skipped, so a job without an adapter never passes without a comparison.

### Rendering

- A helper of `src/testing` creates a `GPUDevice` through the package and wraps it in a `RenderDevice` whose preferred canvas format is `rgba8unorm` on every platform, so that the order of the channels of the read pixels does not depend on the platform.
- A second helper provides a fake canvas whose `getContext` returns a fake `GPUCanvasContext`. A test passes the fake canvas to `createCanvasContext` of the `RenderDevice`, so the configuration of the context runs as in a browser. The `configure` of the fake context creates a texture with the configured format, view formats, and usage, which defaults to `RENDER_ATTACHMENT`, and it adds `COPY_SRC`. Its `getCurrentTexture` returns that texture.
- A test creates a `Renderer` through its constructor, renders a scene, and copies the texture of the stub into a buffer from which it reads the pixels.
- A test that runs on a device of the package lives in a file `<subject>.gpu.test.ts` next to its subject, apart from the tests that stub WebGPU. The helper replaces the global WebGPU constants that those tests stub, and `node:test` runs each file in a process of its own, so neither kind of test depends on the order of the tests.
- A rendered frame measures 64 by 64 pixels. A row of its pixels then occupies 256 bytes, the alignment that a copy from a texture into a buffer requires, and software rendering remains fast.

### Golden images

- A golden image is the approved image of one test case. It is stored as a PNG file in `src/testing/fixtures/golden-images/` and named after the module and the case, such as `renderer-tone-mapping-aces.png`. The directory `src/testing/fixtures/` holds every file that tests read, such as the textures and models of later milestones, and the build excludes it together with `src/testing`.
- A golden image is produced by the code under test and approved by eye before it is committed, and it is the only exception to the rule of [code-style.md](../code-style.md#tests) that expected values do not depend on the code under test. A result that can be derived by hand, such as the output of a tone mapper for a uniform color, is tested against that value instead, through the pixels that a test reads at chosen coordinates. A golden image is reserved for a result that only a whole image describes, such as rasterization, depth, and the orientation of a texture.
- Helpers of `src/testing` write PNG files with 8-bit RGBA pixels through `node:zlib`, and they read only files whose rows use the filter type None, the only one that they write, since a golden image is produced only by the code under test.
- A comparison helper loads a golden image by its name and accepts a rendered image when every channel differs by no more than a tolerance, except for a bounded fraction of pixels.
- A test whose golden image is missing fails.
- The command `UPDATE_GOLDEN_IMAGES=1 npm test` writes a rendered image as the golden image of its case when the golden image is missing or does not match, and it leaves a golden image that matches unchanged, so that a golden image changes only when the rendering changes beyond the tolerance.
- On a mismatch, the comparison helper writes the rendered image and an image of the differences into the directory `test-output/` at the root of the repository, which git ignores. The workflow uploads that directory as an artifact when the job fails. A later match or update removes the images of its case.

### Rejected alternatives

- Chrome without a window, driven by Puppeteer or Playwright, which the documentation of the package recommends for testing pages: it is a second runtime beside Node.
- The screenshot assertions of `@playwright/test` or of Vitest: either would add a second test runner beside `node:test`.
- Golden images in a directory of each module, next to the tests: the directory would be the only content of a module that is not code.
- A comparison of exact pixels: Metal on a development machine and lavapipe in continuous integration round floating-point values differently.
- The libraries `pngjs` and `pixelmatch`: two dependencies would replace about one hundred lines of helpers.
- Golden images in a directory at the root of the repository: the tests would read files outside `src/`, apart from the helpers that read them.
- The rendered images of a mismatch inside `src/testing/fixtures/`: the directory would mix generated files with the files that are committed.

## Consequences

- The tests do not cover the presentation of a real canvas by the browser, which the examples continue to verify by eye.
- The package contains the binaries of every platform, about 140 MB unpacked, which `npm ci` installs on every machine and in every job.
- A golden image produced on one machine may differ from the rendering of another machine within the tolerance.
- The tolerance and the fraction of pixels of the comparison are fixed together with the first golden images.
- An upgrade of the package can change the rendered pixels and then requires new golden images.
- `npm test` takes longer, and a development machine without a GPU adapter cannot pass it.
- A deleted test can leave its golden image behind, and the name of the file identifies the test that owned it.
- A test of milestone 7 that decodes an image through an API of the browser, such as `createImageBitmap`, cannot run in Node and requires a decision of its own.
