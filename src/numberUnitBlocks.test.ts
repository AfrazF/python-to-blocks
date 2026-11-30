import * as Blockly from "blockly";
import { expect, it } from "vitest";
import "./blocks/driveBase";
import "./blocks/motor";
import "./blocks/reporters";
import "./blocks/variable";
import "./blocks/wait";

type UpdatableBlock = Blockly.Block & {
  updateConfigureUnit?: () => void;
  updateModeShape?: () => void;
};

function expectUnitShadow(
  block: Blockly.Block,
  inputName: string,
  unit: string,
  value: number,
): void {
  expect(block.getInput(inputName)?.connection?.getShadowState()).toMatchObject(
    {
      type: "pybricks_number_unit",
      fields: { NUM: value },
      extraState: { unit },
    },
  );
}

it("creates unit-aware inputs with their defaults and updates their units", () => {
  const workspace = new Blockly.Workspace();
  const wait = workspace.newBlock("pybricks_wait");
  expect(wait.getInput("TIME")?.connection?.type).toBe(
    Blockly.ConnectionType.INPUT_VALUE,
  );
  expectUnitShadow(wait, "TIME", "ms", 0);

  const move = workspace.newBlock("pybricks_drive_move") as UpdatableBlock;
  expectUnitShadow(move, "AMOUNT", "mm", 0);
  move.setFieldValue("turn", "MODE");
  move.updateModeShape?.();
  expect(move.getField("TURN_MODE")).not.toBeNull();
  expectUnitShadow(move, "AMOUNT", "°", 0);

  const reset = workspace.newBlock("pybricks_drive_reset");
  expectUnitShadow(reset, "DISTANCE", "mm", 0);
  expectUnitShadow(reset, "ANGLE", "°", 0);

  const configure = workspace.newBlock(
    "pybricks_drive_configure",
  ) as UpdatableBlock;
  expectUnitShadow(configure, "VALUE", "mm/s", 0);
  configure.setFieldValue("turn acceleration", "WHAT");
  configure.updateConfigureUnit?.();
  expectUnitShadow(configure, "VALUE", "°/s²", 0);

  const motorRun = workspace.newBlock("pybricks_motor_run") as UpdatableBlock;
  expectUnitShadow(motorRun, "SPEED", "°/s", 0);
  expectUnitShadow(motorRun, "VALUE", "°", 0);
  motorRun.setFieldValue("to end stop", "MODE");
  motorRun.updateModeShape?.();
  expect(motorRun.getInput("VALUE")).toBeNull();
  expectUnitShadow(motorRun, "DUTY", "%", 50);
  motorRun.setFieldValue("by", "MODE");
  motorRun.updateModeShape?.();
  expect(motorRun.getInput("DUTY")).toBeNull();
  expectUnitShadow(motorRun, "VALUE", "°", 0);

  const resetAngle = workspace.newBlock("pybricks_motor_reset_angle");
  expectUnitShadow(resetAngle, "VALUE", "°", 0);
  workspace.dispose();
});

it("computes a unit shadow's colour from its parent block", () => {
  const workspace = new Blockly.Workspace();
  const wait = workspace.newBlock("pybricks_wait");
  const unitNumber = wait.getInputTargetBlock("TIME") as
    | (Blockly.Block & { onchange?: () => void })
    | null;

  expect(unitNumber?.getParent()).toBe(wait);
  unitNumber?.onchange?.();
  expect(unitNumber?.getColour()).toBe(wait.getColour());

  workspace.dispose();
});

it("restores a unit shadow after a reporter is disconnected", () => {
  const workspace = new Blockly.Workspace();
  const wait = workspace.newBlock("pybricks_wait");
  const connection = wait.getInput("TIME")?.connection;
  const reporter = workspace.newBlock("pybricks_var_reporter");
  reporter.outputConnection?.connect(connection!);

  expect(connection?.targetBlock()).toBe(reporter);
  reporter.outputConnection?.disconnect();
  expect(connection?.targetBlock()?.isShadow()).toBe(true);
  expectUnitShadow(wait, "TIME", "ms", 0);
  workspace.dispose();
});

it("keeps the plain number reporter numeric and centers its field", () => {
  const workspace = new Blockly.Workspace();
  const number = workspace.newBlock("pybricks_number");
  const field = number.getField("NUM");
  field?.setValue("56");

  expect(field?.getValue()).toBe(56);
  field?.setValue("not-a-number");
  expect(field?.getValue()).toBe(56);
  workspace.dispose();
});

it("keeps unit reporter fields numeric and restores their unit label", () => {
  const workspace = new Blockly.Workspace();
  const number = workspace.newBlock("pybricks_number_unit");
  number.loadExtraState?.({ unit: "mm" });
  const field = number.getField("NUM");

  expect(number.getFieldValue("UNIT")).toBe("mm");
  expect(field?.getValue()).toBe(0);
  field?.setValue("56");
  expect(field?.getValue()).toBe(56);
  field?.setValue("not-a-number");
  expect(field?.getValue()).toBe(56);

  workspace.dispose();
});
