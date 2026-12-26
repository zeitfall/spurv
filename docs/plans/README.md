# Plans

A plan is the checklist of the work on one module in one milestone. An item of the checklist states one part of that work. A plan holds no reasons, which belong in an ADR. It restates no ADR.

The text of a plan follows [writing-style.md](../writing-style.md).

A plan is stored in `docs/plans/<module>.md` and exists while a milestone changes its module. A plan fixes only a detail that an ADR leaves to it, such as a default value.

An item is checked once it is implemented, tested, and reviewed by the author and the assistant. [CLAUDE.md](../../CLAUDE.md#assistant) assigns who implements and who tests. When an ADR adds work to the module during the milestone, the items of that work join the plan. When an open question is resolved, its answer moves to an item, to an ADR, or to a convention document. The question is then removed. The code style and the API conventions are convention documents.

A plan is deleted once its goal is reached and every item is checked.

## Template

A plan follows this template. The list after the template states the rules of each part.

```markdown
# <module>

Goal: <what the module provides at the end of the milestone>, for milestone <N> ([architecture.md](../architecture.md#milestones)), as [NNNN](../decisions/NNNN-title.md) decides.

## <Part of the work>

- [ ] <One sentence that is true once the item is done.>

## Out of scope

<Work that the goal suggests but the plan excludes.>

## Open questions

- <A question about the module that blocks an item and that no ADR answers.>
```

- **Goal** is the first line. It names the milestone and every ADR whose decisions the plan implements. It names a planned ADR by its topic. It states the deliverable, so that a reader can tell when the goal is reached.
- **Parts** group the items under headings. Parts and items are in the order of the work, so the first unchecked item states the next work.
- **An item** is one sentence in the present tense that is true once the item is done. An example is "`ClassA.methodA` throws a `RangeError` for a negative value." One review verifies the item. The item links to the ADR or the convention document that it implements and states only what that document leaves open.
- **Out of scope** names the work that a reader could expect from the goal and that the plan excludes.
- **Open questions** holds only the questions that concern the module of the plan.

A section without content is omitted.
