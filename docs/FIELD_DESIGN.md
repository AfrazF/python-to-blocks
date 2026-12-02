# Field design — match Pybricks exactly

Every shape and hex below was verified against a real Pybricks block SVG
captured from docs.pybricks.com or the live Pybricks app. Where a hex is
marked `(derived)`, it was computed by the ×0.85 rule from a confirmed
block fill.

## Notation

| Notation                       | Means                                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `plain text`                   | Static label, not editable                                                                                     |
| `[name]`                       | White square field with dark text                                                                              |
| `[dark name]`                  | Dark square field with white text, unless configured white                                                     |
| `[transparent, mode ▾]`        | Square dropdown with transparent fill and block-derived stroke                                                  |
| `(darker color, name ▾)`       | Pill dropdown — fill = block × 0.85, stroke = block × 0.75, white text and arrow                               |
| `(darker color, [num] suffix)` | Pill wrapping a white square number field plus a suffix label inside the pill                                  |
| `(swatch, label ▾)`            | Colour dropdown with a rounded-square swatch, optionally wrapped in a pill                                     |
| `“[text]”`                     | Quoted text field wrapped in a pill; quote glyphs are rendered, not stored                                     |
| `{icon}`                       | Icon, no text                                                                                                  |
| `\|`                           | Divider between leading icon and block body                                                                    |

## Two lightness rules

| Rule                   | Formula      | Verified samples                                                    |
| ---------------------- | ------------ | ------------------------------------------------------------------- |
| Field fill (pill only) | block × 0.85 | `#4c97ff` → `#4180d9`, `#ff6680` → `#d9576d`, `#ffab19` → `#d99115` |
| Block stroke           | block × 0.75 | `#4c97ff` → `#3971bf`, `#ff6680` → `#bf4d60`, `#ffab19` → `#bf8013` |

Apply per RGB channel, round to nearest integer, format `#rrggbb`.

**Square dropdowns are transparent; pill dropdowns are dark (×0.85).** Square
dropdowns use `fill="transparent"` so the block colour shows through, with a
visible stroke derived from block × 0.75. Square fields are distinct from
dropdowns: `FieldDarkSquare` uses block × 0.85 by default, while an explicitly
configured white square uses white fill and dark text.

## Custom field classes

These descriptions reflect the implementations in `src/fields/`.

| Class                    | Shape and behavior                                                                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `FieldWhiteInPill`      | Frozen `FieldNumber` subclass. Draws a block-colour pill (fill × 0.85, stroke × 0.75) around a white editable square and optional white suffix. Only the inner square is interactive. Do not modify this shared class.    |
| `FieldDarkSquare`       | `FieldTextInput` subclass. Draws a square using block × 0.85 with block × 0.75 stroke and white text. `white: true` switches to white fill and dark text.                                                                |
| `FieldPillDropdown`     | `FieldDropdown` subclass. Draws a rounded pill using block × 0.85 and block × 0.75, with a white dropdown label and arrow. Used for selecting a value such as a port, variable, enum, or device.                           |
| `FieldColourPill`      | `FieldDropdown` subclass. Draws a rounded-square swatch and label, optionally inside a darker pill. Supports hex-value mode and enum mode (stores the enum key); `noWrapper` omits its own pill for the standalone reporter. |
| `FieldQuotedTextInPill` | Separate `FieldTextInput` subclass for print text. Draws a white editable square, darker pill, and curly quote glyphs. Quotes are presentation only and are not part of the stored value.                                   |

## Two dropdown styles (verified from SVG)

### Pill dropdown

`<path>` with `rx` = half the pill's height (full pill). Fill = block
× 0.85. Outer stroke is present in the SVG (`#3971bf`) but visually
invisible at Pybricks' CSS. White text, white dropdown arrow, no inner
rect. Used for enum values: `hold`, `A`, `HAPPY`, `drive base`, `motor`,
rotation-direction icon.

### Transparent square dropdown

`<rect rx="4">` with `fill="transparent"`, `stroke="#3971bf"` visible.
The field rect stays transparent; label and arrow use the standard dropdown
text styling. There is no darker pill backing or inner rect. Used for inline
keywords: `drive speed`, `towards`, `straight`.

## Pill with white square and suffix (nested, verified)

Layer by layer, from outside in:

1. **Outer pill** — `rx` = half its height, fill = block × 0.85, stroke
   `#3971bf` in SVG but visually invisible.
