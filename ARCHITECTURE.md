# Architecture

## System Overview

Computed Variables is a Figma plugin for managing design tokens via JSON with expression support. It allows defining relationships between tokens (aliases, math expressions, color functions), then syncing them to Figma Variables.

The plugin operates in two isolated runtime environments that communicate exclusively via message passing.



## Runtime Environments

### Plugin Sandbox
- **Entry:** `src/plugin/plugin.ts`
- **Build:** `dist/plugin.js`
- **Access:** Full Figma Plugin API
- **Restrictions:** No DOM, no UI rendering

### UI Iframe
- **Entry:** `src/ui/app.tsx`
- **Build:** `dist/index.html`
- **Framework:** Preact
- **Restrictions:** No Figma API access

## Module Structure

```
src/
├── plugin/                 # Plugin sandbox code
│   ├── plugin.ts          # Main entry, message routing
│   ├── renameVariable.ts # Renames a token's variable in place
│   ├── variableReader.ts  # Import Figma → TokenJSON
│   ├── variableWriter.ts  # Apply TokenJSON → Figma (second pass: values)
│   ├── prepareVariables.ts # Apply, first pass: collections, modes, variables
│   ├── variableIndex.ts   # One lookup of every variable per Apply
│   ├── composeColor.ts    # Read/write Figma composed colours (reference + opacity)
│   ├── composedRoot.ts    # Import: the variable a chain of composed colours paints
│   ├── importPaths.ts     # Import: how a {reference} names a variable
│   ├── storage.ts         # Persistent storage (clientStorage)
│   ├── storageKeys.ts     # Which clientStorage entry belongs to the current file
│   └── plugin.network.ts  # Networker configuration
│
├── ui/                    # UI iframe code
│   ├── app.tsx           # Main Preact component
│   ├── index.html        # UI entry point
│   ├── app.network.tsx   # Networker configuration
│   ├── ui.ts             # UI initialization
│   ├── autosave.ts       # When the editor text is saved (delay, retry after a failure)
│   ├── useExampleModal.tsx # Settings of the starter example, kept across the first screen and the editor
│   ├── useTokenStats.ts  # Token and collection counts for the footer
│   ├── useAutosave.ts    # Connects autosave.ts to the editor text and window focus
│   ├── editor/           # CodeMirror extensions and helpers
│   │   ├── editorTheme.ts    # Editor colours, dark in both Figma themes
│   │   ├── indentGuides.ts   # Vertical lines that show the nesting
│   │   ├── jsonHighlight.ts  # Colours for token names, service keys, references
│   │   ├── searchPanel.tsx   # Mounts SearchPanel.tsx in the editor
│   │   ├── searchMatches.ts  # Match count next to the search field
│   │   ├── tokenPositions.ts # Where an error's token is written in the text
│   │   ├── showRange.ts      # Selects or replaces a place and scrolls to it
│   │   ├── tokenRename.ts    # Renames a token and its references; undo renames the variable back
│   │   ├── problemMarks.ts   # Underlines errors and offers "Change to …"
│   │   ├── tokenModel.ts     # Tokens in the text and their computed values
│   │   ├── stableWidth.ts    # Keeps the horizontal scrollbar the same size while scrolling
│   │   ├── valueGutter.ts    # Column on the right with computed values
│   │   ├── valueLabel.ts     # Text and colour square of one computed value
│   │   ├── referenceCompletion.ts # Token suggestions after "{"
│   │   ├── redoKeys.ts       # Ctrl+Y and Ctrl+Shift+Z on every system
│   │   └── cursorVisibility.ts # Keeps the typed line in view when the editor shrinks
│   ├── validateText.ts   # Editor text → tokens or errors
│   └── components/       # Preact components
│       ├── EmptyState.tsx   # First screen of a file without saved JSON
│       ├── ExampleConfigModal.tsx # Settings of the starter example
│       ├── StarterHint.tsx  # What to try in the starter example
│       ├── JsonEditor.tsx
│       ├── SearchPanel.tsx
│       ├── RenameModal.tsx  # New name of a token; Figma first, then the JSON
│       ├── Header.tsx       # Row above the editor: Toolbar and help
│       ├── Toolbar.tsx      # Import, example, find and replace
│       ├── Footer.tsx       # Row below the editor: counts, saved state, Apply
│       ├── ImportConfirmModal.tsx
│       ├── ErrorDisplay.tsx
│       └── StorageErrorBanner.tsx
│
├── core/                 # Shared logic (used by both)
│   ├── types.ts         # Zod schemas, TypeScript types
│   ├── messages.ts      # Message type definitions
│   ├── validator.ts     # Schema + circular dependency validation
│   ├── valueChecks.ts   # Colours, numbers and math syntax that Apply could never write
│   ├── nestedTokens.ts  # Tokens written inside another token, which the schema would drop
│   ├── parser.ts        # Token value → expression AST
│   ├── resolver.ts      # Resolves an expression to a value in a mode
│   ├── arithmetic.ts    # Safe evaluator for math and amount expressions (no eval)
│   ├── arithmeticTokens.ts # Its tokenizer: numbers, {references}, Math.*, operators, units
│   ├── amountProblem.ts # What is wrong with a colour function amount, and its repair
│   ├── references.ts    # References that can be written, closest one to a misspelling
│   ├── computedValues.ts # Computed value of every token, for the editor
│   ├── amountExpression.ts # Colour function amounts written as arithmetic
│   ├── alphaIntent.ts   # What an alpha() token asks Figma for (target, opacity)
│   ├── tokenUtils.ts    # Token map, counting utilities
│   ├── orderedJson.ts   # JSON parse/stringify that keeps key order (Maps)
│   ├── orderedTokenTree.ts # Import: token tree in Figma's order, and its JSON text
│   ├── writtenOrder.ts  # Apply: order of collections, tokens, modes in the editor text
│   ├── starterExample.ts # The small example of the first screen
│   └── constants.ts     # Type mappings, defaults
│
└── common/              # Networker configuration
    └── networkSides.ts  # PLUGIN and UI side definitions
```

