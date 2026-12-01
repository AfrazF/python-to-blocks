import * as Blockly from "blockly";

/**
 * Logic and Math value reporters (Steps v2b.2c.e.1 and v2b.2c.e.2).
 *
 * Reference SVGs: `docs/pybricks-blocks/operators/`.
 *
 *   [0] [== ▾] [0]          Logic green  #21a176
 *   [true] [and ▾] [true]   Logic green  #21a176
 *   [0] [is none ▾]         Logic green  #21a176
 *   [1] if [true] else [0]  Logic green  #21a176
 *   [0] [+ ▾] [0]           Math green   #59c059
 *   [abs ▾] [0]             Math green   #59c059
 *   [0] [atan2 ▾] [0]       Math green   #59c059
 *   max [0] [0] …           Math green   #59c059
 *   min [0] [0] …           Math green   #59c059
 *
 * Operator dropdowns are transparent square dropdowns (FIELD_DESIGN.md) —
 * stock `Blockly.FieldDropdown`, not `FieldPillDropdown` — because the operator
 * names the operation rather than selecting a noun.
 *
 * Value slots default to `python_number` (white pill) or `python_boolean`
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

// Display labels use math symbols where one exists; the second string is the
// Python operator the code generator must emit. Never change the second string.
const COMPARE_OPTIONS: [string, string][] = [
  ["==", "=="],
  ["≠", "!="],
  ["<", "<"],
  [">", ">"],
  ["≤", "<="],
  ["≥", ">="],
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
    // `null` check, not "Boolean": Python allows truthiness (`if 1:`), so the
    // output must accept and emit any value. A "Boolean" check forces Blockly
    // to draw a hexagonal reporter; `null` keeps the standard round shape.
    this.setOutput(true, null);
    this.setColour("#21a176");

    setInputShadow(this, "A", "python_number", { NUM: 0 });
    setInputShadow(this, "B", "python_number", { NUM: 0 });
  },
};

Blockly.Blocks["python_logic_compare_double"] = {
  init() {
    // Reference `pybricks_blockLogicCompareDouble.svg` is a chained comparison:
    // `[3] [≤ ▾] [4] [≤ ▾] [5]` — three value slots, two operator dropdowns.
    // Python evaluates this as `3 <= 4 and 4 <= 5`.
    this.appendValueInput("A");
    this.appendDummyInput("OP1").appendField(
      new Blockly.FieldDropdown(COMPARE_OPTIONS),
      "OP1",
    );
    this.appendValueInput("B");
    this.appendDummyInput("OP2").appendField(
      new Blockly.FieldDropdown(COMPARE_OPTIONS),
      "OP2",
    );
    this.appendValueInput("C");

    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour("#21a176");

    setInputShadow(this, "A", "python_number", { NUM: 0 });
    setInputShadow(this, "B", "python_number", { NUM: 0 });
    setInputShadow(this, "C", "python_number", { NUM: 0 });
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
    this.setOutput(true, null);
    this.setColour("#21a176");

    setInputShadow(this, "A", "python_boolean", { BOOL: "TRUE" });
    setInputShadow(this, "B", "python_boolean", { BOOL: "TRUE" });
  },
};

Blockly.Blocks["python_logic_is_none"] = {
  init() {
    // Reference `pybricks_blockLogicIsNone_not.svg` puts the dropdown first:
    // `[not ▾] [true]`, not `[true] [not ▾]`.
    this.appendDummyInput("OP").appendField(
      new Blockly.FieldDropdown(IS_NONE_OPTIONS),
      "OP",
    );
    this.appendValueInput("A");

    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour("#21a176");

    setInputShadow(this, "A", "python_number", { NUM: 0 });
  },
};

Blockly.Blocks["python_logic_ternary"] = {
  init() {
    // Reference `pybricks_blockLogicTernary.svg` is `[1] if [true] else [0]`:
    // the two value slots are numbers and the condition sits between the
    // keywords. Our earlier shape put the condition first, which read as
    // "true if true else true" and matched no reference.
    this.appendValueInput("A");
    this.appendDummyInput().appendField("if");
    this.appendValueInput("B");
    this.appendDummyInput().appendField("else");
    this.appendValueInput("C");

    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour("#21a176");

    setInputShadow(this, "A", "python_number", { NUM: 0 });
    setInputShadow(this, "B", "python_boolean", { BOOL: "TRUE" });
    setInputShadow(this, "C", "python_number", { NUM: 0 });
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

    setInputShadow(this, "A", "python_number", { NUM: 0 });
    setInputShadow(this, "B", "python_number", { NUM: 0 });
  },
};

// Display labels are friendly math symbols where one exists; the second string
// is the Python function name the code generator must emit. Never change the
// second string.
const UNARY_OPTIONS: [string, string][] = [
  ["abs", "abs"],
  ["sin", "sin"],
  ["cos", "cos"],
  ["tan", "tan"],
  ["asin", "asin"],
  ["acos", "acos"],
  ["atan", "atan"],
  ["ln", "ln"],
  ["log10", "log10"],
  ["exp", "exp"],
  ["√", "root"],
  ["^10", "pow10"],
  ["neg", "neg"],
  ["round", "round"],
  ["rounddown", "rounddown"],
  ["roundup", "roundup"],
];

const BINARY_OPTIONS: [string, string][] = [
  ["atan2", "atan2"],
  ["modulo", "modulo"],
];

Blockly.Blocks["python_math_unary"] = {
  init() {
    this.appendDummyInput("OP").appendField(
      new Blockly.FieldDropdown(UNARY_OPTIONS),
      "OP",
    );
    this.appendValueInput("A");

    this.setInputsInline(true);
    this.setOutput(true, "Number");
    this.setColour("#59c059");

    setInputShadow(this, "A", "python_number", { NUM: 0 });
  },
};

Blockly.Blocks["python_math_binary"] = {
  init() {
    this.appendValueInput("A");
    this.appendDummyInput("OP").appendField(
      new Blockly.FieldDropdown(BINARY_OPTIONS),
      "OP",
    );
    this.appendValueInput("B");

    this.setInputsInline(true);
    this.setOutput(true, "Number");
    this.setColour("#59c059");

    setInputShadow(this, "A", "python_number", { NUM: 0 });
    setInputShadow(this, "B", "python_number", { NUM: 0 });
  },
};

/**
 * Fixed two-argument min/max reporters (Step v2b.2c.e.2).
 *
 * Variadic input counts were dropped from this step: the Blockly 13 mutator
 * extension API rejected the shape ("mutation properties changed when applying
 * a non-mutator extension"), so these ship as plain two-slot blocks. A future
 * step can add the mutator once the correct Blockly 13 registration is known.
 */
function defineMinMaxBlock(blockType: string, label: string): void {
  Blockly.Blocks[blockType] = {
    init() {
      this.appendDummyInput().appendField(label);
      this.appendValueInput("A");
      this.appendValueInput("B");

      this.setInputsInline(true);
      this.setOutput(true, "Number");
      this.setColour("#59c059");

      setInputShadow(this, "A", "python_number", { NUM: 0 });
      setInputShadow(this, "B", "python_number", { NUM: 0 });
    },
  };
}

defineMinMaxBlock("python_math_max", "max");
defineMinMaxBlock("python_math_min", "min");