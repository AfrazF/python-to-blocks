import * as Blockly from "blockly";

Blockly.Blocks["python_setup"] = {
  init() {
    this.jsonInit({
      type: "python_setup",
      message0: "set up",
      nextStatement: null,
      colour: "#ffbf00",
    });
  },
};
