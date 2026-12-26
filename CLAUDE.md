# spurv

spurv is a graphics library based on WebGPU and TypeScript.

## Map

- `README.md` lists the requirements, the commands, and the role of every document.
- `CONTRIBUTING.md` describes the branches, the pull requests, and the commit convention. It is read before any change.
- `docs/writing-style.md` defines the rules of all prose of the repository. It is read before any prose is written.
- `docs/code-style.md` defines the rules that every file of code follows.
- `docs/api-conventions.md` defines the naming and the semantics of the public API. It is read before a public member is added or changed.
- `docs/architecture.md` describes the modules, the layers, the stages, the milestones, and the open questions.
- `docs/decisions/` contains the ADRs. Its `README.md` indexes them. The relevant ADR is read before a subsystem is changed.
- `docs/derivations/` contains the derivations of the formulas that the project derives itself, under the rules of its `README.md`. The relevant derivation is read before such a formula is changed.
- `docs/plans/` contains the checklists of the modules in progress, under the rules of its `README.md`. The relevant plan is read before work on a module begins.
- `docs/references.md` lists the external sources and how they may be used. It is read before any API or design is proposed.

## Assistant

- The assistant writes all its prose, chat replies and documents alike, about 80% of the way toward ASD-STE100 Simplified Technical English. In a language other than English, the same writing rules apply without the dictionary of ASD-STE100. Accuracy and the conditions that a reader needs take precedence over brevity. Documents follow [writing-style.md](docs/writing-style.md) in addition.
- The author writes the modules of the library, shaders included. The assistant explains and reviews them. It implements a part of a module only when the author asks for it.
- The assistant writes all other code, such as the scripts and the helpers of the tests. When it is unclear whether a part belongs to a module, the assistant asks the author before it writes that part.
- The assistant writes all tests and every comment in the repository, including the comments in code that the author writes.
- The assistant runs only read-only `git` and `gh` commands. The assistant runs a command that changes the repository or the remote only when the author explicitly asks for that command. A commit, a push, a merge, and a new pull request are examples of such a command.
- When the author ends a work session or asks to commit, the assistant proposes a git plan for the author to run. The git plan lists the commands in order and explains each command in one line. Its commands stage each file by an explicit path. The git plan gives the commit message, or the title and the body of the pull request, according to [CONTRIBUTING.md](CONTRIBUTING.md#commit-convention).
- Commits and pull requests carry no assistant attribution.
- Chat replies contain no mathematical symbols or arrows. The assistant writes notation in words or in ASCII, as [writing-style.md](docs/writing-style.md#sentences-and-words) prescribes. The language of a reply is not restricted.
