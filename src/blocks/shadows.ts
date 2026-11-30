import * as Blockly from "blockly";

export function numberUnitShadow(
  unit: string,
  value: number | string = 0,
): Blockly.serialization.blocks.State {
  return {
    type: "pybricks_number_unit",
    fields: { NUM: value },
    extraState: { unit },
  };
}

export function setNumberUnitShadow(
  block: Blockly.Block,
  inputName: string,
  unit: string,
  value: number | string = 0,
): void {
  block
    .getInput(inputName)
    ?.connection?.setShadowState(numberUnitShadow(unit, value));
}

export function updateNumberUnitShadow(
  block: Blockly.Block,
  inputName: string,
  unit: string,
): void {
  const connection = block.getInput(inputName)?.connection;
  if (!connection) {
    return;
  }

  const state = connection.getShadowState(true);
  const number =
    state?.type === "pybricks_number_unit" &&
    typeof state.fields?.NUM === "number" ||
    state?.type === "pybricks_number_unit" &&
    typeof state.fields?.NUM === "string"
      ? state.fields.NUM
      : 0;
  connection.setShadowState(numberUnitShadow(unit, number));
}