## Communication Pattern

All plugin ↔ UI communication uses **monorepo-networker** with typed messages.

### Message Flow

```
UI                          Plugin
│                           │
├─ IMPORT_VARIABLES ───────>│
│<─────────── IMPORT_SUCCESS┤ (with TokenJSON and its text)
│                           │
├─ APPLY_TO_VARIABLES ─────>│
│<──────────── APPLY_SUCCESS┤ (or APPLY_ERROR)
│                           │
├─ SAVE_JSON ──────────────>│ (autosave; answered by SAVE_SUCCESS or SAVE_ERROR)
│                           │
├─ RENAME_VARIABLE ────────>│
│<─────────── RENAME_SUCCESS┤ (or RENAME_ERROR; the JSON changes only after this)
│                           │
│<────────────── LOAD_JSON ──┤ (on plugin startup)
│<─────────── STARTUP_INFO ──┤ (whether to show the start screen)
```

### Message Types

**UI → Plugin:**
- `IMPORT_VARIABLES` — read all Figma variables
- `APPLY_TO_VARIABLES` — write the editor text to Figma
- `SAVE_JSON` — persist the editor text to clientStorage, as written, valid or not
- `RENAME_VARIABLE` — rename a token's variable in place, so that layers stay linked; also sent when undo or redo brings back the other name. Runs one after another with Apply

