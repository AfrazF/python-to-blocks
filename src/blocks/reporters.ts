import * as Blockly from "blockly";
import { getFieldColours } from "../fields/colourUtils";

/**
 * Value reporter blocks (Step v2b.2b.e).
 *
 * python_number — shadow-only white pill. No toolbox entry.
 *   Colour #fff so fill is white. Zelos PathObject.applyColour derives
 *   shadow stroke from parent.getColourTertiary() — no renderer patch needed.
 *
 * python_number_unit — unit-aware numeric shadow for migrated value slots.
 *   The number is the existing editable white pill; the unit travels in
 *   extraState so it is restored when a connected reporter is removed.
 *
 * python_string — Data green (#00cc99). Toolbox: Operators → Text.
 *
 * python_boolean — Logic green (#21a176). Toolbox: Operators → Logic.
 *   Replaces stock logic_boolean in the toolbox. Output check is `null`, not
 *   "Boolean": a "Boolean" check makes Blockly draw a hexagonal reporter, but
 *   the reference SVG (`pybricks_blockLogicTrueFalse_false.svg`) is round.
 */

class CenteredNumberField extends Blockly.FieldNumber {
  protected override render_(): void {
    super.render_();
    if (this.textElement_) {
      this.textElement_.setAttribute(
        "x",
        String(this.size_.width / 2),
      );
      this.textElement_.setAttribute("text-anchor", "middle");
    }
  }
}

const UNIT_NUMBER_FIELD_HEIGHT = 29.2;
// Widths measured from the motor reset-angle and straight-drive reference SVGs.
const SINGLE_DIGIT_REFERENCE_WIDTH = 24.8984;
const THREE_DIGIT_REFERENCE_WIDTH = 42.6953;

class UnitNumberField extends Blockly.FieldNumber {
  protected override updateSize_(margin?: number): void {
    super.updateSize_(margin);
    const value = String(this.getValue());
    if (/^\d$/.test(value)) {
      this.size_.width = Math.min(
        this.size_.width,
        SINGLE_DIGIT_REFERENCE_WIDTH,
      );
    } else if (/^\d{3}$/.test(value)) {
      this.size_.width = Math.min(
        this.size_.width,
        THREE_DIGIT_REFERENCE_WIDTH,
      );
    }
    this.size_.height = UNIT_NUMBER_FIELD_HEIGHT;
  }

  protected override render_(): void {
    super.render_();
    if (this.textElement_) {
      this.textElement_.setAttribute(
        "x",
        String(this.size_.width / 2),
      );
      this.textElement_.setAttribute(
        "y",
        String(UNIT_NUMBER_FIELD_HEIGHT / 2),
      );
      this.textElement_.setAttribute("text-anchor", "middle");
    }
    this.updateFieldRect();
  }

  override applyColour(): void {
    super.applyColour();
    this.updateFieldRect();
  }

  private updateFieldRect(): void {
    const rect =
      this.getSvgRoot()?.querySelector<SVGRectElement>("rect.blocklyFieldRect");
    if (!rect) {
      return;
    }
    const colourBlock =
      this.sourceBlock_?.getParent() ?? this.sourceBlock_;
    const { stroke } = getFieldColours(colourBlock);
    rect.setAttribute("x", "0");
    rect.setAttribute("y", "0");
    rect.setAttribute("width", String(this.size_.width));
    rect.setAttribute("height", String(UNIT_NUMBER_FIELD_HEIGHT));
    rect.setAttribute("rx", "4");
    rect.setAttribute("ry", "4");
    rect.setAttribute("fill", "#fff");
    rect.setAttribute("stroke", stroke);
    rect.style.display = "block";
    rect.style.visibility = "visible";
  }
}

Blockly.Blocks["python_number"] = {
  init() {
    this.appendDummyInput().appendField(new CenteredNumberField(0), "NUM");
    this.setOutput(true, "Number");
    this.setColour("#ff6680");

    const self = this as Blockly.BlockSvg;
    if (self.pathObject?.svgPath) {
      self.pathObject.svgPath.style.fill = "#fff";
    }
  },
};

type NumberUnitBlock = Blockly.Block & { unit: string };

Blockly.Blocks["python_number_unit"] = {
  init() {
    (this as NumberUnitBlock).unit = "";
    this.appendDummyInput()
      .appendField(new UnitNumberField(0), "NUM")
      .appendField("", "UNIT");
    this.setOutput(true, "Number");
    this.setColour("#4c97ff");
  },

  saveExtraState(this: NumberUnitBlock): { unit: string } {
    return { unit: this.unit };
  },

  loadExtraState(
    this: NumberUnitBlock,
    state: { unit?: string },
  ): void {
    this.unit = state.unit ?? "";
    this.getField("UNIT")?.setValue(this.unit);
  },

  onchange(this: NumberUnitBlock): void {
    const parent = this.getParent();
    if (parent && this.getColour() !== parent.getColour()) {
      this.setColour(parent.getColour());
    }
  },
};

Blockly.Blocks["python_string"] = {
  init() {
    this.jsonInit({
      type: "python_string",
      message0: "%1",
      args0: [{ type: "field_input", name: "TEXT", text: "" }],
      output: "String",
      colour: "#00cc99",
    });
  },
};

Blockly.Blocks["python_boolean"] = {
  init() {
    this.jsonInit({
      type: "python_boolean",
      message0: "%1",
      args0: [
        {
          type: "field_dropdown",
          name: "BOOL",
          options: [
            ["true", "TRUE"],
            ["false", "FALSE"],
          ],
        },
      ],
      output: null,
      colour: "#21a176",
    });
  },
};