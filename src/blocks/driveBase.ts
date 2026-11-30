import * as Blockly from "blockly";
import { FieldPillDropdown } from "../fields/FieldPillDropdown";
import {
  setNumberUnitShadow,
  updateNumberUnitShadow,
} from "./shadows";

const thenOptions: [string, string][] = [
  ["hold", "hold"],
  ["coast", "coast"],
  ["brake", "brake"],
];

const driveBasePlaceholder: [string, string][] = [["drive", "drive"]];

const configureOptions: [string, string][] = [
  ["drive speed", "drive speed"],
  ["drive acceleration", "drive acceleration"],
  ["turn speed", "turn speed"],
  ["turn acceleration", "turn acceleration"],
];

export const configureUnits: Record<string, string> = {
  "drive speed": "mm/s",
  "drive acceleration": "mm/s²",
  "turn speed": "°/s",
  "turn acceleration": "°/s²",
};

type DriveMoveBlock = Blockly.Block & {
  drivebases?: string[];
  lastMode?: string;
  updateModeShape?: () => void;
};

/**
 * Shared extra-state plumbing for the drive base command blocks.
 *
 * The DRIVEBASE field is a pill dropdown whose options are the drive bases
 * resolved for the current file. Parsed blocks get them from the walker's
 * `extraState`; a block dragged from the toolbox gets them from the
 * BLOCK_CREATE listener in `main.ts`. Until then the placeholder `drive` keeps
 * the block valid.
 */
function driveBaseExtraState(block: Blockly.Block): {
  saveExtraState: () => { drivebases: string[] };
  loadExtraState: (state: { drivebases?: string[] }) => void;
} {
  return {
    saveExtraState() {
      const self = block as DriveMoveBlock;
      return { drivebases: self.drivebases || [] };
    },
    loadExtraState(state: { drivebases?: string[] }) {
      const self = block as DriveMoveBlock;
      self.drivebases = state.drivebases || [];
      const options: [string, string][] =
        self.drivebases.length > 0
          ? self.drivebases.map((name) => [name, name])
          : driveBasePlaceholder;
      (self.getField("DRIVEBASE") as FieldPillDropdown | null)?.setOptions(
        options,
      );
    },
  };
}

const turnModeOptions: [string, string][] = [
  ["by", "by"],
  ["to", "to"],
];

function appendDriveMovePrefix(
  block: Blockly.Block,
  mode: string,
  driveBase: string,
  turnMode: string | undefined,
): void {
  const driveBaseField = new FieldPillDropdown(driveBasePlaceholder);
  const modeField = new Blockly.FieldDropdown([
    ["straight", "straight"],
    ["turn", "turn"],
  ]);
  const row = block
    .appendDummyInput("DRIVE_ROW")
    .appendField("drive base |")
    .appendField(driveBaseField, "DRIVEBASE")
    .appendField("drive")
    .appendField(modeField, "MODE");

  const self = block as DriveMoveBlock;
  if (self.drivebases?.length) {
    driveBaseField.setOptions(
      self.drivebases.map((name): [string, string] => [name, name]),
    );
  }
  if (driveBase) driveBaseField.setValue(driveBase);
  modeField.setValue(mode);

  if (mode === "turn") {
    const turnModeField = new Blockly.FieldDropdown(turnModeOptions);
    row.appendField(turnModeField, "TURN_MODE");
    turnModeField.setValue(turnMode ?? "by");
  } else {
    row.appendField("for");
  }
}

Blockly.Blocks["pybricks_drive_move"] = {
  init() {
    appendDriveMovePrefix(this, "straight", "drive", undefined);
    this.appendValueInput("AMOUNT");
    this.appendDummyInput("THEN_ROW")
      .appendField("then")
      .appendField(new FieldPillDropdown(thenOptions), "THEN");

    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour("#4c97ff");
    setNumberUnitShadow(this, "AMOUNT", "mm");
    Object.assign(this, driveBaseExtraState(this));

    const self = this as DriveMoveBlock;
    self.lastMode = "straight";
    self.updateModeShape = () => {
      const mode = self.getFieldValue("MODE");
      if (mode === self.lastMode) {
        return;
      }

      const driveBase = self.getFieldValue("DRIVEBASE");
      const turnMode = self.getFieldValue("TURN_MODE");
      self.lastMode = mode;
      self.removeInput("DRIVE_ROW", true);
      appendDriveMovePrefix(self, mode, driveBase, turnMode);
      self.moveInputBefore("DRIVE_ROW", "AMOUNT");
      updateNumberUnitShadow(
        self,
        "AMOUNT",
        mode === "turn" ? "°" : "mm",
      );
      (self as Blockly.BlockSvg).render?.();
    };
    this.setOnChange(self.updateModeShape);
  },
};

Blockly.Blocks["pybricks_drive_reset"] = {
  init() {
    this.appendDummyInput("DRIVE_ROW")
      .appendField("drive base |")
      .appendField(new FieldPillDropdown(driveBasePlaceholder), "DRIVEBASE")
      .appendField("reset distance");
    this.appendValueInput("DISTANCE");
    this.appendDummyInput("ANGLE_LABEL").appendField("angle");
    this.appendValueInput("ANGLE");

    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour("#4c97ff");
    setNumberUnitShadow(this, "DISTANCE", "mm");
    setNumberUnitShadow(this, "ANGLE", "°");
    Object.assign(this, driveBaseExtraState(this));
  },
};

Blockly.Blocks["pybricks_drive_use_gyro"] = {
  init() {
    this.appendDummyInput("DRIVE_ROW")
      .appendField("drive base |")
      .appendField(new FieldPillDropdown(driveBasePlaceholder), "DRIVEBASE")
      .appendField("use")
      .appendField(
        new FieldPillDropdown([
          ["gyro", "gyro"],
          ["no gyro", "no gyro"],
        ]),
        "VALUE",
      );

    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour("#4c97ff");
    Object.assign(this, driveBaseExtraState(this));
  },
};

type DriveConfigureBlock = Blockly.Block & {
  lastWhat?: string;
  updateConfigureUnit?: () => void;
};

Blockly.Blocks["pybricks_drive_configure"] = {
  init() {
    this.appendDummyInput("DRIVE_ROW")
      .appendField("drive base |")
      .appendField(new FieldPillDropdown(driveBasePlaceholder), "DRIVEBASE")
      .appendField("configure")
      .appendField(new Blockly.FieldDropdown(configureOptions), "WHAT");
    this.appendValueInput("VALUE");

    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour("#4c97ff");
    setNumberUnitShadow(this, "VALUE", "mm/s");
    Object.assign(this, driveBaseExtraState(this));

    const self = this as DriveConfigureBlock;
    self.lastWhat = "drive speed";
    self.updateConfigureUnit = () => {
      const what = self.getFieldValue("WHAT");
      if (what === self.lastWhat) {
        return;
      }
      self.lastWhat = what;
      const unit = configureUnits[what];
      if (unit) {
        updateNumberUnitShadow(self, "VALUE", unit);
      }
    };
    this.setOnChange(self.updateConfigureUnit);
  },
};
