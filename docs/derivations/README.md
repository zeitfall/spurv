# Derivations

A derivation shows step by step how a formula that an ADR decides follows from a set of assumptions. It decides nothing. The formula, the reasons for it, and the rejected alternatives belong in the ADR.

The text of a derivation follows [writing-style.md](../writing-style.md).

A derivation is required for a formula that an ADR decides and that no source in [references.md](../references.md) derives. A formula that follows from a definition in one step requires none.

A derivation is stored in `docs/derivations/<quantity>.md`, where `<quantity>` names the quantity that it derives. It is written in the same change as the ADR that decides the formula. That ADR links to the derivation. When a later ADR changes the formula, the same change revises the derivation and links it to the later ADR. A derivation is deleted when no `Proposed` or `Accepted` ADR decides its formula.

## Template

A derivation follows this template. The list after the template states the rules of each part.

````markdown
# <Quantity> of <subject>

[NNNN](../decisions/NNNN-title.md) decides the <quantity> as:

```
<the formula as the ADR states it>
```

- Prerequisites: <the knowledge that the steps assume>.
- Example: <the input values that every check uses>.
- Result: <the value of the formula for the example>.

## Assumptions

- <A statement that the derivation takes as given, with its source.>

## Symbols

| Symbol | Meaning | Unit |
| ------ | ------- | ---- |
| `x`    | <...>   | <...> |

## Step 1. <The fact that the step establishes>

<The argument, ending in the fact as a formula.>

Check: <the fact evaluated for the example>.

## Code form

<The form that the code evaluates, derived from the formula.>

Check: <the result for the example, computed in this form>.

## Proofs

### <Name of the theorem or lemma>

<The proof.>
````

- **The header**, from the title to the result, holds everything that a user of the formula needs. The sections below it serve a reader who verifies or changes the formula.
- **Prerequisites** fix the depth of the steps. A step explains every fact beyond them and no fact within them.
- **Example** gives one set of input values. These values make no term of the formula zero. A check that the example cannot show, such as a limit or a special case, states its own values.
- **Assumptions** lists each assumption once, with the ADR, the definition, or the theorem that it comes from. An assumption that no step uses is omitted.
- **Symbols** is present when the steps use more than five symbols. It defines each symbol with its unit. A shorter derivation defines each symbol, with its unit, where the symbol first appears. A proof defines its own symbols in its text. A symbol has one meaning. Two symbols never differ only in case.
- **Steps** derive one fact each, from the assumptions, from earlier steps by number, or from a theorem or lemma by name. The heading of a step states its fact, so the headings alone read as the outline of the derivation. Each algebraic transformation is shown on its own line.
- **Check** ends each step. It gives every value that it computes, so that a calculator reproduces each one.
- **Code form** is present only when the code evaluates a form other than the formula of the ADR. Its check reproduces the result of the header.
- **Proofs** holds the proof of each theorem or lemma that a step uses and that the prerequisites do not cover. A step links to the proof instead of containing it. The section is omitted when it is empty.
