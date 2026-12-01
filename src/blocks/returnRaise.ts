import * as Blockly from "blockly";

Blockly.Blocks["python_return"] = {
  init() {
    this.jsonInit({
      type: "python_return",
      message0: "return %1",
      args0: [{ type: "field_input", name: "VALUE", text: "" }],
      previousStatement: null,
      nextStatement: null,
      colour: "#ffab19",
    });
  },
};

Blockly.Blocks["python_raise"] = {
  init() {
    this.jsonInit({
      type: "python_raise",
      message0: "raise %1",
      args0: [{ type: "field_input", name: "VALUE", text: "" }],
      previousStatement: null,
      nextStatement: null,
      colour: "#ffab19",
    });
  },
};
