# Pybricks SVG measurements

## The 0.85 / 0.75 rule

For a block with base fill color `C`, multiply each RGB channel and round to
the nearest integer:

- **Pill field fill:** `C × 0.85`.
- **Field/block stroke:** `C × 0.75`.
- **Square dropdown fill:** transparent; never apply the 0.85 fill rule.
- **White number/text input:** white fill, with a block-derived stroke.

The measurements below are taken directly from the reference SVGs. Dimensions
are SVG user units. The entries give an element's local geometry and the
containing group transform separately. Each drawing begins inside an outer
`translate(1, 1)` group. SVG properties not explicitly present are identified
as omitted rather than inferred from the stylesheet.

## Measurements

| Reference block | ViewBox (width × height) | Pill geometry (group translation; width × height; rx / ry) | White rect geometry | Text positions (group translation; x, y; text-anchor) | Divider / icon position | Exact fill / stroke; derived values |
| --- | --- | --- | --- | --- | --- | --- |
| Variable set — [`pybricks_blockVariableSetValue.svg`](./pybricks-blocks/variables/pybricks_blockVariableSetValue.svg) | `240.5703 × 52` | Variable dropdown: `(55, 6)`, `76.8984 × 32`, `16 / 16`, fill `#d9576d`. Value reporter: `(190.5703, 6)`, `40 × 32`, `16 / 16`, fill `#fff`. | The number's white shape is the filled pill path, not a white rect. Its editable `rect` is hidden: local `(0, 0)`, `8.8984 × 18`, `rx=ry=4`, stroke `#bf4d60`; field group translates `(15.5508, 7)` inside the value pill. | `data`: text group `(12, 7)` inside dropdown group, `x=0, y=9`, `start`. Number `0`: field group `(15.5508, 7)` inside value pill, `x=0, y=9`, default `start`. `set to`: group `(139.8984, 13)`, `x=0, y=9`, default `start`. | Variable icon image group `(8, 6.5)`, `28 × 30`; divider image group `(44, 6.5)`, `3 × 30`. | Block fill/stroke `#ff6680 / #bf4d60`. Dropdown pill `#d9576d / #bf4d60` = block × `0.85 / 0.75`. Value pill `#fff / #bf4d60`. |
| Hub light on — [`pybricks_blockLightOnColor_primehub_on.svg`](./pybricks-blocks/hub/pybricks_blockLightOnColor_primehub_on.svg) | `403.2135 × 52` | `prime hub` dropdown: `(55, 6)`, `121.3359 × 32`, `16 / 16`, fill `#4180d9`. Colour dropdown: `(289.6484, 6)`, `103.5651 × 32`, `16 / 16`, fill `#4180d9`. Mode dropdown is square: `(226.1016, 7.4)`, `55.5469 × 29.2`, `rx=ry=4`, transparent fill. | Colour swatch: local `(0, 0)`, `26.6667 × 21.3333`, `rx=ry=4`, red `#ff0000`, stroke `#4585a1`; swatch group translates `(12, 5.3333)` inside the colour pill. | `prime hub`: nested text group `(12, 7)`, `x=0, y=9`, `start`. `light`: group `(184.3359, 13)`, `x=0, y=9`, default `start`. `red`: nested text group `(46.6667, 7)`, `x=0, y=9`, `start`. `on`: mode group `(226.1016, 7.4)`, `x=8, y=14.6`, `start`. | Hub icon image group `(8, 6.5)`, `28 × 30`; divider image group `(44, 6.5)`, `3 × 30`. | Block fill/stroke `#4c97ff / #3971bf`. Pill fill `#4180d9` = block × `0.85`; stroke `#3971bf` = block × `0.75`. Square mode rect: `fill="transparent"`, stroke `#3971bf`. |
| Colour sensor color — [`pybricks_blockColor_ColorSensor_color.svg`](./pybricks-blocks/color_sensor/pybricks_blockColor_ColorSensor_color.svg) | `293.1484 × 42` | `color sensor` label pill: `(56, 4)`, `140.03125 × 32`, `16 / 16`, fill `#4e96b6`. Mode dropdown is square: `(204.03125, 5.4)`, `75.1172 × 29.2`, `rx=ry=4`, transparent fill. | No white rect. The mode selector's transparent field rect is the `75.1172 × 29.2` square dropdown above. | `color sensor`: nested text group `(12, 7)`, `x=0, y=9`, `start`. `color`: mode group `(204.03125, 5.4)`, `x=8, y=14.6`, `start`. | Sensor icon image group `(12, 7)`, `25 × 25`; divider image group `(45, 4.5)`, `3 × 30`. | Block fill/stroke `#5cb1d6 / #4585a1`. Pill fill `#4e96b6` = block × `0.85`; stroke `#4585a1` = block × `0.75`. Square mode rect: `fill="transparent"`, stroke `#4585a1`. |
| Wait time — [`pybricks_blockWaitTime.svg`](./pybricks-blocks/flow/pybricks_blockWaitTime.svg) | `210.8359 × 57.2` | Numeric pill: `(94.1172, 6)`, `106.71875 × 37.2`, `18.6 / 18.6`, fill `#d99115`. | Visible white number rect: field group `(12, 4)` inside the pill, local `(0, 0)`, `51.59375 × 29.2`, `rx=ry=4`; fill is supplied by field styling (not an explicit SVG fill attribute), stroke `#bf8013`. | Number: field group `(12, 4)` inside pill, `x=8, y=14.6`, default `start`. `ms`: suffix group `(71.59375, 9.6)` inside pill, `x=0, y=9`, default `start`. `wait`: group `(55, 15.6)`, `x=0, y=9`, default `start`. | Wait icon image group `(8, 9.1)`, `28 × 30`; divider image group `(44, 9.1)`, `3 × 30`. | Block fill/stroke `#ffab19 / #bf8013`. Pill fill `#d99115` = block × `0.85`; stroke `#bf8013` = block × `0.75`. White rect fill is provided by styling; its stroke is explicit. |

`FieldPillDropdown` and `FieldWhiteInPill` draw their live field geometry in
the app. These SVGs document the reference measurements; the current field
constants and color rounding are in
[`FieldPillDropdown.ts`](../src/fields/FieldPillDropdown.ts),
[`FieldWhiteInPill.ts`](../src/fields/FieldWhiteInPill.ts), and
[`colourUtils.ts`](../src/fields/colourUtils.ts).

The embedded leading icons use `#fff` in the variable and wait references;
the hub and color-sensor icons use `#0050f5`, `#1ff500`, and `#f52900`.
Embedded dropdown arrows contain `#231f20` and `#fff`. Each divider image
contains a `#000` stroke with `0.2625` opacity.
