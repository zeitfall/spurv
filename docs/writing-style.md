# Writing style

This document defines how the prose of the repository is written. Its rules apply to all documents, comments, string literals, commit messages, and pull request titles and bodies. The prose is written in English. The [commit convention](../CONTRIBUTING.md#commit-convention), the templates of [TSDoc](code-style.md#tsdoc), and the format of [error messages](code-style.md#errors) take precedence over these rules.

The rules adapt ASD-STE100 Simplified Technical English. Clarity and accuracy take precedence over strict compliance with that standard. The terms of the field replace the dictionary of that standard.

## Sentences and words

Prose is formal and declarative, in the third person and the simple present. The simple past states a past event. The word "would" states the effect of a rejected alternative. The register also follows these rules:

- Prose contains no first or second person, no contractions, no hedging, and no Latin abbreviations such as "e.g." or "i.e.". It contains no filler such as "simply", "just", "basically", or "note that".
- A sentence names the actor of an action when the actor is known: "`ClassA` rejects the value", not "the value is rejected". A rule that binds any contributor stays passive: "a plan is deleted".
- An action is stated with a verb: "`ClassA` validates the angle", not "the validation of the angle".

A sentence states one fact, one rule, or one decision. Sentences, lists, and tables also follow these rules:

- A sentence has at most 25 words. An identifier, a formula in backticks, a number with its unit, and a link count as one word each. The label that opens a list item and ends with a colon does not count.
- A second statement joins a sentence only when a connecting word, such as "because", "so", or "but", states its relation to the first statement. The conjunction "and", a semicolon, a colon, and a participle clause never join two statements. Two verbs that share one subject form one statement. A relative clause, such as ", which ...", is a part of the statement that contains it.
- A pronoun or a relative clause refers to exactly one possible noun.
- Articles and the conjunction "that" are never omitted, list items included. A heading or a title can omit an article.
- A vertical list and a column of a table hold only parallel items.
- A cell of a table holds a sentence or a phrase. A phrase follows the rules of a sentence. A phrase that states an action starts with a verb in the third person, such as "Runs the tests". A semicolon can separate the items of a list in a cell.

A concept has one term in all documents. A term has one meaning. A synonym never replaces a term for variety. An abbreviation and its full form count as two terms. Terms also follow these rules:

- A term of the field, such as "dot product", is used in its standard meaning without a definition. A term of the project is defined once, in the document that introduces it. The definition precedes or accompanies the first use of the term.
- After its first use, a term can take a short form, such as "flux" for "luminous flux". The short form is used only when no other term of the document contains it.

The prose contains ASCII characters only. Mathematical notation and arrows follow these rules:

- Mathematical notation is written in words, such as "pi" or "at least", or with ASCII notation, such as `>=`, `*`, `+/-`, `-Z`, or `[0, 1]`. Otherwise the sentence is rephrased.
- An arrow is replaced with a word or a list.

## Documents

Each fact is stated in exactly one file, and only once in that file. Other files link to that file. The [README](../README.md#documentation) lists the role of each document. The [docs/decisions/README.md](decisions/README.md) file states when an ADR is required.

The content of every document follows these rules:

- Each document and each section opens with the statement that a reader needs first: the question, the decision, the rule, or the result. A table or a code block never opens a section. A subheading can open a section without a statement before it.
- A document omits what a reader of the field knows. It states a detail when that reader can misread or misapply the document without that detail.
- A document keeps every condition, exception, and limit that a reader needs. Information is never removed only to shorten a document.

The sections and the headings of a document follow these rules:

- A new rule goes into an existing section. A new section is added only when no existing section fits the subject and the author agrees.
- A section holds several related rules. A heading is not created for one or two rules.
- A document has one level of headings below its title. Only the code style, an ADR, and a derivation can have two.
- A heading and the title of a document are written in sentence case. Only the first word of a sentence and a proper name begin with an uppercase letter. An identifier, an acronym, a formula, and the name of the project keep their own case.
- Bold text does not replace a heading as the title of a group of paragraphs or lists. A bold label or a bold term in a list item is not such a title.

These rules apply only to the documents that they name:

- Instructions are the contributing guide, the code style, this document, and the workflow rules for ADRs, plans, and derivations. Instructions apply unchanged to another project.
- Instructions name no class, module, or function of the library. An unavoidable example uses placeholder names such as `ClassA` or `variableA`. Instructions can name any other part of the repository, such as a document, a folder, or a tool.
- The code style and the API conventions state each rule once and in its final form. They give no reason for a rule and mention neither an alternative nor an earlier rule. A reason that is worth keeping is recorded in an ADR.