**Plugin → UI:**
- `IMPORT_SUCCESS` — imported TokenJSON, and its text in Figma's order
- `IMPORT_ERROR` — import failed
- `APPLY_SUCCESS` — variables updated
- `APPLY_ERROR` — validation errors
- `SAVE_SUCCESS` — the text is stored; the footer shows "Saved" once the newest text is
- `SAVE_ERROR` — storage failed
- `RENAME_SUCCESS` — the variable has the new name, or the token was never applied. Both answers repeat the rename, so that an answer to undo is not taken for one to the rename window
- `RENAME_ERROR` — Figma has another variable with that name, or refused
- `LOAD_JSON` — restored from storage: the saved text and its TokenJSON (`null` if the text is not valid token JSON)
- `LOAD_ERROR` — the stored entry could not be read
- `STARTUP_INFO` — whether to show the start screen (nothing is saved), and how many variables the file has

## Data Model

### TokenJSON Structure

```typescript
{
  "collection-name": {
    "token-path": {
      "$type": "color" | "number" | "string",
      "$value": {
        "mode-name": <expression>
      },
      "$description": "optional"
    }
  }
}
```

### Expression Types

1. **Literal:** `"#ff0000"`, `16`, `"sans-serif"`
2. **Alias:** `"{red.100}"` → native Figma alias
3. **Alpha modification:** `"alpha({red.100}, 50%)"` → native Figma composed colour (a reference plus an opacity) when `red.100` is opaque or leads to an opaque colour through `alpha()` tokens, otherwise computed RGBA — see [Composed colours](#composed-colours-alpha-as-a-live-reference)
4. **Math expression:** `"{spacing.base} * 2"` → computed number. Operators `+ - * / % **`, parentheses, unary signs, and `Math` constants and functions (`Math.round({spacing.base} * 1.5)`), with the precedence and results of JavaScript. Anything else — other names, property access, calls — is an error
5. **Amount expression:** the second argument of any colour function can be arithmetic: `"alpha({color.primary}, {opacity.hover} * 2)"`. Each reference is first read on the function's scale, by the same rules as a single reference (`8%`, `0.08` and a `COLOR_OPACITY` `8` all give 8 %), then the expression is computed and clamped like a literal. Numbers may carry the function's unit (`50% / 2`, `10deg * 3`); `%` is never remainder here. A single number keeps its strict form, so `alpha({x}, 50)` is still an error. For `alpha()` the base stays linked in Figma, but the opacity is written as a number, since Figma cannot multiply
6. **String concatenation:** `"Value: {token.value}px"` → computed string

## Core Workflows

### 1. Import Flow

```
User clicks Import (and confirms, if the editor is not empty)
    ↓
UI sends IMPORT_VARIABLES
    ↓
Plugin reads figma.variables.getLocalVariableCollectionsAsync()
    ↓
variableReader.ts builds an ordered token tree (orderedTokenTree.ts)
    ↓
Plugin sends IMPORT_SUCCESS: TokenJSON, and the tree serialized as text
    ↓
UI shows the text in JsonEditor; stats come from TokenJSON
```

A reference is written without its collection, `{color.primary}`, unless that would lead Apply to
another variable: when several collections have the path, or when it starts with a collection's name,
Import writes the full path (`importPaths.ts`). Boolean, easing and timing variables have no token
type, so they are skipped, counted in a notice, and left untouched by Apply.
An alias to a deleted variable is written as `{unresolved-variable:<id>}`, which validation reports.

### 2. Apply Flow

```
User clicks Apply
    ↓
UI sends APPLY_TO_VARIABLES with the editor text
    ↓
Plugin parses it in written order (orderedJson.ts), validates via validator.ts
    ├─ Schema validation (Zod)
    ├─ Reference validation
    └─ Circular dependency detection
    ↓
variableWriter.ts creates/updates Figma variables, in two passes
    ├─ Pass 1 (prepareVariables.ts): find or create collections, merge modes,
    │   find or create variables, set descriptions and scopes — in written order
    └─ Pass 2: resolve expressions via resolver.ts and set values
        (native alias, composed colour, or computed value)
    ↓
Plugin sends APPLY_SUCCESS or APPLY_ERROR
```

A short reference links to the collection that defines the token in the JSON, never to a variable of the
same name in a collection that exists only in the Figma file.

### 3. Validation Flow

```
User edits JSON
    ↓
UI parses and validates on every change
    ↓
validator.ts runs:
    ├─ validateSchema() — Zod type checking
    ├─ validateReferences() — all {refs} exist
    └─ detectCircularDependencies() — no cycles
    ↓
ErrorDisplay shows issues or clears
```

### 4. Expression Resolution

```
Token value: "alpha({foundation.color.red}, 50%)"
    ↓
parser.parseExpression()
    ├─ Detects alpha modifier
    └─ Returns AST: { type: 'alpha', tokenPath: '...', alpha: 0.5 }
    ↓
alphaIntent.resolveAlphaIntent()
    └─ Walks the base through alpha() tokens to an opaque root: target, multiplied
       percentage, opacity token, and whether it got there
    ↓
opaque root → composeColor.writeComposedColor()
    └─ Sets { color: alias, opacity: alias | percentage } in Figma
    ↓
otherwise, or if that write fails → resolver.resolveToken()
    ├─ Recursively resolves dependencies
    ├─ Applies alpha to RGBA
    └─ variableWriter.setVariableValue() sets the computed value
```

## Validation Strategy

### Validation Layers

1. **Schema Validation** (Zod)
   - Type correctness: `$type`, `$value` structure
   - Required fields present
   - Value types match token types

2. **Reference Validation**
   - All `{collection.token}` references exist
   - No dangling references

3. **Circular Dependency Detection**
   - Recursive graph traversal per mode
   - Tracks visited paths
   - Throws CircularDependencyError on cycle

4. **Values** (`valueChecks.ts`, `nestedTokens.ts`)
   - Colours that do not parse, numbers that are not numbers, math syntax errors
   - Tokens nested inside a token, which the schema would drop silently
   - Excluded (`_`) tokens are not checked: Apply does not write them

5. **Ambiguous References**
   - A path without a collection, `{color.primary}`, that several collections have must be written in full

### When Validation Runs

- **UI:** On every JSON edit (real-time feedback)
- **Plugin:** Before APPLY (safety gate). Saving is not validated.

## Key Design Decisions

### 1. Pure Aliases vs Computed Values

- Simple `{ref}` → **native Figma alias** (maintains reactivity)
- `alpha({ref}, X%)` over an opaque colour, or over `alpha()` tokens leading to one → **native composed colour** (maintains reactivity)
- Other expressions — math, concat, other colour functions → **computed value** (static)

**Rationale:** Preserve Figma's alias system for simple references while enabling advanced computed use cases.

### 2. Mode-Level Resolution

- Each mode resolves independently
- Same token can be alias in one mode, computed in another

**Rationale:** Maximum flexibility for mode-specific design tokens.

### 3. Strict Validation Before Apply

- Block invalid JSON from reaching Figma API
- Prevent partial/corrupted variable state

**Rationale:** Protect user's Figma document integrity.

### 4. Storage Strategy

- Auto-save to `figma.clientStorage`: `ui/autosave.ts` sends the text once it has not changed for 500 ms, or at once when the plugin window loses focus. This covers edits, Import and the example JSON.
- Text with errors and empty text are saved too, so unfinished work survives closing the plugin. Only Apply requires valid JSON.
- After a failed save the UI shows a warning; the next edit or loss of focus sends the text again.
- Auto-load on plugin startup
- The editor text is stored as written, as `{ jsonText }`. Older entries, a compact JSON string, still load, formatted the way the editor used to show them.

- Each entry is keyed by a file id, the file name and that name's position in the file's history of names (`storageKeys.ts`). The id lives in the file, so duplicating a file copies it; the name tells the two apart. The history also lives in the file, so the text is found after a rename. A text found under an earlier key is copied, not moved: that entry may belong to the original of a duplicated file. A duplicate that keeps the same name still shares its entry with the original.

**Rationale:** Preserve work between sessions without cluttering Figma document.

### 6. Key Order Lives in the Text

A JavaScript object always lists integer-like keys (`"50"`, `"100"`) first, in ascending order, whatever order they were added in. `JSON.parse`, `JSON.stringify` and `postMessage` keep that rule, so a scale like `gray/base, gray/800, gray/100` would come back as `100, 800, base`.

- Import builds the tree as `Map`s (`orderedTokenTree.ts`) and sends it as text, formatted like `JSON.stringify(value, null, 2)`. Mode values inside `$value` follow the collection's mode order.
- Save and load pass the editor text through untouched; TokenJSON travels next to it for validation and stats.
- Apply sends the text. The plugin parses it with `parseOrderedJson()`, which puts a marker in front of every key before `JSON.parse` (so no key is integer-like) and builds `Map`s without it. `readWrittenOrder()` (`writtenOrder.ts`) lists the collections, token paths and mode names as written. The content still comes from the validated TokenJSON; `prepareVariables()` only re-ranks it with `sortByWrittenOrder()`, so new collections, variables and modes are created in that order. Without a written order (tests, direct calls) it uses TokenJSON's own order.

**Rationale:** The token order of the panel in Figma, or the order the user wrote, is part of the design system and must survive Import, Save, reload and Apply.

### 5. Message-Based Architecture

- Zero shared state between plugin and UI
- All communication typed and validated

**Rationale:** Figma's security model enforces strict isolation; embrace it with explicit contracts.

## Build System

### Dual Build Configuration

**Plugin Build** (`vite.config.plugin.ts`):
- Input: `src/plugin/plugin.ts`
- Output: `dist/plugin.js`
- Format: IIFE (Figma sandbox requirement)
- No code splitting

**UI Build** (`vite.config.ui.ts`):
- Input: `src/ui/index.html`
- Output: `dist/index.html` (single file with inlined assets)
- Framework: Preact via `@vitejs/plugin-react`
- Uses `vite-plugin-singlefile` for embedding

### Type Checking

Two separate TypeScript projects:
- `tsconfig.json` — application code
- `tsconfig.node.json` — build scripts

## Dependencies

### Core Runtime
- `preact` — lightweight React alternative for UI
- `monorepo-networker` — type-safe message passing
- `zod` — runtime schema validation. Figma's plugin sandbox has no `BigInt` (despite Figma's docs), and zod >= 4.6 calls it while loading, so `vite.config.plugin.ts` substitutes a `Number` fallback for every `BigInt` reference in the plugin bundle. Any dependency that calls `BigInt` at load time is covered by the same substitution. The catch: it also rewrites `typeof BigInt`, so a library that feature-detects `BigInt` would be told it exists. `scripts/check-sandbox-load.mjs` loads the bundle with `BigInt` deleted and fails if it cannot load or if such a detection appears. It runs after `pnpm build` (`postbuild`) and in `pnpm test` (`plugin/__tests__/sandboxLoad.test.ts` builds both the production and the development bundle); `pnpm dev`'s watch mode does not run it, so run the tests after updating dependencies.
- `culori` — color manipulation (alpha blending)
- `codemirror` — JSON editor with syntax highlighting