2. **Inner white square** — `rx=4`, white fill, dark text, stroke
   `#3971bf` in SVG but visually invisible.
3. **Number** — dark text inside the white square.
4. **Suffix** — white text to the right of the white square, still
   inside the pill (`mm/s`, `°/s`, `°/s²`, `mm/s²`, `°`, `mm`, `ms`).

**Only the inner white square is interactive.** The pill and the suffix
are decorative. They exist so the reader sees "150 mm/s" as one visual
unit inside a pill.

## Verified block examples (canonical)

1. `drive configure`
   `{drive base icon} | (darker blue, drive base ▾) configure [transparent, drive speed ▾] (darker blue, [150] mm/s)`

2. `motor run`
   `{motor icon} | (darker blue, motor ▾) run at (darker blue, [500] °/s) [transparent, towards ▾] (darker blue, [360] °) then (darker blue, hold ▾)`
   — mode `to end stop` replaces the `[360] °` slot with `with power limit (darker blue, [50] %)`.

3. `motor setup`
   `{motor icon} | [left] on (darker blue, A ▾) with forward (darker blue, {clockwise motor icon} ▾)`

4. `drive straight`
   `{drive base icon} | drive [transparent, straight ▾] for (darker blue, [500] mm) then (darker blue, hold ▾)`

## Deliberate deviation from Pybricks

Pybricks uses two Flow oranges: `if` = `#ff8c1a`, `wait` = `#ffab19`.
We use one Flow orange (`#ffab19`) for `if`, `elif`, `else`, `wait`,
`for`, `while`. Spike Prime's control category is one colour, and the
two-shade split is confusing to beginners. User decision.

- `pybricks_hub_light` uses Light & Sound purple (`#9b6af6`), not the
  Pybricks SVG blue (`#4c97ff`). Our Light & Sound category is purple;
  hub display blocks are purple; hub light joins them for in-app
  visual consistency. The reference SVG remains blue — this is
  intentional, not a bug.

## Field lookup table

One row per field registered in `src/blocks/`. Cross-checked against
`src/blocks/` and `src/fields/` on 2026-11-30. Columns: `Block | Field |
Python example | Style | Fill | Text | Suffix | Source`.

Styles: `white-square`, `dark-square`, `pill-dropdown`,
`transparent-square-dropdown`, `white-in-pill`, `colour-swatch`,
`quoted-text-in-pill`, `multiline-input`, `field-input`, `field-dropdown`.
Fill: `white`, `darker`, `transparent`, `value`, `default`.
Text: `white`, `dark`, `icon`, `default`.
Source: `pybricks-svg`, `user`, `derived`, `ours`.

