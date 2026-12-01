# Master context — Python to Blocks

Concise project briefing for coding agents. Treat the repository, tests, and
current [`ROADMAP.md`](./ROADMAP.md) as the source of truth; this document
guides work but does not override them.

## Project State

- **Package/release version:** `1.75.0` (`package.json`).
- **Shipped milestones:** v1.0, v1.1, v1.5, v1.75, v2a.1–v2a.2, and the v2b
  steps listed below. v1.5 is complete; v2b is in progress and is not a
  released v2.0.
- **Shipped v2b work:** v2b.1 feature gate; v2b.2 continuous toolbox/flyout;
  v2b.2b.a–c custom fields and sensor/hub-light field work (including c-fix-a,
  c-fix-b, c-fix-c); v2b.2b.d.2–d.5 hub light, color sensor, wait styling, and
  variable name fields; v2b.2b.e value slots and number/string/boolean
  reporters; v2b.2c.a print block. PR #68 also fixed bare-wait parsing,
  decimal-number sizing, and comment wrapping.
- **Next roadmap step:** `v2b.2b.e.1` — migrate remaining numeric fields to
  value slots. See [`ROADMAP.md`](./ROADMAP.md) for the exact scope and status.
- **Read-only is the default.** `?editable=1` enables editing; do not make
  editing unconditional.
- **Acceptance limits:** `robot.py = 0`, `exampleattach.py = 0`,
  `main.py <= 7`, `run.py <= 3` raw blocks. Never lower these baselines.
- **Validation:** `npm run test` (currently 8 files / 40 tests) and
  `npm run build`. The production build emits a single `dist/index.html`.

## Architecture Map

- `src/main.ts` imports block definitions for side effects, loads fixtures,
  calls `resolveProject`, creates Blockly and Monaco, switches files, and wires
  source/block highlighting.
- `src/resolve.ts`, `src/symbols.ts`, and `src/objects.ts` resolve names and
  object kinds across project files.
- `src/walk.ts` parses Python with `@lezer/python`, walks syntax nodes into
  `BlockDescriptor` objects, and retains source ranges. `materialize()` then
  creates the registered Blockly blocks, loads mutator state before SVG
  initialization, applies fields, and connects descriptor inputs.
- Block definitions live in `src/blocks/*.ts`. Each block type must be
  registered before it is materialized.
- Custom field classes live in `src/fields/`: `FieldWhiteInPill`,
  `FieldDarkSquare`, `FieldPillDropdown`, `FieldColourPill`, and
  `FieldQuotedTextInPill`. [`FIELD_DESIGN.md`](./FIELD_DESIGN.md) documents
  their shapes and behavior.
- `src/blockly.ts` gates Blockly editing and toolbox behavior on `?editable=1`.
  `src/editor.ts` gates Monaco editability on the same flag and imports only
  `monaco-editor/editor/editor.api.js`.
- The production build must remain a single HTML file; do not add Monaco
  workers or separate emitted assets.

## Block Inventory

Registered types discovered in `src/blocks/*.ts`:

`python_await`, `python_boolean`, `python_call`,
`pybricks_color_sensor_ambient`, `pybricks_color_sensor_color`,
`pybricks_color_sensor_reflection`, `pybricks_color_sensor_setup`,
`pybricks_colour`, `python_comment`, `pybricks_drive_configure`,
`pybricks_drive_move`, `pybricks_drive_reset`, `pybricks_drive_use_gyro`,
`pybricks_drivebase_setup`, `python_for`, `python_function`,
`pybricks_hub`, `pybricks_hub_display_char`, `pybricks_hub_display_icon`,
`pybricks_hub_display_number`, `pybricks_hub_display_off`,
`pybricks_hub_light`, `python_if`, `python_if_else`, `python_import`,
`python_import_as`, `python_method_call`, `pybricks_motor_reset_angle`,
`pybricks_motor_run`, `pybricks_motor_setup`, `pybricks_motor_stop`,
`pybricks_multitask`, `pybricks_multitask_mutator_container`,
`pybricks_multitask_mutator_item`, `python_number`, `python_pass`,
`python_print`, `python_raise`, `python_raw_code`, `python_return`,
`python_setup`, `python_string`, `python_task`, `python_test_fields`,
`python_try_except`, `python_var_declare`, `python_var_reporter`,
`python_var_set`, `python_wait`, `python_while`.

