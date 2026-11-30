import * as Blockly from "blockly";
import { FieldMultilineInput } from "@blockly/field-multilineinput";

const COMMENT_WRAP_COLUMNS = 42;

function wrapCommentText(text: string): string[] {
  const wrapped: string[] = [];

  for (const sourceLine of text.split(/\r?\n/)) {
    const words = sourceLine.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      wrapped.push("");
      continue;
    }

    let line = "";
    for (let word of words) {
      if (word.length > COMMENT_WRAP_COLUMNS) {
        if (line) {
          wrapped.push(line);
          line = "";
        }
        while (word.length > COMMENT_WRAP_COLUMNS) {
          wrapped.push(word.slice(0, COMMENT_WRAP_COLUMNS));
          word = word.slice(COMMENT_WRAP_COLUMNS);
        }
      }

      if (!line) {
        line = word;
      } else if (line.length + word.length + 1 > COMMENT_WRAP_COLUMNS) {
        wrapped.push(line);
        line = word;
      } else {
        line += ` ${word}`;
      }
    }
    if (line) {
      wrapped.push(line);
    }
  }

  return wrapped;
}

class WrappedCommentField extends FieldMultilineInput {
  protected override getDisplayText_(): string {
    const text = this.getText();
    if (!text) {
      return Blockly.Field.NBSP;
    }

    const displayText = wrapCommentText(text)
      .map((line) => line.replace(/\s/g, Blockly.Field.NBSP))
      .join("\n");
    return this.getSourceBlock()?.RTL ? `${displayText}\u200f` : displayText;
  }
}

Blockly.Blocks["pybricks_comment"] = {
  init() {
    this.appendDummyInput("COMMENT_ROW").appendField(
      new WrappedCommentField(""),
      "TEXT",
    );
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour("#bfbfbf");
    this.setColourSecondary?.("#8f8f8f");
    this.setColourTertiary?.("#8f8f8f");
  },
};