| Block                              | Field       | Python example         | Style                       | Fill        | Text  | Suffix     | Source       |
| ---------------------------------- | ----------- | ---------------------- | --------------------------- | ----------- | ----- | ---------- | ------------ |
| `pybricks_hub`                     | `NAME`      | `hub`                  | white-square                | white       | dark  |            | ours         |
| `pybricks_motor_setup`             | `NAME`      | `left`                 | dark-square                 | darker      | white |            | ours         |
| `pybricks_motor_setup`             | `PORT`      | `Port.A`               | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_motor_setup`             | `DIRECTION` | `Direction.CLOCKWISE`  | pill-dropdown               | darker      | icon  |            | pybricks-svg |
| `pybricks_drivebase_setup`         | `NAME`      | `drive`                | dark-square                 | darker      | white |            | ours         |
| `pybricks_drivebase_setup`         | `LEFT`      | `left`                 | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_drivebase_setup`         | `RIGHT`     | `right`                | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_drivebase_setup`         | `WHEEL`     | `WHEEL_DIAMETER`       | white-in-pill               | darker      | white | `mm`       | pybricks-svg |
| `pybricks_drivebase_setup`         | `TRACK`     | `AXLE_TRACK`           | white-in-pill               | darker      | white | `mm`       | pybricks-svg |
| `pybricks_drive_move`              | `MODE`      | `straight`             | transparent-square-dropdown | transparent | dark  |            | pybricks-svg |
| `pybricks_drive_move`              | `AMOUNT`    | `500`                  | white-in-pill               | darker      | white | `mm` / `°` | pybricks-svg |
| `pybricks_drive_move`              | `THEN`      | `Stop.HOLD`            | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_drive_reset`             | `DISTANCE`  | `0`                    | white-in-pill               | darker      | white | `mm`       | pybricks-svg |
| `pybricks_drive_reset`             | `ANGLE`     | `0`                    | white-in-pill               | darker      | white | `°`        | pybricks-svg |
| `pybricks_drive_use_gyro`          | `VALUE`     | `True`                 | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_drive_configure`         | `WHAT`      | `straight_speed`       | transparent-square-dropdown | transparent | dark  |            | pybricks-svg |
| `pybricks_drive_configure`         | `VALUE`     | `150`                  | white-in-pill               | darker      | white | varies     | pybricks-svg |
| `pybricks_motor_run`               | `MOTOR`     | `left`                 | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_motor_run`               | `SPEED`     | `500`                  | white-in-pill               | darker      | white | `°/s`      | pybricks-svg |
| `pybricks_motor_run`               | `MODE`      | `towards`              | transparent-square-dropdown | transparent | dark  |            | pybricks-svg |
| `pybricks_motor_run`               | `VALUE`     | `360`                  | white-in-pill               | darker      | white | `°` / `%`  | pybricks-svg |
| `pybricks_motor_run`               | `DUTY`      | `50`                   | white-in-pill               | darker      | white | `%`        | pybricks-svg |
| `pybricks_motor_run`               | `THEN`      | `Stop.HOLD`            | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_motor_reset_angle`       | `MOTOR`     | `left`                 | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_motor_reset_angle`       | `VALUE`     | `0`                    | white-in-pill               | darker      | white | `°`        | pybricks-svg |
| `pybricks_motor_stop`              | `MOTOR`     | `left`                 | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_motor_stop`              | `MODE`      | `Stop.COAST`           | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_hub_display_icon`        | `HUB`       | `hub`                  | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_hub_display_icon`        | `METHOD`    | `icon`                 | transparent-square-dropdown | transparent | dark  |            | pybricks-svg |
| `pybricks_hub_display_icon`        | `ICON`      | `NEXT_ICON`            | white-square                | white       | dark  |            | ours         |
| `pybricks_hub_display_char`        | `HUB`       | `hub`                  | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_hub_display_char`        | `METHOD`    | `char`                 | transparent-square-dropdown | transparent | dark  |            | pybricks-svg |
| `pybricks_hub_display_char`        | `CHAR`      | `ATTACHMENTS[i][0]`    | dark-square                 | darker      | white |            | ours         |
| `pybricks_hub_display_number`      | `HUB`       | `hub`                  | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_hub_display_number`      | `METHOD`    | `number`               | transparent-square-dropdown | transparent | dark  |            | pybricks-svg |
| `pybricks_hub_display_number`      | `NUMBER`    | `42`                   | white-in-pill               | darker      | white |            | pybricks-svg |
| `pybricks_hub_display_off`         | `HUB`       | `hub`                  | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_hub_display_off`         | `METHOD`    | `off`                  | transparent-square-dropdown | transparent | dark  |            | pybricks-svg |
| `pybricks_hub_light`               | `HUB`       | `hub`                  | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_hub_light`               | `MODE`      | `on`                   | transparent-square-dropdown | transparent | dark  |            | pybricks-svg |
| `pybricks_hub_light`               | `COLOUR`    | `Color.RED`            | colour-swatch                | value       | (n/a) |            | pybricks-svg |
| `pybricks_color_sensor_setup`      | `NAME`      | `line_left`            | dark-square                 | darker      | white |            | ours         |
| `pybricks_color_sensor_setup`      | `PORT`      | `C`                    | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_color_sensor_color`      | `SENSOR`    | `line_left`            | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_color_sensor_color`      | `METHOD`    | `color` / `hsv`        | transparent-square-dropdown | transparent | dark  |            | pybricks-svg |
| `pybricks_color_sensor_reflection` | `SENSOR`    | `line_left`            | pill-dropdown               | darker      | white |            | pybricks-svg |
| `pybricks_color_sensor_ambient`    | `SENSOR`    | `line_left`            | pill-dropdown               | darker      | white |            | pybricks-svg |
| `python_var_reporter`            | `NAME`      | `WHEEL_DIAMETER`       | field-input                 | default     | default |          | ours         |
| `python_var_declare`             | `NAME`      | `X`                    | dark-square                 | darker      | white |            | pybricks-svg |
| `python_var_set`                 | `NAME`      | `X`                    | pill-dropdown               | darker      | white |            | pybricks-svg |
| `python_number`                  | `NUM`       | `56`                   | white-in-pill (shadow)      | white       | dark  |            | ours         |
| `python_string`                  | `TEXT`      | `hi`                   | field-input                 | default     | default |          | ours         |
| `python_boolean`                 | `BOOL`      | `TRUE`                 | field-dropdown              | default     | default |          | ours         |
| `python_logic_compare`             | `OP`        | `==`                   | transparent-square-dropdown | transparent | dark  |          | pybricks-svg |
| `python_logic_compare_double`      | `OP1`/`OP2` | `<=`                   | transparent-square-dropdown | transparent | dark  |          | pybricks-svg |
| `python_logic_operation`           | `OP`        | `and`                  | transparent-square-dropdown | transparent | dark  |          | pybricks-svg |
| `python_logic_is_none`             | `OP`        | `is None`              | transparent-square-dropdown | transparent | dark  |          | pybricks-svg |
| `python_logic_ternary`             | —           | `if` / `else`          | plain text                  | (n/a)       | dark  |          | pybricks-svg |
| `python_math_arithmetic`           | `OP`        | `+`                    | transparent-square-dropdown | transparent | dark  |          | pybricks-svg |
| `python_math_unary`                | `OP`        | `sin`                  | transparent-square-dropdown | transparent | dark  |          | pybricks-svg |
| `python_math_binary`               | `OP`        | `atan2`                | transparent-square-dropdown | transparent | dark  |          | pybricks-svg |
| `python_math_max`                  | —           | `max`                  | plain text                  | (n/a)       | dark  |          | pybricks-svg |
| `python_math_min`                  | —           | `min`                  | plain text                  | (n/a)       | dark  |          | pybricks-svg |
| `python_list_create`               | —           | `list with`            | plain text                  | (n/a)       | dark  |          | pybricks-svg |
| `python_list_get`                  | `OP`        | `#` / `first`          | transparent-square-dropdown | transparent | dark  |          | pybricks-svg |
| `python_list_set`                  | `OP`        | `#` / `first`          | transparent-square-dropdown | transparent | dark  |          | pybricks-svg |
| `python_list_length`               | —           | `length of`            | plain text                  | (n/a)       | dark  |          | pybricks-svg |
| `python_list_mutate`               | `OP`        | `append` / `insert`    | transparent-square-dropdown | transparent | dark  |          | pybricks-svg |
| `python_list_unpack`               | —           | `unpack` / `to data`   | plain text                  | (n/a)       | dark  |          | pybricks-svg |
| `python_range`                     | —           | `range`                | plain text                  | (n/a)       | dark  |          | pybricks-svg |
| `python_range_opts`                | —           | `range from` / `to`    | plain text                  | (n/a)       | dark  |          | pybricks-svg |
| `python_randint`                   | —           | `random from` / `to`   | plain text                  | (n/a)       | dark  |          | pybricks-svg |
| `python_if`                      | `CONDITION` | `i > 0`                | white-square                | white       | dark  |            | ours         |
| `python_if_else`                 | `CONDITION` | `i > 0`                | white-square                | white       | dark  |            | ours         |
| `python_while`                   | `CONDITION` | `True`                 | white-square                | white       | dark  |            | ours         |
| `python_for`                     | `LOOP_VAR`  | `i`                    | white-square                | white       | dark  |            | ours         |
| `python_for`                     | `ITERABLE`  | `missions`             | white-square                | white       | dark  |            | ours         |
| `python_try_except`              | `EXCEPTION` | `Exception`            | white-square                | white       | dark  |            | ours         |
| `python_try_except`              | `AS_NAME`   | `e`                    | white-square                | white       | dark  |            | user         |
| `python_return`                  | `VALUE`     | `i, ATTACHMENTS[i][1]` | white-square                | white       | dark  |            | ours         |
| `python_raise`                   | `VALUE`     | `Exception`            | white-square                | white       | dark  |            | ours         |
| `python_task`                    | `NAME`      | `run1`                 | white-square                | white       | dark  |            | ours         |
| `python_task`                    | `PARAMS`    | `a, b`                 | white-square                | white       | dark  |            | ours         |
| `python_function`                | `NAME`      | `normal`               | white-square                | white       | dark  |            | ours         |
| `python_function`                | `PARAMS`    | `speed`                | white-square                | white       | dark  |            | ours         |
| `pybricks_multitask`               | `MODE`      | `race=True`            | field-dropdown              | default     | default |          | ours         |
| `python_call`                    | `ARGS`      | `20`                   | white-square                | white       | dark  |            | ours         |
| `python_method_call`             | `ARGS`      | `20`                   | white-square                | white       | dark  |            | ours         |
| `python_wait`                    | `TIME`      | `20`                   | white-in-pill               | darker      | white | `ms`       | pybricks-svg |
| `python_print`                   | `TEXT`      | `"hello"`              | quoted-text-in-pill         | darker      | dark  | `“` / `”`  | pybricks-svg |
| `python_import`                  | `MODULE`    | `pybricks.tools`       | white-square                | white       | dark  |            | ours         |
| `python_import`                  | `NAME`      | `wait`                 | white-square                | white       | dark  |            | ours         |
| `python_import_as`               | `MODULE`    | `robot`                | white-square                | white       | dark  |            | ours         |
| `python_import_as`               | `NAME`      | `attachment1`          | white-square                | white       | dark  |            | ours         |
| `python_import_as`               | `ALIAS`     | `attachment_a`         | white-square                | white       | dark  |            | ours         |
| `python_comment`                 | `TEXT`      | `# note`               | multiline-input             | default     | default |          | ours         |
| `python_raw_code`                | `CODE`      | `ATTACHMENTS = [`      | white-square                | white       | dark  |            | ours         |

