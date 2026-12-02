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
// ---------------------------------------------------------------------------
// List blocks (Step v2b.2c.e.4)
//
// Reference SVGs: `docs/pybricks-blocks/operators/Lists/`.
//
//   list with [0] [0] …            reporter, mutator adds slots
//   [list] get [# ▾] [0]           reporter
//   list | [list] set [# ▾] [0] to [0]   statement
//   length of [list]               reporter
//   list | [list] [append ▾] [0]   statement, dropdown drives the shape
//   pop [0] from [list]            reporter
//
// Data green #00cc99. The `list |` prefix appears on STATEMENT blocks only,
// mirroring `drive base |` on the DriveBase statements. Reporters stay
// unprefixed so they read as values.
// ---------------------------------------------------------------------------

const LIST_COLOUR = "#00cc99";

const LIST_GET_OPTIONS: [string, string][] = [
  ["#", "index"],
  ["first", "first"],
  ["last", "last"],
  ["random", "random"],
];

// Only the modes with a reference SVG. `extend`, `clear`, `reverse`, and
// `sort` exist in Python but have no SVG, so they are deferred to v2d.22.
const LIST_MUTATE_OPTIONS: [string, string][] = [
  ["append", "append"],
  ["insert", "insert"],
  ["remove", "remove"],
];

/** Which extra slots each mutate mode needs, per the reference SVGs. */
const LIST_MUTATE_SHAPE: Record<string, { index: boolean; value: boolean }> = {
  append: { index: false, value: true },
  insert: { index: true, value: true },
  remove: { index: true, value: false },
};

/**
 * `list with [0] [0] …` — variadic reporter.
 *
 * Uses the same `Blockly.Extensions.registerMutator` shape as `multitask.ts`:
 * the mutator object supplies `saveExtraState`/`loadExtraState`/`decompose`/
 * `compose`, and the block opts in with `mutator: "<name>"` in `jsonInit`.
 * That is the only registration path Blockly 13 accepts — calling
 * `setMutator` directly throws "must include a decompose method", and
 * `Extensions.apply` on a non-mutator extension throws "mutation properties
 * changed".
 */
type ListCreateBlock = Blockly.Block & {
  itemCount_: number;
  updateShape_: (count: number) => void;
};

type ListCreateMutatorItem = Blockly.Block & {
  itemConnection_?: Blockly.Connection | null;
};

const LIST_CREATE_MIN_ITEMS = 1;
const LIST_CREATE_INPUT_NAMES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function listCreateInputName(index: number): string {
  return LIST_CREATE_INPUT_NAMES[index] ?? `ITEM${index}`;
}

Blockly.Blocks["python_list_create_mutator_container"] = {
  init() {
    this.jsonInit({
      type: "python_list_create_mutator_container",
      message0: "items",
      args0: [],
      colour: LIST_COLOUR,
      nextStatement: null,
    });
    this.appendStatementInput("STACK");
  },
};

Blockly.Blocks["python_list_create_mutator_item"] = {
  init() {
    this.jsonInit({
      type: "python_list_create_mutator_item",
      message0: "item",
      args0: [],
      colour: LIST_COLOUR,
      previousStatement: null,
      nextStatement: null,
    });
  },
};

