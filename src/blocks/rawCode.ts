import * as Blockly from "blockly";

Blockly.Blocks["python_raw_code"] = {
  init() {
    this.jsonInit({
      type: "python_raw_code",
      message0: "%1",
      args0: [{ type: "field_input", name: "CODE", text: "" }],
      previousStatement: null,
      nextStatement: null,
      colour: "#6b7280",
    });
  },
};