`field_label` fields (`python_call.NAME`, `python_method_call.OBJ` / `METHOD`) are static text, not editable fields, so they have no row.

The `VALUE` positions on `python_var_declare` and `python_var_set` are
value inputs, not fields, so they are not listed as fields in this table. Each
gets a `python_number` shadow by default.

`python_wait`'s `TIME` field is currently a `FieldWhiteInPill` with the `ms`
suffix (v2b.2b.d.4), matching
`docs/pybricks-blocks/flow/pybricks_blockWaitTime.svg`: the number sits in a
white square inside a darker pill, with `ms` as white text to its right, still
inside the pill. The next step, v2b.2b.e.1, migrates this and the remaining
numeric fields to value slots; `FieldWhiteInPill` itself stays frozen. The
leading icon and divider are text placeholders (`wait |`) until v2d.1 ships
real block icons.

`python_print`'s `TEXT` field is `FieldQuotedTextInPill`, a separate class
from `FieldWhiteInPill`. The quotes are part of the field's render, not
configurable prefix/suffix text, and the stored value is the raw string with no
quotes. The quotes render around the field unconditionally, so `print(x)` and
`print("x")` look identical on the block; the v2b.4 generator must disambiguate
from the resolved table or a heuristic.

`python_number`, `python_string`, and `python_boolean` are the three value reporters added in **v2b.2b.e**. `python_number`'s fill is `#fff` (pure white, not block × 0.85) because it is a shadow inside a parent block. Its stroke derives from the parent block (× 0.75) via the renderer patch added in v2b.2b.e.