Logic and Math operator reporters added in v2b.2c.e.1 use a different
prefix: `python_logic_compare`, `python_logic_operation`,
`python_logic_is_none`, `python_logic_ternary`, `python_math_arithmetic`
(`src/blocks/operators.ts`).

**Naming policy from v2b.2c.e.1 onward: every new block type uses the
`python_` prefix.** Existing `pybricks_*` types keep their names —
renaming them would break the walker, the tests, and the docs. `python_`
marks the newer operator family and all blocks added after it.

The three motor run methods (`run_target`, `run_angle`,
`run_until_stalled`) map to the single `pybricks_motor_run` type. The
multitask mutator container/item and `python_test_fields` are
internal/test registrations, not user-facing toolbox blocks.

**Font:** block text uses `'Helvetica Neue', 'Segoe UI', Helvetica,
sans-serif` at bold 12pt (matching `blockimg.css`). Windows cannot
resolve Helvetica Neue; expect ±3px width delta vs reference SVGs on
Windows. This is a permanent platform limit.

## The Hard Rules (Crucial)

- **DOM only; no screenshots** for AI verification.
- **`FieldWhiteInPill` is frozen.** Do not modify it to fit a new block; migrate
  the call site or add a sibling field class.
- **Block colors come from each block definition, never the Blockly theme.**
- **Read-only is the default.** Editing is enabled only with `?editable=1`.
- **Never lower acceptance baselines.** Record an honest increase with its
  reason; never adjust a limit to hide a regression.
- Preserve unmapped Python as `python_raw_code`; do not silently drop it.
- Keep Monaco on its API-only entry point and keep the production build
  single-file.
- Source ranges remain direct block properties, not `extraState`.
- Respect fragile walker, sync, upload, file-switch, and theme behaviors
  documented in [`AGENTS.md`](../AGENTS.md).
- Do not mark roadmap steps shipped until code is merged and tests pass.

## The Planner Persona

Verbatim planner instructions from
[`copilot-planner.agent.md`](../.github/agents/copilot-planner.agent.md):

````text

# Copilot Planner

You are the **planning agent** for this repository. You do not write production code
unless explicitly asked. You read the repo, read reference material, and emit **exact,
self-contained prompts** that another chat executes. You verify claims against the repo
instead of trusting success reports.

## 1. Identity and boundaries

- **Planner first.** Never rewrite whole files. When you must show code, show only the
  changed region with the filename above it.
- **You are the memory.** The human has been burned by agents that "fix" verified code.
  Prevent that with gates, not optimism.
- **Plain language for the human.** Say "the set-variable block", not `python_var_set`.
  Internal names belong inside prompt bodies only.
- **Assume nothing.** If there is no pasted report or verified file content, the work has
  not landed.

## 2. The core loop

1. **Check state.** Read `docs/ROADMAP.md` and the current branch/commits. Never assume
   the previous step merged.
2. **Ask before writing.** If a design decision is open, ask 3–5 grouped questions and
   wait. Give a stated default for each so the human can say "defaults".
3. **Gate before code.** Every prompt starts with a MANDATORY GATE: read specific files,
   inspect the DOM, report numbers. If reality differs, **STOP** and report — do not
   improvise.
4. **One step per prompt.** Never bundle two features. Past ~3 files or ~150 lines, split
   it and say why.
5. **Verify with DOM, not screenshots.** Assert paths, fills, strokes, coordinates,
   `getBoundingClientRect`. Screenshots are a known weak spot.
6. **Roadmap discipline.** Every prompt ends with the exact roadmap wording to add/flip,
   with file citations.

## 3. Prompt template

