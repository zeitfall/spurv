# Contributing to spurv

## Branches and pull requests

The `main` branch is always in a working state. Nothing is committed to `main` directly. Every change is made on a short-lived branch, whose name has this form:

```
<type>/<short-description-in-kebab-case>
```

The type is one of the [commit types](#commit-convention), as in `feat/add-feature-a`, `fix/correct-behavior-a`, or `docs/describe-decision-a`.

A branch is merged into `main` through a pull request with a **squash merge**. A squash merge turns the pull request into one commit on `main`, the squash commit. The title of the pull request becomes the first line of the squash commit. The title therefore follows the [commit convention](#commit-convention), whereas the commit messages on a branch are free-form.

## Commit convention

The project follows [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/).

```
<type>(<scope>): <subject>

[optional body]

[optional footer(s)]
```

The type states the kind of the change.

| Type       | Change                                                       |
| ---------- | ------------------------------------------------------------ |
| `feat`     | A new feature or a new public API                            |
| `fix`      | A bug fix                                                    |
| `perf`     | A change that improves performance without changing behavior |
| `refactor` | A code change that neither fixes a bug nor adds a feature    |
| `style`    | Formatting that does not change the meaning of the code      |
| `test`     | New or corrected tests                                       |
| `docs`     | Documentation only, including ADRs and code comments         |
| `build`    | Build scripts, the TypeScript configuration, or dependencies |
| `ci`       | The CI configuration                                         |
| `chore`    | Maintenance that fits nowhere else                           |
| `revert`   | A commit that reverts a previous commit                      |

The scope names the single module or repository area that the change affects. [docs/architecture.md](docs/architecture.md#modules-and-layers) lists the modules. The repository areas are `testing`, `examples`, `scripts`, and `deps`. The scope is omitted when the change affects more than one of them, or when the scope repeats the type, as in `docs(docs)`.

The commit convention also has these rules:

- The first line is at most 72 characters long, the type and the scope included.
- The subject is written in the imperative mood ("add", not "added" or "adds"), in lowercase except for code identifiers, and without a trailing period.
- A commit message has a body only when the subject cannot state a non-obvious *what* or *why*. A subtle fix, a trade-off, or a workaround often needs a body. The body of a commit message explains what changed and why, never how. It is wrapped at 72 characters. The body of a pull request becomes the body of the squash commit, so the body of a pull request follows the same rules.
- A breaking change is marked with `!` after the type or the scope **and** with a `BREAKING CHANGE:` footer that describes the migration.

Each of these examples is a complete commit message:

```
feat(module-a): add ClassA.methodA
```

```
fix(module-a): clamp the factor of ClassA.methodA to [0, 1]

A factor outside [0, 1] extrapolated beyond both endpoints. Callers
did not expect an extrapolation from an interpolation.
```

```
refactor(module-a)!: replace the ClassA.items array with an iterator

BREAKING CHANGE: `instanceA.items` is now a method that returns an
iterator. A caller iterates with `for (const item of instanceA.items())`
instead of an index into the array. A caller reads `instanceA.itemCount`
instead of `.length`.
```