`python_comment.TEXT` is a multiline input whose displayed text wraps at
word boundaries; the comment remains one string in one block.

## Not yet implemented

BLOCK_DESIGN.md and the roadmap name blocks that no file registers today. No rows exist for these — their fields are unknown until the block lands.

- `hub.light.on(Color(270))` (the `Color(...)` constructor) and
  `hub.light.on(<variable>)` — both fall through to `python_raw_code` until
  v2e. `pybricks_hub_light` itself ships in v2b.2b.d.2.
- `pybricks_hub_display_text` / `.image` — v2e.7.
- `pybricks_pid` — v2e.1.
- `hub.buttons.pressed()` as a value reporter — v2b.2c.g.

## Migration status

- The custom field classes and their current call sites are shipped; do not
  recreate or reshape shared field classes when migrating a specific block.
- v2b.2b.e migrated variable declaration and assignment values to
  `input_value` slots with `python_number` shadows.
- v2b.2b.e.1 is the next migration: `wait.TIME`, `drive_move.AMOUNT`,
  `drive_reset.DISTANCE` / `ANGLE`, `drive_configure.VALUE`,
  `motor_run.SPEED` / `VALUE` / `DUTY`, and `motor_reset_angle.VALUE`.
- Keep square dropdowns transparent and pill dropdowns dark (block × 0.85).
- Verify rendered DOM geometry against the reference SVGs; do not use
  screenshots for AI verification.