Blockly.Extensions.registerMutator(
  "list_create_mutator",
  {
    itemCount_: LIST_CREATE_MIN_ITEMS,

    saveExtraState(this: ListCreateBlock) {
      return { itemCount: this.itemCount_ };
    },

    loadExtraState(this: ListCreateBlock, state: { itemCount?: number }) {
      this.updateShape_(
        Math.max(LIST_CREATE_MIN_ITEMS, state.itemCount ?? LIST_CREATE_MIN_ITEMS),
      );
    },

    updateShape_(this: ListCreateBlock, count: number) {
      while (
        this.getInput(listCreateInputName(this.itemCount_ - 1)) &&
        this.itemCount_ > count
      ) {
        this.removeInput(listCreateInputName(--this.itemCount_));
      }
      while (this.itemCount_ < count) {
        this.appendValueInput(listCreateInputName(this.itemCount_));
        this.itemCount_ += 1;
      }
      // Re-apply shadows so a freshly added slot is usable immediately.
      for (let index = 0; index < this.itemCount_; index += 1) {
        const input = this.getInput(listCreateInputName(index));
        if (input && !input.connection?.targetBlock()) {
          input.connection?.setShadowState({
            type: "python_number",
            fields: { NUM: 0 },
          });
        }
      }
    },

    decompose(this: ListCreateBlock, workspace: Blockly.Workspace) {
      const container = workspace.newBlock(
        "python_list_create_mutator_container",
      );
      (container as Blockly.BlockSvg).initSvg();
      let connection = container.getInput("STACK")?.connection;

      for (let index = 0; index < this.itemCount_; index += 1) {
        const item = workspace.newBlock("python_list_create_mutator_item");
        (item as Blockly.BlockSvg).initSvg();
        if (!connection || !item.previousConnection || !item.nextConnection) {
          throw new Error("List create mutator blocks need stack connections.");
        }
        connection.connect(item.previousConnection);
        connection = item.nextConnection;
      }
      return container;
    },

    saveConnections(this: ListCreateBlock, container: Blockly.Block) {
      let item = container.getInputTargetBlock(
        "STACK",
      ) as ListCreateMutatorItem | null;
      let index = 0;
      while (item) {
        item.itemConnection_ = this.getInput(
          listCreateInputName(index),
        )?.connection?.targetConnection;
        item = item.nextConnection?.targetBlock() as ListCreateMutatorItem | null;
        index += 1;
      }
    },

    compose(this: ListCreateBlock, container: Blockly.Block) {
      const connections: Array<Blockly.Connection | null | undefined> = [];
      let item = container.getInputTargetBlock(
        "STACK",
      ) as ListCreateMutatorItem | null;
      while (item) {
        if (!item.isInsertionMarker()) {
          connections.push(item.itemConnection_);
        }
        item = item.nextConnection?.targetBlock() as ListCreateMutatorItem | null;
      }

      this.updateShape_(
        Math.max(LIST_CREATE_MIN_ITEMS, connections.length),
      );
      connections.forEach((connection, index) => {
        connection?.reconnect(this, listCreateInputName(index));
      });
    },
  },
  undefined,
  ["python_list_create_mutator_item"],
);

Blockly.Blocks["python_list_create"] = {
  init() {
    this.jsonInit({
      type: "python_list_create",
      message0: "list with %1",
      args0: [{ type: "input_value", name: listCreateInputName(0) }],
      output: null,
      colour: LIST_COLOUR,
      inputsInline: true,
      mutator: "list_create_mutator",
    });
    (this as ListCreateBlock).itemCount_ = 0;
    (this as ListCreateBlock).updateShape_(LIST_CREATE_MIN_ITEMS);
  },
};

Blockly.Blocks["python_list_get"] = {
  init() {
    this.appendValueInput("LIST");
    this.appendDummyInput("OP_ROW")
      .appendField("get")
      .appendField(new Blockly.FieldDropdown(LIST_GET_OPTIONS), "OP");
    this.appendValueInput("INDEX");

    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(LIST_COLOUR);

    setInputShadow(this, "INDEX", "python_number", { NUM: 0 });
  },
};

Blockly.Blocks["python_list_set"] = {
  init() {
    this.appendDummyInput("HEAD_ROW").appendField("list |");
    this.appendValueInput("LIST");
    this.appendDummyInput("OP_ROW")
      .appendField("set")
      .appendField(new Blockly.FieldDropdown(LIST_GET_OPTIONS), "OP");
    this.appendValueInput("INDEX");
    this.appendDummyInput().appendField("to");
    this.appendValueInput("VALUE");

    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(LIST_COLOUR);

    setInputShadow(this, "INDEX", "python_number", { NUM: 0 });
    setInputShadow(this, "VALUE", "python_number", { NUM: 0 });
  },
};

Blockly.Blocks["python_list_length"] = {
  init() {
    this.appendDummyInput().appendField("length of");
    this.appendValueInput("LIST");

    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(LIST_COLOUR);
  },
};

type ListMutateBlock = Blockly.Block & {
  __listMutateMode?: string;
  __listMutateUpdateShape?: () => void;
};