### Development
- `vite` — build tool
- `typescript` — type system
- `@figma/plugin-typings` — Figma API types
- `pnpm` — npm package manager

## Extension Points

### Adding New Token Types

1. Add to `TokenTypeSchema` in `core/types.ts`
2. Add mapping in `TYPE_MAP` and `FIGMA_TYPE_MAP` in `core/constants.ts`
3. Update `formatValue()` in `variableReader.ts`
4. Update `convertValueForFigma()` in `variableWriter.ts`

### Adding New Expression Types

1. Add AST type to `Expression` union in `core/types.ts`
2. Implement parser in `parser.parseExpression()`
3. Implement evaluator in `resolver.resolveToken()`


## Security Considerations

1. **No External Network Calls** — plugin runs fully offline
2. **Input Sanitization** — Zod validates all JSON before processing
3. **Expression Safety** — no `eval()` or `new Function`: math and amount expressions go through a recursive-descent evaluator (`arithmetic.ts`) that accepts only numbers, `{references}`, operators, parentheses and `Math` members, so a value such as `"{x} + figma.root.remove()"` fails for that token instead of running
4. **Storage Isolation** — `clientStorage` is plugin-scoped, not file-scoped, so `storageKeys.ts` namespaces each entry with a per-file id persisted via `pluginData` on `figma.root`, and the file name
5. **Message Validation** — all cross-context messages are typed

