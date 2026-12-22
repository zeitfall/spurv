# Writing style

## Scope

These rules apply to all prose of the repository: documents, comments, string literals, commit messages, and pull request titles and bodies. The prose is written in English.

The rules adapt ASD-STE100 Simplified Technical English. Clarity and accuracy take precedence over strict compliance with that standard. The terms of the field replace the dictionary of that standard.

## Characters

- The prose contains ASCII characters only.
- Mathematical notation is written in words, such as "pi" or "at least", or with ASCII notation, such as `>=`, `*`, `+/-`, `-Z`, or `[0, 1]`. Otherwise the sentence is rephrased.
- An arrow is replaced with a word or a list.

## Register

- Prose is formal and declarative, in the third person and the simple present. The simple past states a past event. The word "would" states the effect of a rejected alternative.
- Prose contains no first or second person, no contractions, no hedging, and no Latin abbreviations such as "e.g." or "i.e.". It contains no filler such as "simply", "just", "basically", or "note that".
- A sentence names the actor of an action when the actor is known: "`ClassA` rejects the value", not "the value is rejected". A rule that binds any contributor stays passive: "a plan is deleted".
- An action is stated with a verb: "`ClassA` validates the angle", not "the validation of the angle".

## Sentences

- A sentence states one fact, one rule, or one decision.
- A sentence has at most 25 words. An identifier, a formula in backticks, a number with its unit, and a link count as one word each. The label that opens a list item and ends with a colon does not count.
- A second statement joins a sentence only when a connecting word, such as "because", "so", or "but", states its relation to the first statement. The conjunction "and", a semicolon, a colon, and a participle clause never join two statements. Two verbs that share one subject form one statement. A relative clause, such as ", which ...", is a part of the statement that contains it.
- A pronoun or a relative clause refers to exactly one possible noun.
- Articles and the conjunction "that" are never omitted, list items included. A heading or a title can omit an article.
- A vertical list and a column of a table hold only parallel items.
- A cell of a table holds a sentence or a phrase. A phrase follows the rules of a sentence. A phrase that states an action starts with a verb in the third person, such as "Runs the tests". A semicolon can separate the items of a list in a cell.

## Words

- A concept has one term in all documents. A term has one meaning. A synonym never replaces a term for variety. An abbreviation and its full form count as two terms.
- A term of the field, such as "dot product", is used in its standard meaning without a definition. A term of the project is defined once, in the document that introduces it. The definition precedes the first use of the term or accompanies it.
- After its first use, a term can take a short form, such as "flux" for "luminous flux". The short form is used only when no other term of the document contains it.

## Content

- Each document and each section opens with the statement that a reader needs first: the question, the decision, the rule, or the result. A table or a code block never opens a section. A subheading can open a section without a statement before it.
- A document omits what a reader of the field knows. It states a detail when that reader can misread or misapply the document without that detail.
- A document keeps every condition, exception, and limit that a reader needs. Information is never removed only to shorten a document.

## Documents

- Instructions are the contributing guide, the code style, this document, and the workflow rules for ADRs, plans, and derivations. Instructions apply unchanged to another project.
- Instructions name no class, module, or function of the library. An unavoidable example uses placeholder names such as `ClassA` or `variableA`. Instructions can name any other part of the repository, such as a document, a folder, or a tool.
- The code style and the API conventions state each rule once and in its final form. They give no reason for a rule and mention neither an alternative nor an earlier rule. A reason that is worth keeping is recorded in an ADR.
- Each fact is stated in exactly one file, and only once in that file. Other files link to that file. The [README](../README.md#documentation) lists the role of each document. The [docs/decisions/README.md](decisions/README.md) file states when an ADR is required.
