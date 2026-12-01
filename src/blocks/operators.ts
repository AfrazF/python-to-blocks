import * as Blockly from "blockly";

/**
 * Logic and Math value reporters (Step v2b.2c.e.1).
 *
 * Reference SVGs: `docs/pybricks-blocks/operators/`.
 *
 *   [0] [== ▾] [0]          Logic green  #21a176
 *   [true] [and ▾] [true]   Logic green  #21a176
 *   [0] [is none ▾]         Logic green  #21a176
 *   [1] if [true] else [0]  Logic green  #21a176
 *   [0] [+ ▾] [0]           Math green   #59c059
 *
 * Operator dropdowns are transparent square dropdowns (FIELD_DESIGN.md) —
 * stock `Blockly.FieldDropdown`, not `FieldPillDropdown` — because the operator
 * names the operation rather than selecting a noun.
 *
 * Value slots default to `pybricks_number` (white pill) or `pybricks_boolean`
 * shadows so a dragged block is usable without further work.
 */

function setInputShadow(
  block: Blockly.Block,
  inputName: string,
  type: string,
  fields: Record<string, string | number>,
): void {
  block.getInput(inputName)?.connection?.setShadowState({ type, fields });
}

const COMPARE_OPTIONS: [string, string][] = [
  ["==", "=="],
  ["!=", "!="],
  ["<", "<"],
  [">", ">"],
  ["<=", "<="],
  [">=", ">="],
];

const OPERATION_OPTIONS: [string, string][] = [
  ["and", "and"],
  ["or", "or"],
];

const IS_NONE_OPTIONS: [string, string][] = [
  ["is None", "is None"],
  ["is not None", "is not None"],
  ["not", "not"],
];

// Display labels are friendly math symbols; the second string is the Python
// operator the code generator must emit. Never change the second string.
const ARITHMETIC_OPTIONS: [string, string][] = [
  ["+", "+"],
  ["−", "-"],
  ["×", "*"],
  ["÷", "/"],
  ["//", "//"],
  ["^", "**"],
];

Blockly.Blocks["python_logic_compare"] = {
  init() {
    this.appendValueInput("A");
    this.appendDummyInput("OP").appendField(
      new Blockly.FieldDropdown(COMPARE_OPTIONS),
      "OP",
    );
    this.appendValueInput("B");

    this.setInputsInline(true);
    this.setOutput(true, "Boolean");
    this.setColour("#21a176");

    setInputShadow(this, "A", "pybricks_number", { NUM: 0 });
    setInputShadow(this, "B", "pybricks_number", { NUM: 0 });
  },
};

Blockly.Blocks["python_logic_operation"] = {
  init() {
    this.appendValueInput("A");
    this.appendDummyInput("OP").appendField(
      new Blockly.FieldDropdown(OPERATION_OPTIONS),
      "OP",
    );
    this.appendValueInput("B");

    this.setInputsInline(true);
    this.setOutput(true, "Boolean");
    this.setColour("#21a176");

    setInputShadow(this, "A", "pybricks_boolean", { BOOL: "TRUE" });
    setInputShadow(this, "B", "pybricks_boolean", { BOOL: "TRUE" });
  },
};

Blockly.Blocks["python_logic_is_none"] = {
  init() {
    this.appendValueInput("A");
    this.appendDummyInput("OP").appendField(
      new Blockly.FieldDropdown(IS_NONE_OPTIONS),
      "OP",
    );

    this.setInputsInline(true);
    this.setOutput(true, "Boolean");
    this.setColour("#21a176");

    setInputShadow(this, "A", "pybricks_number", { NUM: 0 });
  },
};

Blockly.Blocks["python_logic_ternary"] = {
  init() {
    this.appendValueInput("A");
    this.appendDummyInput().appendField("if");
    this.appendValueInput("B");
    this.appendDummyInput().appendField("else");
    this.appendValueInput("C");

    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour("#21a176");

    setInputShadow(this, "A", "pybricks_boolean", { BOOL: "TRUE" });
    setInputShadow(this, "B", "pybricks_boolean", { BOOL: "TRUE" });
    setInputShadow(this, "C", "pybricks_boolean", { BOOL: "TRUE" });
  },
};

Blockly.Blocks["python_math_arithmetic"] = {
  init() {
    this.appendValueInput("A");
    this.appendDummyInput("OP").appendField(
      new Blockly.FieldDropdown(ARITHMETIC_OPTIONS),
      "OP",
    );
    this.appendValueInput("B");

    this.setInputsInline(true);
    this.setOutput(true, "Number");
    this.setColour("#59c059");

    setInputShadow(this, "A", "pybricks_number", { NUM: 0 });
    setInputShadow(this, "B", "pybricks_number", { NUM: 0 });
  },
};