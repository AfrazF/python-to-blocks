import * as Blockly from "blockly";

Blockly.Blocks["python_await"] = {
  init() {
    this.jsonInit({
      type: "python_await",
      message0: "await %1",
      args0: [{ type: "input_statement", name: "INNER" }],
      previousStatement: null,
      nextStatement: null,
      colour: "#9a72a2",
    });
  },
};
