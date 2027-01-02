# Code style

This document defines how the code of the repository is formatted, named, commented, structured, and tested. Its rules apply to all TypeScript in the repository, including tests, scripts, and examples. The WGSL that a TypeScript file contains follows [Shaders](#shaders). The naming and semantics of the public API are defined in [api-conventions.md](api-conventions.md).

In the examples, `// ...` marks omitted code and is not part of the style. Placeholder names such as `ClassA` or `variableA` stand for any identifier of the corresponding kind.

Two terms are used throughout the document:

- A **value type** is a class whose entire state is held in public component fields or in a single component array. A vector and a matrix are examples.
- A **hot path** is any constructor, accessor, or method of a value type, together with any code that runs at least once per frame.

## Formatting

- Code is indented with 4 spaces. JSON and YAML are indented with 2 spaces.
- A line is at most 120 characters long. URLs and string literals that cannot be split are exempt.
- Files are encoded in UTF-8 with LF line endings, end with a newline, and carry no trailing whitespace.
- Only ASCII characters are used ([writing-style.md](writing-style.md#sentences-and-words)).

`.editorconfig` declares these settings, except the ASCII rule and the trailing whitespace of Markdown files.

The numbered rules below place the blank lines. When two of these rules disagree, the one listed later takes precedence.

1. One blank line separates logical blocks. Two consecutive blank lines never appear.
2. A blank line follows a group of declarations, precedes `return`, and surrounds every control-flow statement (`if`, `for`, `while`, `do`, `switch`, `try`).
3. Related variables form a group. The variables of a group share a prefix that names their entity, such as `canvasWidth` and `canvasHeight`. A blank line separates one group from the next. The fields of a class are grouped in the same way, by the responsibility that they serve. Fields that share a prefix belong to the same group.
4. A declaration that spans more than one line is set apart from its neighbors by blank lines, even inside a group. A comment directly above a declaration belongs to it.
5. A blank line never directly follows an opening brace or directly precedes a closing brace.

Within a class, one blank line separates the static initialization block, the constructor, each accessor, and each method from one another.

```ts
function computeAspectRatio(canvas: HTMLCanvasElement) {
    const canvasWidth = canvas.clientWidth;
    const canvasHeight = canvas.clientHeight;

    if (canvasHeight === 0) {
        return 1;
    }

    return canvasWidth / canvasHeight;
}
```

The syntax follows these rules:

- Strings use single quotes. Template literals are reserved for interpolation and multi-line strings.
- Every statement ends with a semicolon.
- A comma-separated list that spans several lines ends with a trailing comma. A single-line list takes none. The rule covers arrays, objects, parameters, arguments, type parameters, tuples, imports, and exports.
- Every control-flow body is enclosed in braces. The opening brace stays on the line of the statement. The body begins on the next line. The keywords `else`, `catch`, and `finally` begin on the line after the closing brace.
- In the product of a scalar and a component, the scalar comes first: `scalarA * this.x`. A product of two components keeps the operand order of the formula that it implements: `this.x * variableA.x`.
- Exponentiation is written with `Math.pow`. The operator `**` is not used.
- The parameters of an arrow function are always parenthesized: `(value) => value * 2`.
- Braces have inner spaces, but brackets have none: `{ a, b }`, `[1, 2]`.

Negations and comparisons are written under these rules:

- The logical `!` operator is forbidden. A negated boolean is written with `=== false`.
- A value that is not a boolean is compared explicitly: `=== null`, `!== 0`.
- The `!==` operator is unrestricted.
- When an `if` statement has an `else` branch, the positive condition comes first. A condition is negative when it uses `=== false` or `!==`.

A ternary expression is allowed only when all of the following hold. Every other conditional is written with `if`.

- It is not nested.
- Neither its condition nor its branches have side effects.
- Each branch is a literal (a signed number included) or an identifier: `const sign = value < 0 ? -1 : 1;`.

## Naming

The case of a name depends on the kind of the named entity:

| Kind                                                  | Case                                   | Example                  |
| ----------------------------------------------------- | -------------------------------------- | ------------------------ |
| Classes, interfaces, type aliases, enum objects       | PascalCase                             | `ClassA`, `InterfaceA`   |
| Methods, functions, variables, parameters, properties | camelCase                              | `methodA()`, `variableA` |
| `#private` fields and methods                         | camelCase                              | `#fieldA`, `#methodA()`  |
| Module constants and lookup tables                    | CONSTANT_CASE                          | `CONSTANT_A`             |
| Static constants                                      | CONSTANT_CASE                          | `ClassA.CONSTANT_A`      |
| Enum keys                                             | CONSTANT_CASE                          | `EnumA.KEY_A`            |
| Type parameters                                       | `T`, or `TName` when there are several | `Map<TKey, TValue>`      |

Every other binding, local `const` included, uses camelCase. [Module scope](#module-scope) defines enum objects, lookup tables, and scratch variables.

In CONSTANT_CASE, digits attach to the word that they follow, as in `POINT2` for a key derived from `Point2` and `BASE64_CODEC` for `Base64Codec`.

Acronyms follow these rules:

- An acronym is written in uppercase inside an identifier: `HTTPClient`, `toJSON`, `loadURL`.
- An acronym that opens a camelCase identifier is written in lowercase: `httpClient`, `url`.
- `id` is treated as a word: `id`, `instanceId`.

Every name is spelled with full words: `position`, `direction`, `index`. The only short forms permitted are the following:

- the loop counters `i`, `j`, and `k`;
- `id`;
- `min` and `max`, either alone or within a compound identifier such as `minDepth`;
- the name of a `Math` function, such as `sin` or `sqrt`, within a compound identifier for a value of that function, such as `sinHalfAngle`;
- the acronyms and domain terms listed in [api-conventions.md](api-conventions.md#vocabulary).

Code that implements a mathematical formula, outside of tests, may name its local variables after the notation of that formula: `ax`, `k0`, `c00`. This notation takes precedence over the shared-prefix grouping of [Formatting](#formatting). A quantity keeps the same name throughout its module.

Prefixes and nouns are restricted under these rules:

- The `_` prefix is reserved for scratch variables and for unused parameters ([Classes and functions](#classes-and-functions)).
- Interfaces carry no `I` prefix.
- Abstract classes carry no `Abstract` or `Base` prefix.
- Vague nouns such as `Manager`, `Helper`, `Util`, `Data`, or `Info` are not used. A name states the responsibility: `ResourceCache`, `ResourceLoader`.
- A name does not begin with a prefix reserved by a platform API that the project depends on.

Booleans, and methods that answer a question, are named under these rules:

- A boolean property or accessor is named with an adjective or a participle (`enabled`, `visible`). It is named with a verb phrase when a single word is insufficient (`allowOverflow`). The `is` prefix is never used.
- A boolean variable is named with a single adjective when that adjective identifies the state unambiguously. Otherwise its name begins with the subject, continues with `Is`, `Was`, `Has`, or `Can`, and ends with the condition: `itemIsDisabled`, `itemWasRemoved`, `nodeHasChildren`.
- A boolean variable that states whether a collection already holds an item is named with the subject followed by `AlreadyExists`: `itemAlreadyExists`. Some values, such as a key or a position, may be held by only one item of a collection. A boolean variable that states whether an item already holds such a value is named with the value followed by `AlreadyTaken`: `keyAlreadyTaken`.
- A method that answers a question is named with a verb: `equals()`, `contains()`, `intersects()`.

A method name takes a preposition only in two cases:

- The role of its argument is ambiguous without the preposition: `projectOnto(vectorA)`.
- The preposition names an operation of another object before or after which the method is called: `prepareForOperationA()`.

Symmetric operations take no preposition: `distance(pointA)`. Binary operations that store their result in the receiver also take none: `subtract(fractionA)`.

Only one other class creates and uses the instances of some classes, as parts of its implementation. The name of such a class begins with the name of that other class. The parts of `ClassA` are named `ClassAPartA` and `ClassAPartB` and live in `class-a-part-a.ts` and `class-a-part-b.ts`.

## Comments

Implementation code is not commented. Code that is hard to follow is rewritten through better naming and extraction.

Only the following comments are permitted:

- TSDoc, where [TSDoc](#tsdoc) requires it.
- The comment `/** @internal */` on a re-export ([Exports](#exports)).
- A link to an external bug that the code works around.
- The reason for a compiler directive or an `any`, as in `// @ts-expect-error TS2542: ArrayLike<number> is read-only.`
- `// TODO: <description>`.
- The reason why code is deliberately duplicated from another member, as in `// Inlined from methodA: the result reuses variableA.`
- Group dividers ([Classes and functions](#classes-and-functions)), the dividers of stages in `types.ts` ([Types](#types)), and the dividers of the parts of an example ([Examples](#examples)).

### TSDoc

TSDoc is required on every export of a module's `index.ts` and on every public or `protected` member of an exported class. The public fields of value types are exempt.

A comment opens with one sentence that states what the declaration does. The sentence follows these rules:

- It is written in plain English and uses the standard term of the field, such as "dot product" or "linear interpolation".
- It contains no formulas, symbols, or notation, no citations ([references.md](references.md)), and no implementation details.
- It describes what the caller gains and never how the result is computed.
- Outside a mathematical module, it assumes no knowledge of the underlying mathematics or of the internals of the library.
- Its register follows [writing-style.md](writing-style.md#sentences-and-words).

The tags follow these rules:

- The permitted tags are `@param name - Description.`, `@typeParam`, `@returns`, `@throws`, `@remarks`, `@internal`, and `@deprecated`. Tags carry no types.
- `@remarks` states a fact that the caller must know and the sentence cannot state. Examples are the result for degenerate input, the mutation of an argument, and the reason for a `protected` member. Each fact takes one short sentence. A fact that the sentence can state, such as the order of elements, belongs in the sentence.
- Units are always stated in `@remarks`: "The angle is in radians."
- `@returns` is omitted when the method returns `this` and when the sentence names the returned value, as "Computes..." and "Creates..." do. It is required by "Writes...", "Copies...", and a computation into a target.
- The documentation of a class does not state conventions of its methods, such as which of them return the instance.
- Blank lines separate the sentence, the group of `@typeParam` and `@param` tags, `@returns`, the group of `@remarks` tags, and each remaining tag.

All declarations of one kind share a template, which fixes the verb and the structure of the sentence.

- The verb of a template is never replaced by a synonym.
- The receiver is referred to as "this \<type\>". An argument is referred to as "the given \<noun\>".
- A term keeps its standard preposition: "the distance between", "the interpolation between".
- A parameter is described by the noun of its role or by an infinitive construction, and never by a passive participle: "The task to append".
- A new kind of declaration adds a row to the table before its first comment is written.

| Declaration                     | Template                                                                             | Example                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Class, interface, type alias    | `A <noun phrase>.`                                                                   | A rational number stored as a numerator and a denominator.                  |
| Constructor                     | `Creates <noun phrase> with the given <noun>.`                                       | Creates a fraction with the given numerator and denominator.                |
| Constructor without parameters  | `Creates <noun phrase>.`                                                             | Creates an empty queue.                                                     |
| Value computed without mutation | `Computes the <term> of <operands>.`                                                 | Computes the greatest common divisor of the given integers.                 |
| New instance                    | `Creates a copy of this <type>.`                                                     | Creates a copy of this fraction.                                            |
| Mutation of the receiver        | `Sets this <type> to <result>.`                                                      | Sets this fraction to the sum of itself and the given fraction.             |
| Predicate                       | `Determines whether <condition>.`                                                    | Determines whether this fraction equals the given fraction.                 |
| Boolean accessor                | `Indicates whether <condition>.`                                                     | Indicates whether this queue holds no tasks.                                |
| Output into a target            | `Writes <noun phrase> into the given <noun>.`                                        | Writes the numerator and denominator of this fraction into the given array. |
| Copy into a target              | `Copies <noun phrase> into the given <noun>.`                                        | Copies the bounds of this panel into the given rectangle.                   |
| Computation into a target       | `Computes <noun phrase> into the given <noun>.`                                      | Computes the reduced form of this fraction into the given fraction.         |
| Application to an argument      | `Applies <noun phrase> to the given <noun>.`                                         | Applies the discount of this coupon to the given price.                     |
| Change of a collection          | `Appends <noun phrase> to <collection>.`, `Removes <noun phrase> from <collection>.` | Appends the given task to the end of this queue.                            |
| Iterator                        | `Creates an iterator over <noun phrase>.`                                            | Creates an iterator over the tasks of this queue, in order.                 |
| Lookup                          | `Looks up <noun phrase>.`                                                            | Looks up the task of this queue with the given name.                        |
| Submission                      | `Submits <noun phrase> to <target>.`                                                 | Submits the given tasks to this queue.                                      |
| Release                         | `Destroys <noun phrase>.`                                                            | Destroys this queue and releases its resources.                             |
| Update of derived state         | `Updates <target> from <source>.`                                                    | Updates the layout of this panel from its current settings.                 |
| Callback                        | `Responds to <event>.`                                                               | Responds to the removal of this panel from the given window.                |
| Assertion                       | `Asserts that <condition>.`                                                          | Asserts that the given numbers are equal within the tolerance.              |
| Field, constant                 | `The <noun phrase>.`                                                                 | The fraction equal to zero.                                                 |
| Parameter                       | `The <role>.` or `The <noun> to <verb>.`                                             | The addend. The task to append.                                             |

```ts
/**
 * A rational number stored as a numerator and a denominator.
 */
class Fraction {
    /**
     * Sets this fraction to the sum of itself and the given fraction.
     *
     * @param fraction - The addend.
     */
    add(fraction: Fraction) {
        // ...
    }

    /**
     * Sets this fraction to its reciprocal.
     *
     * @remarks A zero fraction is left unchanged.
     */
    reciprocate() {
        // ...
    }
}
```

## Files

A file has one subject, which is one of the following:

- one class;
- one enum object ([Enum objects](#enum-objects));
- one lookup table or one side table, together with its functions ([Lookup tables and side tables](#lookup-tables-and-side-tables));
- one group of related functions or constants;
- the shared types of a module, in `types.ts` ([Types](#types));
- the re-exports of a module, in `index.ts` ([Exports](#exports)).

Files and directories are named under these rules:

- File and directory names use kebab-case: `class-a.ts`. Root documents whose names are conventionally uppercase, such as the README or the license, are exempt.
- A numbered name starts with its number followed by a hyphen: `0001-record-decisions.md`, `01-example-a/`.
- Digits attach to the word that they follow. For example, a class `Base64Codec` lives in `base64-codec.ts`.
- An acronym counts as a single word. For example, a class `HTTPClient` lives in `http-client.ts`.
- A test file is named after its subject: `<subject>.test.ts`. The tests of a subject that run on a GPU device live in `<subject>.gpu.test.ts` ([0037](decisions/0037-golden-image-tests.md)).

The parts of a file appear in this order:

1. Imports.
2. Module constants.
3. Local types.
4. Side tables.
5. Classes and functions.
6. The shader of the class ([Shaders](#shaders)).
7. Scratch variables ([Module scope](#module-scope)).
8. The export statement.

A function that serves only the class of its file follows that class.

```ts
import type { ClassB } from './class-b.ts';

interface EntryA {
    propertyA: number;
    propertyB: number;
}

class Point2 {
    // ...
}

const _point2A = new Point2();

export { Point2 };
```

The [architecture](architecture.md#modules-and-layers) lists the stages of some modules in order. Files, re-exports, and groups of types are ordered by stage under these rules:

- A file belongs to the stage that its name contains as one or more consecutive words. A group of types belongs to the stage of its first type. A name that contains several stages belongs to the one that the list places last.
- An item of an earlier stage precedes an item of a later stage. An item that belongs to no stage follows every item that belongs to one.

### Imports

The statements follow these rules:

- A file has at most one import statement for each source.
- A name that is used only in type positions carries the inline `type` modifier.
- When every name of a statement is used only in type positions, the statement is written as `import type { ... }` ([0030](decisions/0030-code-style-reasons.md)).
- Runtime imports between the files of one module never form a cycle ([0030](decisions/0030-code-style-reasons.md)).

The names inside the braces follow these rules:

- The names used as values come first. The names that carry the `type` modifier follow them.
- Each of the two parts keeps the export order of the source, or alphabetical order when the source is external.
- One or two names stay on one line. Three or more names take one line each.

The statements form three parts. One blank line separates one part from the next. The parts are arranged in this order:

1. External modules (`node:` built-ins and packages), ordered alphabetically by source.
2. The other modules of the library, in the order of the module table of the [architecture](architecture.md#modules-and-layers). One blank line separates each of these statements from the next.
3. The files of the same module, in two blocks separated by one blank line: the statements that import values, followed by the `import type` statements. Within each block, the statements follow the order in which the `index.ts` of the module arranges its re-exports ([Exports](#exports)). That order goes by the stage and the kind of the source file and then by the rule of its group. The order holds whether or not `index.ts` re-exports the file. Within a block, only a statement that spans several lines is set apart by blank lines ([Formatting](#formatting)).

Test files arrange their imports as described in [Tests](#tests).

```ts
import { ClassA, type InterfaceA } from '../module-a/index.ts';

import {
    ClassB,
    functionA,
    CONSTANT_A,
    type ClassC,
    type InterfaceB,
} from '../module-b/index.ts';

import type { ClassD } from '../module-c/index.ts';

import { ClassE } from './class-e.ts';
import { getEnumASize } from './enum-a-sizes.ts';

import type { InterfaceC } from './types.ts';
```

### Exports

Every file except `index.ts` follows these rules:

- The file exports its names through a single `export { ... };` statement at the end, which lists them in the order of their declarations.
- Inline `export` keywords are not used.
- A class file exports only its class.
- The names of an export statement are laid out as the names of an import are ([Imports](#imports)).
- Test files, example files, and script entry points have no export statement. Code that several scripts share lives in a separate file next to them, which is not an entry point.
- A default export appears only in a configuration file that a tool loads through its default export. Such a file declares the configuration as a constant and exports it in the final statement as `export { configA as default };`.

The `index.ts` of a module follows these rules:

- The file contains only named re-exports, such as `export { ClassA } from './class-a.ts';` and `export type { InterfaceA } from './types.ts';`. `export *` is not used.
- The file has one re-export for each source file. The names of a re-export keep the export order of that file and are laid out as the names of an import are.
- A re-export that exists only for another module of the library is preceded by the comment `/** @internal */`. A re-export carries no tag when a signature of the public API contains the exported entity. The tag stands on the re-export and never on the declaration ([0030](decisions/0030-code-style-reasons.md)).
- The re-exports form groups according to the stage ([Files](#files)) and the kind of the source file. One blank line separates one group from the next. The groups are ordered by stage. The groups of one stage are ordered by kind in this order: classes, functions, enum objects and constants, and types. A lookup table file and a side table file count as files of functions.
- Within the group of classes, a class precedes the classes that it owns or creates. A base class precedes its subclasses. Value types are ordered by family: vectors, then quaternions, then matrices. The types of one family are ordered by ascending dimension. Classes that none of these rules relates are ordered alphabetically by the path of their source.
- Within every other group, the re-exports are ordered alphabetically by the path of their source.
- Paths are compared without the file extension. For example, `./enum-a.ts` precedes `./enum-a-sizes.ts`.

```ts
export { ClassA } from './class-a.ts';
export { ClassB } from './class-b.ts';

export { functionA, functionB } from './functions-a.ts';

export { EnumA } from './enum-a.ts';

export type { InterfaceA } from './types.ts';
```

The `index.ts` of the library has one re-export for each module. The modules appear in the order of the module table of the [architecture](architecture.md#modules-and-layers). One blank line separates each re-export from the next. The names used as values precede the names that carry the `type` modifier.

## Module scope

A module-level variable takes one of the following forms:

- a constant, that is, a deeply immutable value, primitive or frozen, named in CONSTANT_CASE ([Naming](#naming));
- an enum object ([Enum objects](#enum-objects));
- a lookup table or a side table ([Lookup tables and side tables](#lookup-tables-and-side-tables));
- a scratch variable.

Any other module-level state, such as a cache, a counter, or a registry, is forbidden ([0030](decisions/0030-code-style-reasons.md)). State that belongs to an instance of a system is a field of that instance.

Scripts and examples are exempt from this section, its subsections included.

A scratch variable is a module-level object that a hot path reuses in place of a temporary allocation. It follows these rules:

- Its name consists of an underscore, the name of its type in camelCase, and an uppercase letter that counts from `A`: `_point2A`, `_point2B`. The name of the type keeps its digits.
- A scratch variable is never returned or stored.
- The value of a scratch variable is never relied upon across a call to another function.

### Enum objects

An enum object is a frozen object that lists the values of one enumeration. It follows these rules:

- An enum object lives in a file of its own, which exports only that object.
- The object and its type share one name. The type alias follows the object.
- The object is frozen with `Object.freeze` and takes no `as const` ([0025](decisions/0025-frozen-enum-objects.md)).
- The values of one enum object are either all strings or all numbers.
- A string value equals its key, except in an enum object that mirrors an enumeration of an external API. In such an enum object, a string value is the string that the API expects.
- The values are numbers when an external API expects a number, such as an index or a bit flag.

```ts
const EnumA = Object.freeze({
    KEY_A: 'KEY_A',
    KEY_B: 'KEY_B',
});

type EnumA = (typeof EnumA)[keyof typeof EnumA];

export { EnumA };
```

### Lookup tables and side tables

A lookup table is a frozen object that holds one entry for each value of an enum object. A side table is a `WeakMap` or `WeakSet` that is keyed by objects and holds private state shared by several classes of one module. Both kinds of tables follow these rules:

- A table is named after the relation that it records.
- A table is never exported ([0030](decisions/0030-code-style-reasons.md)).
- A function of a table is re-exported from `index.ts` only when another module requires it. The re-export is marked `@internal`.

A lookup table also follows these rules:

- A table records one property. Several properties of one enum form several tables.
- The name of the table is in the plural and has no suffix that names the container, such as `_MAP` or `_TABLE`.
- The table lives in a file of its own that is named after it. For example, `ENUM_A_SIZES` lives in `enum-a-sizes.ts`. When the function of the table creates instances, the name of the file consists of the type that the constructors share and `factory`. The table of `createTypeA` lives in `type-a-factory.ts`.
- The file of the table exports one function, whose parameter has the type of the enum. The name of the function consists of `get` and one entry of the table, with one exception. When the table holds constructors and the code outside its file only creates instances from them, the function returns a new instance. The name of that function consists of `create` and the name of the type that the constructors share.

```ts
import { EnumA } from './enum-a.ts';

const ENUM_A_SIZES = Object.freeze({
    [EnumA.KEY_A]: 1,
    [EnumA.KEY_B]: 2,
});

function getEnumASize(value: EnumA) {
    return ENUM_A_SIZES[value];
}

export { getEnumASize };
```

A side table also follows these rules:

- The table lives in a file of its own when several files use it.
- The file of the table exports one function for each operation that the module requires.
- Each function is named after its operation and one entry of the table. The functions that read the table precede those that change it.

```ts
import type { ClassA } from './class-a.ts';
import type { ClassB } from './class-b.ts';

const instanceOwners = new WeakMap<ClassA, ClassB>();

function getInstanceOwner(instance: ClassA) {
    return instanceOwners.get(instance) ?? null;
}

function setInstanceOwner(instance: ClassA, owner: ClassB) {
    instanceOwners.set(instance, owner);
}

export { getInstanceOwner, setInstanceOwner };
```

## Types

Types and type assertions follow these rules:

- An `interface` describes object shapes and class contracts. A `type` alias is used only for what an interface cannot express, such as unions, tuples, function types, mapped types, and conditional types.
- A value of unknown type is typed as `unknown` and narrowed before use.
- `any` is permitted only where it cannot be avoided. A comment states the reason ([Comments](#comments)).
- Non-null assertions (`value!`) and definite assignment assertions (`field!: T`) are forbidden.
- A type assertion (`value as T`) is permitted only where the compiler cannot know the type, as in `querySelector('canvas') as HTMLCanvasElement`, and never to silence a type error. `as const` does not count as a type assertion.

Return types are inferred. A return type is annotated in four cases only:

- where the member is abstract;
- where the compiler requires an annotation because of recursion;
- where the annotation narrows a frozen or newly created value to a read-only type such as `Readonly<T>`, `ReadonlyMap<K, V>`, `ReadonlySet<T>`, or `readonly T[]`;
- where a returned object literal needs the annotation to give contextual types to the parameters of its functions.

An internal collection is never returned, with or without a read-only annotation ([0033](decisions/0033-scene-component-lifecycle.md)). An object that holds only the result of a method on a hot path is not an internal collection. The instance retains the object, updates it in place, and returns it by reference ([0029](decisions/0029-render-world-and-gpu-resources.md)). The code that receives the object only reads it and does not keep it beyond the next call of the method.

The absence of a value is expressed under these rules:

- `null` means that a value is absent. This holds for fields, properties, return values of the form "an entity or nothing", and parameters that accept "none".
- A parameter that accepts "none" is typed `T | null` and is required.
- `?` appears only on the properties of options objects.
- Absence is tested with `=== null`. A value is never compared with `undefined`.
- The optional chaining operator `?.` is forbidden in all of its forms: `objectA?.propertyA`, `objectA?.[keyA]`, and `functionA?.()`.
- An omitted option is converted with `??` to its default value or to `null` before it is tested: `const valueA = options.optionA ?? null;`.
- When a built-in API returns `undefined`, the value is converted before it is returned: `return this.#entries.get(key) ?? null;`.
- A function that returns nothing exits early with a bare `return;`.

The place of a declaration depends on the use of the type:

- A type used only within its own file is local. It is declared after the module constants and is not exported.
- A type shared by several files of one module is declared in the `types.ts` file of that module. Those files import the type directly. The type is not re-exported from `index.ts`.
- A type is declared in `types.ts` and re-exported from `index.ts` when another module uses it or when it appears in a public signature. It appears in such a signature as a parameter, an option, or a return value. [Exports](#exports) states when the re-export is marked `@internal`.

There is no global directory of types.

The declarations of a `types.ts` file are grouped by the prefixes of their names, as variables are ([Formatting](#formatting)):

- Types whose names share a prefix form a group.
- Within a group, a type whose name is the beginning of another name of the group precedes the type of that name. For example, `TypeA` precedes `TypeAPart`.
- The groups are ordered by stage ([Files](#files)) and then alphabetically by the name of their first type.
- In a module that has stages, the groups of each stage open with a divider. The divider names the stage in the plural, with its first letter in uppercase. It is padded with hyphens as the dividers of methods are ([Classes and functions](#classes-and-functions)). A stage that holds no type has no divider.

```ts
// Action states --------------------------------------------------------------
```

A type map is an interface that holds one member for each value of an enum object, keyed by that value. It follows these rules:

- The map is named after its members, followed by `Map`.
- The map is declared in `types.ts` and is never exported.
- The map is indexed only in the declaration of a type alias of the same file. Every other file uses that alias.
- The alias has one type parameter, `T`, which is constrained to the type of the enum and defaults to it.
- Within its group, the map follows the alias that indexes it.
- An interface that is declared only as a member of a type map follows that map. Such interfaces appear in the order of the members of the map.

```ts
import type { ClassA } from './class-a.ts';
import type { ClassB } from './class-b.ts';
import type { EnumA } from './enum-a.ts';

type EntryA<T extends EnumA = EnumA> = EntryAMap[T];

interface EntryAMap {
    [EnumA.KEY_A]: ClassA;
    [EnumA.KEY_B]: ClassB;
}

export type { EntryA };
```

## Classes and functions

The members of a class appear in the following order:

1. Static fields.
2. The static initialization block.
3. Static accessors.
4. Static methods.
5. `#private` fields.
6. Public fields, which only value types have.
7. The constructor.
8. Public accessors.
9. `#private` accessors.
10. Public methods.
11. `#private` methods.

The fields of a class and their initialization follow these rules:

- In a class that is not a value type, every field is `#private` and is exposed through getters ([0033](decisions/0033-scene-component-lifecycle.md)).
- A value type that stores its components in an array keeps the array in a `#private` field behind a getter ([0030](decisions/0030-code-style-reasons.md)).
- Fields are declared without initializers. Instance fields are assigned in the constructor. Static fields are assigned in the static initialization block (`static {}`).
- A constructor never calls a public or `protected` method of `this` ([0030](decisions/0030-code-style-reasons.md)).
- A static constant is deeply immutable. It is held in a `static #` field that contains an `Object.freeze`d instance, is assigned in `static {}`, and is exposed through a getter named in CONSTANT_CASE.
- A type whose storage cannot be frozen, such as a typed array, has no static constants.
- A member is `protected` only by exception. The TSDoc of such a member states the reason in a `@remarks` tag ([0033](decisions/0033-scene-component-lifecycle.md)).

```ts
class Point2 {
    static #origin: Point2;

    static {
        Point2.#origin = Object.freeze(new Point2(0, 0));
    }

    static get ORIGIN(): Readonly<Point2> {
        return Point2.#origin;
    }

    x: number;
    y: number;

    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }
}
```

Accessors and methods are chosen under these rules:

- A getter is used when the value is computed in constant time, has no side effects, allocates nothing, and requires no arguments. A computation over a fixed number of components counts as constant time. In every other case a method is used. For example, `fraction.value` is a getter, whereas `fraction.reduce()` is a method.
- A class has no setters ([0030](decisions/0030-code-style-reasons.md)). A property is assigned through a method whose name consists of `set` and the name of the property. The method returns the instance: `instanceA.setPropertyA(value)`.
- The public component fields of a value type are assigned directly. A derived value of a value type is assigned through a `set` method.

The methods of a class are ordered under these rules:

- Public methods are grouped by responsibility. Both the groups and the methods within each group progress from fundamental to derived. The groups of a value type appear in this order: assignment, arithmetic, geometry, transformation, interpolation, comparison, and conversion.
- Private methods are grouped by responsibility. The groups follow the order of the operations of the class. Each method is followed by the methods that it calls. A method that several groups call follows all of them.
- When the public methods of a class form more than one group, each group opens with a divider. The divider is padded with hyphens to a width of 79 characters, indentation included. The private methods of such a class open with a `Private` divider.

```ts
    // Arithmetic -------------------------------------------------------------
```

```ts
    // Private ----------------------------------------------------------------
```

A pair of methods that attach and detach an object, or that add and remove it, follows these rules:

- Each method validates its arguments before it changes any state.
- The detaching method reverts the changes of the attaching method in the reverse order.
- A call that notifies the object follows every change of the attaching method and precedes every change of the detaching method ([0033](decisions/0033-scene-component-lifecycle.md)).

```ts
addEntryA(entryA: ClassA) {
    // ...

    setEntryAOwner(entryA, this);
    this.#entries.add(entryA);

    entryA.methodA(this);

    return this;
}

removeEntryA(entryA: ClassA) {
    // ...

    entryA.methodB(this);

    this.#entries.delete(entryA);
    deleteEntryAOwner(entryA);

    return this;
}
```

The parameters of all functions, methods and constructors included, follow these rules:

- Boolean parameters are not used. Separate methods or an options property express the choice.
- Value types take positional parameters, with default values for the optional ones.
- A `#private` method on a hot path takes positional parameters, whatever their number. The same rule applies to a function on a hot path that the `index.ts` of its module does not re-export.
- The constructor of a class that `index.ts` does not re-export takes positional parameters when each parameter is an instance of a different class.
- A method with four parameters takes positional parameters when the other methods of its class that create the same kind of object have fewer.
- Any other function takes an options object when it has more than three parameters or more than one optional parameter: `new ClassA({ optionA, optionB })`.
- A single optional parameter is positional, stands last, and has a default value: `methodA(array, arrayOffset = 0)`.
- A method has exactly one signature. A parameter never selects the behavior of a method by its type. Each accepted type takes a separate method.
- A parameter that a contract requires and an implementation does not use takes the prefix `_` before its name: `(_control, vector) => vector`.
- An output parameter is documented and is named after the kind of object that it is, as an input parameter is. The name of the method states that the parameter receives a result. The name of the parameter does not state it. When two parameters of one method are of the same kind, each is named after its role.

## Errors

The response depends on the situation:

| Situation                                  | Response            |
| ------------------------------------------ | ------------------- |
| The expected absence of a value            | Returns `null`      |
| An argument of the wrong type              | Throws `TypeError`  |
| An argument out of range                   | Throws `RangeError` |
| An invalid state or an environment failure | Throws `Error`      |

Errors are thrown and caught under these rules:

- Only built-in error classes are used. Only `Error` instances are thrown.
- When an error is wrapped, the original is preserved as the `cause` of the new error: `new Error(message, { cause: error })`.
- An `async` function reports failure by throwing and never by constructing a rejected promise.
- An empty `catch` is forbidden. A `catch` block either adds context and rethrows, or recovers deliberately.

Arguments are validated under these rules:

- Outside hot paths, constructors, methods that assign a property, and functions that create resources validate their arguments.
- Hot paths never validate.
- An argument that the underlying platform API validates is not validated again.
- There is no separate validation mode for development builds.
- A validation that several members of a class repeat is extracted into a function of the same file. A validation that occurs once remains in its member. The name of the function begins with `assert` and states what is checked. The function takes the value to check, followed by the name of the calling member for the error message. It returns nothing.

An error message follows the format `<source>: expected <expectation>, received <actual>.` The source is `<Class>.<member>` for a member, `<Class>.constructor` for a constructor, and the function name for a free function. The source names the class or the function that throws, also when it is absent from the public API. It never names a class or a function through which the call arrives. An error that a `#private` method throws names the public member of the same class through which the call arrives.

```ts
throw new RangeError(`ClassA.propertyA: expected a value in (0, 1), received ${value}.`);
```

## Tests

Tests run on `node:test` and assert with `node:assert/strict`, supplemented by the assertion helpers of the shared test module.

The imports form four groups. One blank line separates one group from the next. The groups are arranged in this order. Within each group, the imports follow [Imports](#imports).

1. The `node:` modules.
2. The other modules of the library that the test uses.
3. The subject under test, together with any other files of its module.
4. The shared test helpers.

The structure follows these rules:

- A test file is structured as `describe('<Class>')`, a nested `describe('<member>')`, and a nested `it('<behavior>')`.
- Method names carry parentheses (`'methodA()'`). Accessor names carry none (`'propertyA'`).
- A file of functions has one top-level `describe('<function>()')` for each function.
- The name of an `it` block describes the behavior in the present tense and without "should": `'leaves a zero fraction unchanged'`.
- Each `it` block covers one behavior. It may contain several assertions when all of them verify that behavior.
- Blank lines separate the arrange, act, and assert phases.

The content follows these rules:

- Expected values do not depend on the code under test. They are derived by hand or taken from a source cited in the plan or ADR concerned ([references.md](references.md)). A golden image is the only exception. It is produced by the code under test and is approved by eye before it is committed ([0037](decisions/0037-golden-image-tests.md)).
- Every degenerate case documented in TSDoc has a test.
- Every bug fix adds a regression test, which is written before the fix.
- Tests are deterministic. They use no unseeded randomness, do not depend on time, and share no mutable state.
- Results of floating-point arithmetic are compared with the tolerance-based helpers and never with the equality method of the code under test.
- Exact assertions such as `assert.equal` and `assert.deepEqual` are reserved for expected values that involve no arithmetic.
- An array of class instances other than value types is compared with the identity-based helper and never with `assert.deepEqual`.

```ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ClassA } from './class-a.ts';

import { assertArrayClose } from '../testing/index.ts';

describe('ClassA', () => {
    describe('methodA()', () => {
        it('scales the components to unit length', () => {
            const instanceA = new ClassA(3, 0, 4);

            instanceA.methodA();

            assertArrayClose(instanceA.writeToArray([]), [0.6, 0, 0.8]);
        });

        it('leaves zero components unchanged', () => {
            const instanceA = new ClassA(0, 0, 0);

            instanceA.methodA();

            assert.deepEqual(instanceA.writeToArray([]), [0, 0, 0]);
        });
    });
});
```

## Examples

The file of an example consists of the imports, followed by parts. The parts listed below appear in the order of the list. This order replaces the order of the parts of a file ([Files](#files)).

1. **Canvas**: the canvas element, its context, and its event listeners.
2. **Input**: the input devices, the actions, the mappings, and the mapping contexts.
3. **Scene**: the nodes, their components, and the data of the camera and of the drawn objects, such as geometries and matrices.
4. **Renderer**: the renderer, the view that it draws, and the observer of the canvas size.
5. **Frame**: the function that runs once per frame and the request for its first call.

The parts follow these rules:

- Each part opens with a divider that names the part. The divider is padded with hyphens as the dividers of methods are ([Classes and functions](#classes-and-functions)). The code inside a part has no other divider.
- An example omits a part for which it has no code.
- Objects are created in the order in which the part adds them to their parent or to their collection.
- The camera and its controller belong to the scene part.
- The scene part ends with the statement that adds the nodes to the root of the scene.
- An additional part contains code with a responsibility that the list does not contain, such as a render pipeline.
- A part that declares a variable precedes every other part that uses the variable.
- In an example without a renderer, the renderer part contains the depth texture, the render bundle, and the render pass.
- A function belongs to the part whose responsibility it implements. A function that implements a responsibility of several parts belongs to an additional part, which follows the part that calls the function.
- A variable that only the functions of an additional part use belongs to that part.

The input part and the scene part contain segments, which follow these rules:

- A segment is the code that creates one input mapping or one child of the root of the scene. In an example without a scene, a segment creates the camera or one drawn object.
- A segment includes the descendants of the child and the objects that the mapping or the child uses. An object that several segments use belongs to the first of these segments.

The constants follow these rules:

- A constant whose first use lies in a segment stands directly before that segment. Any other constant stands at the start of the first part that uses it.
- A value that the code repeats is a constant when a change in one place requires the same change in every other place. The components of a position, a scale, or a color are exempt. The angles of a rotation, the priorities, and the factors of unit conversions are also exempt.
- A number that the code uses once is written inline when the name of the called method states the quantity, as in `objectA.setPropertyA(20)`.

## Shaders

Shader code is WGSL that is kept in template literals. The constants and the files that contain it follow these rules:

- Shader code is a module constant and is indented by one level inside its template literal.
- A part that several shaders share is a constant whose name ends in `_SHADER_CODE`. A part that the shaders of several files share lives in a file of its own that is named after it. For example, `PART_A_SHADER_CODE` lives in `part-a-shader-code.ts`. A part that only the shaders of one file share precedes the code of the first of them.
- A complete shader is a frozen object whose name ends in `_SHADER`. It serves one class and lives in the file of that class, after the class, unless a lookup table selects it. A shader that a lookup table selects by the value of an enum object lives in the file of that table, before the table.
- The code of a complete shader is a constant whose name is the name of the shader followed by `_CODE`. The code directly precedes the shader. A constant that only the code interpolates directly precedes the code.
- A shader includes a part through an interpolation.
- A number that TypeScript defines, such as a shader location, is interpolated and is never repeated as a literal.

The code of one template literal consists of a shared section, a vertex section, and a fragment section, in this order. A declaration or an interpolated part belongs to the section of the only shader stage that uses it, directly or through a function. It belongs to the shared section when both shader stages use it.

Each section holds its content in this order:

1. The interpolated parts, by ascending index of their bind group.
2. The constants.
3. The bind groups, by ascending index. The structures of a bind group come first, in the order of the bindings that use them. Its variables follow by ascending binding.
4. The structures of the input and the output of the shader stage.
5. The entry point.
6. The functions.

These rules complete the order:

- The order is judged in the source as it is written, before any interpolation.
- Code without an entry point forms a single section.
- `VertexStageOutput` belongs to the vertex section, although the fragment stage reads it.
- A function precedes the functions that it calls. Functions with the same caller follow the order of their first calls. A function that several functions call follows all of its callers.
- In the structure of an input or an output, the built-in values come first. The locations follow in ascending order.

Only an entry point accesses the variables of a bind group. Any other function receives the values that it requires as parameters. A function that requires a whole array of a storage buffer is an exception. It directly accesses the array and the other variables of the same bind group.

The names in shader code follow these rules:

- Identifiers follow [Naming](#naming) and are written in full words. A structure is named in PascalCase. A value declared with `const` is named in CONSTANT_CASE. Every other identifier is named in camelCase. The notation of a formula is an exception to these rules and keeps its own case: `L`, `Fd`.
- The names that WGSL predeclares remain as they are. A predeclared alias is used in place of its generic form. For example, `vec3f` stands for `vec3<f32>`.
- The entry points are named `vertexStage` and `fragmentStage`.
- The structures of the inputs and outputs of an entry point are named after the shader stage: `VertexStageInput`, `VertexStageOutput`.
- The parameter of an entry point is named `input`. The variable that it returns is named `output`.
- A position or a direction is named after its coordinate space: `worldNormal`, `viewPosition`. A position or a direction in the local space of the geometry carries no prefix. The built-in position also carries no prefix ([0030](decisions/0030-code-style-reasons.md)). A function that transforms a position or a direction from the local space into another space names its parameter with the prefix `local`: `localNormal`.

The formatting of shader code follows these rules:

- A colon that precedes a type is surrounded by spaces: `memberA : f32`.
- Consecutive lines of one kind that no blank line separates are aligned in columns. Among the members of a structure, the attributes, the names, and the colons each begin in one column. Among declarations and among assignments, the names, the colons, and the equals signs do.
- The alignment is judged in the source as it is written, before any interpolation.
- Inside a function, a value that is never reassigned is declared with `let`, whereas a value that is reassigned is declared with `var`.
- Blank lines follow the rules for blank lines in [Formatting](#formatting).

```wgsl
struct VertexStageOutput {
    @builtin(position) position    : vec4f,
    @location(0)       worldNormal : vec3f,
}

@vertex
fn vertexStage(input : VertexStageInput) -> VertexStageOutput {
    var output : VertexStageOutput;

    let itemA            = itemsA[input.instanceIndex];
    let itemAWorldMatrix = itemA.worldMatrix;

    output.position    = matrixA * itemAWorldMatrix * vec4f(input.position, 1.0);
    output.worldNormal = (itemAWorldMatrix * vec4f(input.normal, 0.0)).xyz;

    return output;
}
```
