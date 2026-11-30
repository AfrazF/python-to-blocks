import * as Blockly from "blockly";
import { FieldPillDropdown } from "../fields/FieldPillDropdown";
import { setNumberUnitShadow } from "./shadows";

const thenOptions: [string, string][] = [
  ["hold", "hold"],
  ["coast", "coast"],
  ["brake", "brake"],
];

const motorPlaceholder: [string, string][] = [
  ["left", "left"],
  ["right", "right"],
];

/**
 * Shared extra-state plumbing for the motor command blocks.
 *
 * The MOTOR field is a pill dropdown whose options are the motors resolved for
 * the current file. Parsed blocks get them from the walker's `extraState`; a
 * block dragged from the toolbox gets them from the BLOCK_CREATE listener in
 * `main.ts`. Until then the placeholder left/right pair keeps the block valid.
 */
function motorExtraState(block: Blockly.Block): {
  saveExtraState: () => { motors: string[] };
  loadExtraState: (state: { motors?: string[] }) => void;
} {
  return {
    saveExtraState() {
      const self = block as Blockly.Block & { motors?: string[] };
      return { motors: self.motors || [] };
    },
    loadExtraState(state: { motors?: string[] }) {
      const self = block as Blockly.Block & { motors?: string[] };
      self.motors = state.motors || [];
      const options: [string, string][] =
        self.motors.length > 0
          ? self.motors.map((motor) => [motor, motor])
          : motorPlaceholder;
      (self.getField("MOTOR") as FieldPillDropdown | null)?.setOptions(
        options,
      );
    },
  };
}

const runModeOptions: [string, string][] = [
  ["towards", "towards"],
  ["by", "by"],
  ["to end stop", "to end stop"],
];

type MotorValueInput = "VALUE" | "DUTY";
type MotorRunBlock = Blockly.Block & {
  activeValueInput?: MotorValueInput;
  lastMode?: string;
  slotValues?: Partial<Record<MotorValueInput, number | string>>;
  updateModeShape?: () => void;
};

function getShadowNumber(
  connection: Blockly.Connection | null | undefined,
  fallback: number,
): number | string {
  const value = connection?.getShadowState(true)?.fields?.NUM;
  return typeof value === "number" || typeof value === "string"
    ? value
    : fallback;
}

function addMotorValueInput(
  block: Blockly.Block,
  inputName: MotorValueInput,
  value: number | string,
): void {
  if (inputName === "DUTY") {
    block
      .appendDummyInput("MODE_VALUE_LABEL")
      .appendField("with power limit");
  }
  block.appendValueInput(inputName);
  block.moveInputBefore(inputName, "THEN_ROW");
  if (inputName === "DUTY") {
    block.moveInputBefore("MODE_VALUE_LABEL", inputName);
  }
  setNumberUnitShadow(
    block,
    inputName,
    inputName === "DUTY" ? "%" : "°",
    value,
  );
}

function updateMotorRunMode(block: MotorRunBlock): void {
  const mode = block.getFieldValue("MODE");
  const desiredInput: MotorValueInput =
    mode === "to end stop" ? "DUTY" : "VALUE";
  if (desiredInput === block.activeValueInput) {
    return;
  }

  const currentInput = block.activeValueInput;
  if (currentInput) {
    const connection = block.getInput(currentInput)?.connection;
    block.slotValues ??= {};
    block.slotValues[currentInput] = getShadowNumber(
      connection,
      currentInput === "DUTY" ? 50 : 0,
    );
    const connectedBlock = connection?.targetBlock();
    if (connectedBlock && !connectedBlock.isShadow()) {
      connectedBlock.dispose(false);
    }
    block.removeInput(currentInput, true);
    block.removeInput("MODE_VALUE_LABEL", true);
  }

  const fallback = desiredInput === "DUTY" ? 50 : 0;
  addMotorValueInput(
    block,
    desiredInput,
    block.slotValues?.[desiredInput] ?? fallback,
  );
  block.activeValueInput = desiredInput;
  block.lastMode = mode;
  (block as Blockly.BlockSvg).render?.();
}

Blockly.Blocks["pybricks_motor_run"] = {
  init() {
    this.appendDummyInput("MOTOR_ROW")
      .appendField("motor |")
      .appendField(new FieldPillDropdown(motorPlaceholder), "MOTOR")
      .appendField("run at");
    this.appendValueInput("SPEED");
    this.appendDummyInput("MODE_ROW").appendField(
      new Blockly.FieldDropdown(runModeOptions),
      "MODE",
    );
    this.appendValueInput("VALUE");
    this.appendDummyInput("THEN_ROW")
      .appendField("then")
      .appendField(new FieldPillDropdown(thenOptions), "THEN");

    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour("#4c97ff");
    setNumberUnitShadow(this, "SPEED", "°/s");
    setNumberUnitShadow(this, "VALUE", "°");
    Object.assign(this, motorExtraState(this));

    const self = this as MotorRunBlock;
    self.activeValueInput = "VALUE";
    self.lastMode = "towards";
    self.updateModeShape = () => updateMotorRunMode(self);
    this.setOnChange(self.updateModeShape);
  },
};

Blockly.Blocks["pybricks_motor_reset_angle"] = {
  init() {
    this.appendDummyInput("MOTOR_ROW")
      .appendField("motor |")
      .appendField(new FieldPillDropdown(motorPlaceholder), "MOTOR")
      .appendField("reset angle to");
    this.appendValueInput("VALUE");

    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour("#4c97ff");
    setNumberUnitShadow(this, "VALUE", "°");
    Object.assign(this, motorExtraState(this));
  },
};

Blockly.Blocks["pybricks_motor_stop"] = {
  init() {
    this.appendDummyInput("MOTOR_ROW")
      .appendField("motor |")
      .appendField(new FieldPillDropdown(motorPlaceholder), "MOTOR")
      .appendField("stop")
      .appendField(
        new FieldPillDropdown([
          ["coast", "coast"],
          ["brake", "brake"],
          ["hold", "hold"],
        ]),
        "MODE",
      );

    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour("#4c97ff");
    Object.assign(this, motorExtraState(this));
  },
};