## Limitations

1. **Computed Values Are Static** — changes to dependencies don't auto-update computed values. You must click Apply again to recalculate.
2. **Mode Consistency Not Enforced** — tokens can have different modes across collections
5. **No Type Coercion** — `{number-token}px` won't convert number to string automatically
6. **Manual Sync Required** — plugin doesn't watch for external changes to Figma Variables
7. **Apply Does Not Reorder Existing Variables** — written order only decides where new collections, variables and modes are created; ones that already exist in Figma keep their place

## Composed colours: alpha() as a live reference

A Figma **composed colour** is a colour variable value made of a colour and a separate
opacity, at least one of them a reference to another variable. The plugin uses it to write
`alpha({token}, X%)` as a live reference: changing `token` in Figma updates every derived
colour, as it does for a plain `{token}` alias.

**History.** Figma's UI could make these before plugins could: until 2026-09-17
`setValueForMode` rejected them outright ("Composed color variable values are not
supported"), and the plugin could only avoid destroying them. Plugin API
[update 139](https://developers.figma.com/docs/plugins/updates/2026/09/17/version-1-update-139/)
opened the write and added the `COLOR_OPACITY` variable scope. `@figma/plugin-typings`
(`1.138.0` on 2026-09-21) did not describe it yet, so the plugin declares the type itself
in `plugin/composeColor.ts`.

### The value

```ts
{ color: VariableAlias | RGB, opacity: VariableAlias | number }
```

Figma reads back the same shape it accepts, including for values set by hand in its UI.
Opacity is a percentage on a 0-100 scale: `opacity: 50` paints alpha 0.5. A fractional
percentage and a colour that is itself an alias are accepted. All of this was measured in
real Figma on 2026-09-21.

### Writing — `alpha()` in Apply

For each mode of an `alpha()` token, `resolveAlphaIntent()` in `core/alphaIntent.ts` reports
the target, the percentage, whether the amount token can be referenced, and whether the
token is **eligible**. `composeColor.writeComposedColor()` then writes the composed colour;
anything else falls back to the computed colour, exactly as before update 139.

- **Eligible means the base leads to an opaque colour in that mode.** Figma *replaces* the
  base's alpha, while `alpha()` *multiplies* it (a 50 % transparent base at 50 % paints 0.5
  in Figma, 0.25 in `alpha()`), so a composed colour can only reference an opaque colour.
  A base that is itself an `alpha()` token — directly or through `{alias}` tokens — is
  walked down to its opaque root and the percentages multiplied: `alpha(alpha(X, p1), p2)`
  equals `alpha(X, p1·p2)`, written as a reference to `X`. With `glass = alpha({brand}, 50%)`,
  `alpha({glass}, 50%)` becomes `brand` at 25 %. The walk stops at the first token that
  resolves opaque, applying the steps from the root outward with the same clamping as the
  computed path. It fails — and the token stays computed — at a translucent literal
  (`#0066FF80`), at another colour function over a translucent colour, or on a cycle.
  Each check resolves as a computed value, so an `alpha` token counts with its real,
  reduced alpha.
- **Opacity is a reference only when that paints the same colour**: the amount token's own
  number must equal the percentage. A `COLOR_OPACITY` token `60`, or `"60%"`, is referenced;
  a decimal token `0.12` means 12 % to `alpha()` but 0.12 % to Figma, so `12` is written as a
  number instead. The referenced variable must be a number variable. Once a chain has
  multiplied percentages the opacity is always a number.
- The percentage is clamped to 0-100 when written; `alpha()` clamps the same way.
- **Fallback to the computed colour** when the base variable does not exist (e.g. the user
  excluded it with `_`, so a fixed colour is intended and nothing is reported) or Figma
  rejects the value. A rejection is counted, `ApplyResult.rejectedComposedColors`, and shown
  as a warning banner that stays until dismissed or the next Apply (`ui/components/ApplyNotice.tsx`,
  text in `ui/applyNotice.ts`), because otherwise the user would believe the links exist. It
  usually means an outdated Figma app. Not a toast: it lasts two seconds and does not wrap, so a
  note this long was cut off. The console gets one warning per Apply, not one per token.

### Opacity scale

A plain number in an amount token is a fraction (`0.6` = 60 %) — except in a token scoped
`COLOR_OPACITY`, which is a percentage (`60` = 60 %), because that is how Figma stores
opacity variables and marks them. Only the token named in the expression is checked, not the
end of an alias chain behind it.

### Reading — Import

`formatComposedColor()` in `plugin/variableReader.ts`:

- colour reference + number → `alpha({token}, 50%)`. When the referenced variable is itself
  a composed colour, Figma paints the colour at the end of that chain at *this* value's
  opacity (it replaces, not multiplies), so Import names that root: `{glass, 42}` with
  `glass = {brand, 50}` imports as `alpha({brand}, 42%)`. `alpha({glass}, 42%)` would mean
  42 % of 50 % to the plugin, and the next Apply would halve it. The walk
  (`plugin/composedRoot.ts`) goes through plain aliases too, reads a variable of the same
  collection in the mode being imported, follows one from another collection only when
  all its modes lead to the same variable, and stops at a literal colour side or a library
  variable, keeping the name as before;
- colour reference + opacity variable → `alpha({token}, {opacityToken})`, keeping that link.
  The opacity variable itself imports as `"60%"` rather than `60` unless it has the
  `COLOR_OPACITY` scope: Figma does not require the scope, and without it a bare `60` would
  read as a fraction. Alias chains are followed to the variable holding the number. The
  catch: such a token can no longer be used in number maths (`{gap} * {opacityToken}`); in an
  amount expression (`alpha({token}, {opacityToken} * 2)`) it still works;
- literal colour + opacity variable → the flat colour it paints, because `alpha()` needs a
  token reference; the link to the opacity variable is lost;
- a referenced variable that cannot be resolved locally (a library, a deleted variable) →
  a deliberately invalid path, `unresolved-variable:<id>`, so validation reports it on Apply
  instead of the value silently vanishing.

### Leaving Figma-authored values alone

A composed colour authored in Figma over a *translucent literal* base (a colour with its own
transparency, not a composed colour) imports as `alpha({base}, 42%)`, which under
`alpha()`'s multiplying rule means less opacity than Figma paints. Over a composed colour
this does not arise: Import names the chain's root instead, as described above. Apply cannot rewrite it without changing its colour, so as long as the stored
value still matches the token — same target, and the same percentage or the same opacity
variable — Apply leaves it untouched (`isComposedColorUnchanged()` in
`plugin/variableWriter.ts`) and says how many it kept, in the same banner. Once the token changes, it is
rewritten as the computed colour. Eligible tokens need no such care: Apply rewrites them as
composed colours.

### Supporting changes

- **Two-pass Apply.** `prepareVariables.ts` creates every collection, mode and variable
  before any value is written, so a reference to a collection defined later in the JSON
  resolves on the first Apply, and results do not depend on collection order.
- **One lookup per Apply.** `variableIndex.ts` fetches every variable once and resolves
  token paths from memory. The earlier lookup rescanned the whole file for each alias,
  which every `alpha()` token would now have paid for.
