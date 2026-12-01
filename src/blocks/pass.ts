import * as Blockly from "blockly";

Blockly.Blocks["python_pass"] = {
  init() {
    this.jsonInit({
      type: "python_pass",
      message0: "pass",
      previousStatement: null,
      nextStatement: null,
      colour: "#9ca3af",
    });
  },
};