Blockly.Blocks["python_list_mutate"] = {
  init() {
    const mode = new Blockly.FieldDropdown(LIST_MUTATE_OPTIONS);
    this.appendDummyInput("HEAD_ROW").appendField("list |");
    this.appendValueInput("LIST");
    this.appendDummyInput("OP_ROW").appendField(mode, "OP");

    const state = { mode: "append" };
    // The extra slots live on their own rows after OP_ROW. `appendValueInput`
    // always starts a new row, so adding/removing them is a plain
    // append/removeInput pair — same approach as hubLight's COLOUR field.
    const updateShape = () => {
      const shape = LIST_MUTATE_SHAPE[state.mode] ?? LIST_MUTATE_SHAPE.append;
      const hasIndex = Boolean(this.getInput("INDEX"));
      const hasValue = Boolean(this.getInput("VALUE"));

      if (shape.index && !hasIndex) {
        this.appendValueInput("INDEX");
        setInputShadow(this, "INDEX", "python_number", { NUM: 0 });
      } else if (!shape.index && hasIndex) {
        this.removeInput("INDEX");
      }

      if (shape.value && !hasValue) {
        this.appendValueInput("VALUE");
        setInputShadow(this, "VALUE", "python_number", { NUM: 0 });
      } else if (!shape.value && hasValue) {
        this.removeInput("VALUE");
      }
    };

    mode.setValidator((value: string) => {
      state.mode = value;
      updateShape();
      return value;
    });

    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(LIST_COLOUR);

    (this as ListMutateBlock).__listMutateMode = state.mode;
    (this as ListMutateBlock).__listMutateUpdateShape = updateShape;
    updateShape();
  },

  saveExtraState(this: ListMutateBlock) {
    return { mode: this.__listMutateMode ?? "append" };
  },

  loadExtraState(this: ListMutateBlock, state: { mode?: string }) {
    const mode = state?.mode ?? "append";
    (this as ListMutateBlock).__listMutateMode = mode;
    (this as ListMutateBlock).__listMutateUpdateShape?.();
    this.getField("OP")?.setValue(mode);
  },
};

Blockly.Blocks["python_list_unpack"] = {
  init() {
    // Reference `pybricks_blockListUnpack.svg`: `list | unpack [list] to data`.
    this.appendDummyInput("HEAD_ROW")
      .appendField("list |")
      .appendField("unpack");
    this.appendValueInput("LIST");
    this.appendDummyInput().appendField("to data");

    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(LIST_COLOUR);
  },
};
// ---------------------------------------------------------------------------
// Range and random (Step v2b.2c.e.4)
//
// Reference SVGs:
//   `Lists/pybricks_blockRange_range.svg`       `range [3]`
//   `Lists/pybricks_blockRange_range_opts.svg`  `range from [0] to [3] with steps of [1]`
//   `Math/pybricks_blockRandInt.svg`            `random from [1] to [100]`
//
// Neither range SVG has a dropdown or a mutator gear — they are two distinct
// fixed shapes, so they ship as two separate blocks rather than one block with
// a toggle. `range` is Data green because it produces a sequence; `random
// from` is Math green because it produces a number.
// ---------------------------------------------------------------------------

Blockly.Blocks["python_range"] = {
  init() {
    this.appendDummyInput().appendField("range");
    this.appendValueInput("STOP");

    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(LIST_COLOUR);

    setInputShadow(this, "STOP", "python_number", { NUM: 3 });
  },
};

Blockly.Blocks["python_range_opts"] = {
  init() {
    this.appendDummyInput().appendField("range from");
    this.appendValueInput("START");
    this.appendDummyInput().appendField("to");
    this.appendValueInput("STOP");
    this.appendDummyInput().appendField("with steps of");
    this.appendValueInput("STEP");

    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(LIST_COLOUR);

    setInputShadow(this, "START", "python_number", { NUM: 0 });
    setInputShadow(this, "STOP", "python_number", { NUM: 3 });
    setInputShadow(this, "STEP", "python_number", { NUM: 1 });
  },
};

Blockly.Blocks["python_randint"] = {
  init() {
    this.appendDummyInput().appendField("random from");
    this.appendValueInput("A");
    this.appendDummyInput().appendField("to");
    this.appendValueInput("B");

    this.setInputsInline(true);
    this.setOutput(true, "Number");
    this.setColour("#59c059");

    setInputShadow(this, "A", "python_number", { NUM: 1 });
    setInputShadow(this, "B", "python_number", { NUM: 100 });
  },
};