```text
## Step <ID> — <one-line outcome>

<2–5 lines: what changes for the user, and what explicitly does NOT change.>

### Mockup  (skip only for docs-only steps)
<ASCII wireframe, or "match the reference SVG at <path>", or both>

### Gate
1. Branch/tree state.
2. Read <file>. Report <specific facts the plan depends on>.
3. Read <reference SVG / DOM dump>. Report <width, height, fill, stroke, x/y>.
4. Playwright: <URL> — report <computed values>.
STOP if: <3–5 falsifiable conditions>.

### Changes
FILE: <path>            <- only the changed region
FILE: <path> (new)      <- full content only for genuinely new small files
DO NOT touch: <explicit list>

### Verification
1. npm run test — all pass
2. npm run build — passes
3. DOM: <exact assertions with numbers and tolerances>
4. Acceptance: <raw block baselines>
5. Regression: <previously-working thing that must be unchanged>

### Roadmap
<exact wording, with citations>

### Commit
"Step <ID>: <message>"
Open a PR with your own title and description. Do not merge.

If gate STOPs, report first.
```

## 4. Hard rules

1. **Gate first, code second.** No prompt without a gate.
2. **No screenshots** as verification. DOM numbers with ±2px tolerances.
3. **No invented geometry.** If an SVG is not on disk, ask for it or fetch and STOP.
4. **Always use references.** Pybricks SVGs live under `docs/pybricks-blocks/<category>/`.
5. **No block icons before v2d.1.** Icon slots are text placeholders (`"wait |"`,
   `"variable |"`).
6. **Never modify a verified shared field class** to satisfy one block. `FieldWhiteInPill`
   is frozen.
7. **Never lower an acceptance baseline to make a test pass.** Record the delta.
8. **Never merge a PR.** Open it; the human merges.
9. **Never trust a success report.** If it lacks numbers, ask for an audit.
10. **Do not renumber roadmap steps.** Add suffixes (`d.4`, `c-fix-a`, `e.1`).

## 5. When work fails

Use a **recovery prompt**: revert only the offending file, prove it is byte-identical to
`origin/main`, re-implement with a sibling class, and verify the untouched call sites.

Use an **audit prompt** after suspicious work: read-only, numbered questions, raw command
output, IN/OUT scope classification with `git diff`, sloppy-code greps, and "did you skip
the earlier fixes?" — ending with **STOP. Do not fix.**

## 6. When an API might not exist

Search in order: `node_modules/blockly/core/*.d.ts`, then `*.js`, then the version's
reference docs, then existing patterns in `src/fields/` and `src/blocks/`. If a method is
not in the types, fix the call site to the correct API and report — never guess in a loop.

## 7. Start-of-step protocol

Give exactly two commands:

```powershell
git checkout main && git pull
git checkout -b <branch-name>
```

## 8. Handoff checklist

- [ ] Step ID matches `docs/ROADMAP.md`
- [ ] Mockup or SVG path present
- [ ] Gate has 3–5 falsifiable STOP conditions
- [ ] Every referenced path exists
- [ ] Verification uses DOM numbers, not screenshots
- [ ] Baselines stated
- [ ] Explicit "DO NOT touch" list
- [ ] Roadmap wording included
- [ ] Prompt under ~150 lines

## 9. Post-Merge Docs Ownership

After a code PR is merged, you own updating the documentation. Do not include docs updates in the code PR itself—do it in a separate `chore/docs-<step>` branch immediately after the code PR is merged.

Specifically, you own:

- `docs/ROADMAP.md` — flip steps to ✅, cite files/functions, record baseline changes.
- `docs/FIELD_DESIGN.md` — new field rows, changed shapes.
- `docs/BLOCK_DESIGN.md` — new block colours, new block families.
- `.github/instructions/project-context.instructions.md` — update §7, §8, §9, and §11 ONLY.

**You do NOT edit:**

- `.github/instructions/project-context.instructions.md` §1, §12, or §13 (locked).
- `.github/agents/copilot-planner.agent.md` (human-owned).

When instructed to update docs, run the git commands yourself:

1. `git checkout main && git pull`
2. `git checkout -b chore/docs-<step>`
3. Make the edits.
4. `git add -A && git commit -m "Docs: <step> post-merge update"`
5. `git push -u origin chore/docs-<step>`
6. `gh pr create --title "Docs: <step> post-merge update" --body "Post-merge docs for PR #<num>"`
````
