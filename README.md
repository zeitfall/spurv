# spurv

spurv is a graphics library based on WebGPU and TypeScript.

> The library is in early development. It has no usable API yet.

## Requirements

- Node.js 26 or later
- A browser with WebGPU support
- A GPU adapter for `npm test`, such as the adapter that the package `mesa-vulkan-drivers` provides on a Linux machine without a GPU

## Commands

`package.json` defines the scripts that these commands run.

| Command                           | Action                                                                                                                                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build:library`           | Emits the ESM files and the `.d.ts` files to `dist/library/`                                                                                                                          |
| `npm run check:types`             | Type-checks the sources, the tests, the scripts, the examples, and the Vite configuration                                                                                             |
| `npm run check:imports`           | Checks the module boundaries and the layers ([0010](docs/decisions/0010-module-boundaries-and-layers.md))                                                                             |
| `npm test`                        | Runs the unit tests and the golden image tests (`node:test`)                                                                                                                          |
| `UPDATE_GOLDEN_IMAGES=1 npm test` | Runs the tests and writes each rendered image as the golden image of its case when that golden image is missing or does not match ([0037](docs/decisions/0037-golden-image-tests.md)) |
| `npm run dev:examples`            | Serves the examples at `http://localhost:5173` with live reload ([0017](docs/decisions/0017-toolchain-and-examples.md))                                                               |
| `npm run build:examples`          | Builds the examples to `dist/examples/` ([0017](docs/decisions/0017-toolchain-and-examples.md))                                                                                       |
| `npm run preview:examples`        | Serves the built examples from `dist/examples/` at `http://localhost:4173`                                                                                                            |

## Documentation

- [Contributing](CONTRIBUTING.md) describes the branches, the pull requests, and the commit convention.
- [Writing style](docs/writing-style.md) defines how all prose of the repository is written.
- [Code style](docs/code-style.md) defines how code is formatted, structured, named, commented, and tested.
- [API conventions](docs/api-conventions.md) define the naming and the semantics of the public API of the library.
- [Architecture](docs/architecture.md) describes the current modules and the layers, the stages, the milestones, and the open questions.
- [ADRs](docs/decisions/README.md) record the architecture decisions and the reasons for them.
- [Derivations](docs/derivations/README.md) show step by step how each formula that an ADR decides, and that no listed source derives, follows from a set of assumptions.
- [Plans](docs/plans/README.md) hold the checklists of the modules in progress.
- [References](docs/references.md) list the external sources and the conditions under which they may be used.

## License

spurv uses the [MIT license](LICENSE).
