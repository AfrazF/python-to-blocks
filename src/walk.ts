import * as Blockly from "blockly";
import { parser } from "@lezer/python";
import type { ResolvedTable } from "./resolve";
import { FieldWhiteInPill } from "./fields/FieldWhiteInPill";
import { COLOUR_MAP } from "./fields/colourUtils";
import { configureUnits } from "./blocks/driveBase";

// Re-exported so tests can parse fixtures without importing @lezer directly.
export { parser };

type ParseNode = ReturnType<typeof parser.parse>["topNode"];

/** One argument of a call, with the source range it came from. */
type Argument = { text: string; start: number; end: number };

/** One comment, with the source range it came from. */
type CommentSpan = { text: string; from: number; to: number };

/**
 * A block that has not been built yet. `collectBlocks` produces these, then
 * `materialize` turns them into real Blockly blocks. Splitting the walk from
 * the rendering lets every block remember the source range it came from.
 */
export interface BlockDescriptor {
  type: string;
  fields?: Record<string, string>;
  inputs?: Record<string, BlockDescriptor[]>;
  extraState?: any;
  sourceStart: number;
  sourceEnd: number;
  /** Whole-statement range, used as a fallback for import blocks. */
  statementStart?: number;
  statementEnd?: number;
  commentText?: string;
  /** Source range of the comment text, set whenever `commentText` is set. */
  commentSourceStart?: number;
  commentSourceEnd?: number;
  taskCount?: number;
}

/** The block that owns a body: it receives the body's docstring. */
type ParentBlockInfo = {
  topLevel: boolean;
  block?: BlockDescriptor;
};

/** A block that remembers where in the Python file it came from. */
type BlockWithSourceRange = Blockly.Block & {
  sourceStart: number;
  sourceEnd: number;
  statementStart?: number;
  statementEnd?: number;
  commentSourceStart?: number;
  commentSourceEnd?: number;
};

/** What one body contains: statements to chain, plus functions to float. */
type CollectedBody = {
  statements: BlockDescriptor[];
  functions: BlockDescriptor[];
};

const DEFAULT_WHEEL_DIAMETER_MM = "56";
const DEFAULT_AXLE_TRACK_MM = "112";
const ROOT_BLOCK_MARGIN_PX = 40;
const ROOT_BLOCK_STACK_GAP_PX = 32;

function getParameters(source: string, parameterList: ParseNode): string {
  const parameters: string[] = [];
  const cursor = parameterList.cursor();
  let parameterStart: number | undefined;
  let parameterEnd: number | undefined;

  const saveParameter = () => {
    if (parameterStart !== undefined && parameterEnd !== undefined) {
      parameters.push(
        source
          .slice(parameterStart, parameterEnd)
          .trim()
          .replace(/\s*=\s*/g, "="),
      );
    }
    parameterStart = undefined;
    parameterEnd = undefined;
  };

  if (cursor.firstChild()) {
    do {
      if (cursor.name === "(" || cursor.name === ")") {
        continue;
      }
      if (cursor.name === ",") {
        saveParameter();
        continue;
      }
      parameterStart ??= cursor.node.from;
      parameterEnd = cursor.node.to;
    } while (cursor.nextSibling());
  }
  saveParameter();

  return parameters.join(", ");
}

function rawDescriptor(source: string, node: ParseNode): BlockDescriptor {
  return {
    type: "pybricks_raw_code",
    fields: { CODE: source.slice(node.from, node.to) },
    sourceStart: node.from,
    sourceEnd: node.to,
  };
}

/**
 * Logic and Math reporter walker stubs (Step v2b.2c.e.1).
 *
 * The blocks are registered and available from the toolbox; wiring these into
 * `collectExpression` is v2b.4 work. Returning `undefined` keeps the descriptors
 * out of the collected body without changing current fixture output.
 */
export function collectPythonLogicCompare(
  source: string,
  expression: ParseNode,
  resolved: ResolvedTable,
): BlockDescriptor | undefined {
  void source;
  void expression;
  void resolved;
  return undefined;
}

export function collectPythonMathArithmetic(
  source: string,
  expression: ParseNode,
  resolved: ResolvedTable,
): BlockDescriptor | undefined {
  void source;
  void expression;
  void resolved;
  return undefined;
}

/**
 * Builds the reporter descriptor for a variable's right-hand side.
 *
 * Only literals get a reporter block: numbers become `pybricks_number`,
 * strings `pybricks_string`, and `True`/`False` `pybricks_boolean`. Anything
 * else returns `undefined` so the caller falls back to raw code — the Python
 * text is preserved, never dropped.
 */
function collectValueReporter(
  text: string,
  node: ParseNode,
): BlockDescriptor | undefined {
  const trimmed = text.trim();

  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return {
      type: "pybricks_number",
      fields: { NUM: trimmed },
      sourceStart: node.from,
      sourceEnd: node.to,
    };
  }

  if (/^["'].*["']$/s.test(trimmed)) {
    return {
      type: "pybricks_string",
      fields: { TEXT: trimmed.slice(1, -1) },
      sourceStart: node.from,
      sourceEnd: node.to,
    };
  }

  if (trimmed === "True" || trimmed === "False") {
    return {
      type: "pybricks_boolean",
      fields: { BOOL: trimmed === "True" ? "TRUE" : "FALSE" },
      sourceStart: node.from,
      sourceEnd: node.to,
    };
  }

  return undefined;
}

function collectVariableBlock(
  source: string,
  node: ParseNode,
  topLevel: boolean,
  resolved: ResolvedTable,
): BlockDescriptor | undefined {
  const cursor = node.cursor();
  let variableName: ParseNode | undefined;
  let value: ParseNode | undefined;
  let isRightHandSide = false;
  let targetCount = 0;

  if (cursor.firstChild()) {
    do {
      if (!isRightHandSide) {
        if (cursor.name === "VariableName") {
          targetCount += 1;
          variableName ??= cursor.node;
        } else if (cursor.name === "AssignOp") {
          isRightHandSide = true;
        }
        continue;
      }

      value = cursor.node;
      break;
    } while (cursor.nextSibling());
  }

  // Tuple unpacking (`index, attach_main = pick(...)`) has more than one
  // target before the AssignOp. It needs a mutator-bearing block, which is
  // Step 38.5 — fall back to raw until then.
  if (!variableName || !value || targetCount !== 1) {
    return undefined;
  }

  const name = source.slice(variableName.from, variableName.to);
  const valueDescriptor = collectValueReporter(
    source.slice(value.from, value.to),
    value,
  );
  if (!valueDescriptor) {
    // Only literals have a reporter block. Calls, identifiers, arithmetic and
    // lists fall back to raw so the Python text is preserved rather than
    // replaced by a placeholder shadow.
    return undefined;
  }

  const descriptor: BlockDescriptor = {
    type: topLevel ? "pybricks_var_declare" : "pybricks_var_set",
    fields: { NAME: name },
    inputs: { VALUE: [valueDescriptor] },
    sourceStart: node.from,
    sourceEnd: node.to,
  };

  // `var_set` selects an existing variable, so its NAME pill lists every
  // variable in the file. `var_declare` creates a name and has no dropdown.
  //
  // The assigned name is always included: function-local names (`i` in
  // `pick()`) are not in the resolved table, and `FieldDropdown.setOptions`
  // rejects a value that is not among the options — the block would silently
  // display the first variable in the list instead of the one it assigns.
  if (!topLevel) {
    const variables = Object.entries(resolved)
      .filter(([, entry]) => entry.kind === "variable")
      .map(([variable]) => variable);
    if (!variables.includes(name)) {
      variables.push(name);
    }
    descriptor.extraState = { variables };
  }

  return descriptor;
}

function collectHardwareBlock(
  source: string,
  node: ParseNode,
  resolved: ResolvedTable,
): BlockDescriptor | undefined {
  const assignmentCursor = node.cursor();
  let targetName: ParseNode | undefined;
  let rightHandSide: ParseNode | undefined;
  let afterAssignment = false;

  if (assignmentCursor.firstChild()) {
    do {
      if (assignmentCursor.name === "AssignOp") {
        afterAssignment = true;
        continue;
      }
      if (!afterAssignment) {
        if (assignmentCursor.name === "VariableName" && !targetName) {
          targetName = assignmentCursor.node;
        }
        continue;
      }
      rightHandSide = assignmentCursor.node;
      break;
    } while (assignmentCursor.nextSibling());
  }

  if (!targetName || rightHandSide?.type.name !== "CallExpression") {
    return undefined;
  }

  const call = readCallExpression(rightHandSide);
  if (!call || call.callee.type.name !== "VariableName") {
    return undefined;
  }

  const target = source.slice(targetName.from, targetName.to);
  const constructor = source.slice(call.callee.from, call.callee.to);
  const positional = getCallArgumentValues(
    source,
    call.argumentList,
  ).positional;
  let type: string;
  let fields: Record<string, string>;
  let driveBaseArguments: Argument[] | undefined;

  if (constructor === "PrimeHub") {
    type = "pybricks_hub";
    fields = { NAME: target };
  } else if (constructor === "Motor") {
    type = "pybricks_motor_setup";
    fields = {
      NAME: target,
      PORT: positional[0]?.text.replace(/^Port\./, "") ?? "A",
      DIRECTION:
        positional[1]?.text.replace(/^Direction\./, "").toLowerCase() ??
        "clockwise",
    };
  } else if (constructor === "DriveBase") {
    type = "pybricks_drivebase_setup";
    fields = { NAME: target };
    driveBaseArguments = positional;
  } else {
    return undefined;
  }

  const descriptor: BlockDescriptor = {
    type,
    fields,
    sourceStart: node.from,
    sourceEnd: node.to,
  };

  if (driveBaseArguments) {
    const motors = Object.entries(resolved)
      .filter(([, entry]) => entry.objectKind === "Motor")
      .map(([name]) => name);
    descriptor.extraState = { motors };
    descriptor.fields = {
      ...descriptor.fields,
      LEFT: driveBaseArguments[0]?.text || "left",
      RIGHT: driveBaseArguments[1]?.text || "right",
      WHEEL: resolveNumericArgument(
        source,
        driveBaseArguments[2],
        DEFAULT_WHEEL_DIAMETER_MM,
      ),
      TRACK: resolveNumericArgument(
        source,
        driveBaseArguments[3],
        DEFAULT_AXLE_TRACK_MM,
      ),
    };
  }
  return descriptor;
}

function resolveNumericArgument(
  source: string,
  argument: Argument | undefined,
  fallback: string,
): string {
  if (!argument) {
    return fallback;
  }
  if (argument.text.trim() !== "" && Number.isFinite(Number(argument.text))) {
    return argument.text;
  }

  const rootCursor = parser.parse(source).topNode.cursor();
  if (!rootCursor.firstChild()) {
    return fallback;
  }

  do {
    if (rootCursor.name !== "AssignStatement") {
      continue;
    }

    const assignmentCursor = rootCursor.node.cursor();
    let variableName: string | undefined;
    let rightHandSide: ParseNode | undefined;
    let afterAssignment = false;
    if (assignmentCursor.firstChild()) {
      do {
        if (assignmentCursor.name === "AssignOp") {
          afterAssignment = true;
          continue;
        }
        if (!afterAssignment) {
          if (assignmentCursor.name === "VariableName" && !variableName) {
            variableName = source.slice(
              assignmentCursor.node.from,
              assignmentCursor.node.to,
            );
          }
          continue;
        }
        rightHandSide = assignmentCursor.node;
        break;
      } while (assignmentCursor.nextSibling());
    }

    if (
      variableName === argument.text.trim() &&
      rightHandSide?.type.name === "Number"
    ) {
      return source.slice(rightHandSide.from, rightHandSide.to);
    }
  } while (rootCursor.nextSibling());

  return fallback;
}

function getCallArguments(source: string, argumentList: ParseNode): string {
  const cursor = argumentList.cursor();
  let openingParenEnd: number | undefined;
  let closingParenStart: number | undefined;

  if (cursor.firstChild()) {
    do {
      if (cursor.name === "(" && openingParenEnd === undefined) {
        openingParenEnd = cursor.node.to;
      }
      if (cursor.name === ")") {
        closingParenStart = cursor.node.from;
      }
    } while (cursor.nextSibling());
  }

  if (openingParenEnd === undefined || closingParenStart === undefined) {
    return "";
  }
  return source.slice(openingParenEnd, closingParenStart);
}

function getCallArgumentValues(
  source: string,
  argumentList: ParseNode,
): { positional: Argument[]; keywords: Record<string, Argument> } {
  const positional: Argument[] = [];
  const keywords: Record<string, Argument> = {};
  const cursor = argumentList.cursor();
  let argumentNodes: ParseNode[] = [];

  const saveArgument = () => {
    if (argumentNodes.length === 0) {
      return;
    }

    const assignment = argumentNodes.find(
      (argumentNode) => argumentNode.name === "AssignOp",
    );
    const start = argumentNodes[0].from;
    const end = argumentNodes.at(-1)!.to;
    if (assignment) {
      const keywordNode = argumentNodes.find(
        (argumentNode) => argumentNode.name === "VariableName",
      );
      if (keywordNode) {
        const keyword = source.slice(keywordNode.from, keywordNode.to);
        const rawValue = source.slice(assignment.to, end);
        const leadingSpace = rawValue.length - rawValue.trimStart().length;
        keywords[keyword] = {
          text: rawValue.trim(),
          start: assignment.to + leadingSpace,
          end,
        };
      }
    } else {
      positional.push({ text: source.slice(start, end).trim(), start, end });
    }
    argumentNodes = [];
  };

  if (cursor.firstChild()) {
    do {
      if (
        cursor.name === "(" ||
        cursor.name === ")" ||
        cursor.name === "Comment"
      ) {
        continue;
      }
      if (cursor.name === ",") {
        saveArgument();
      } else {
        argumentNodes.push(cursor.node);
      }
    } while (cursor.nextSibling());
  }
  saveArgument();

  return { positional, keywords };
}

function getCallArgumentNodes(argumentList: ParseNode): ParseNode[] {
  const positional: ParseNode[] = [];
  const cursor = argumentList.cursor();
  let argumentNodes: ParseNode[] = [];

  const saveArgument = () => {
    if (
      argumentNodes.length > 0 &&
      !argumentNodes.some((argumentNode) => argumentNode.name === "AssignOp")
    ) {
      positional.push(argumentNodes[0]);
    }
    argumentNodes = [];
  };

  if (cursor.firstChild()) {
    do {
      if (
        cursor.name === "(" ||
        cursor.name === ")" ||
        cursor.name === "Comment"
      ) {
        continue;
      }
      if (cursor.name === ",") {
        saveArgument();
      } else {
        argumentNodes.push(cursor.node);
      }
    } while (cursor.nextSibling());
  }
  saveArgument();
  return positional;
}

function collectNumericUnitReporter(
  argument: Argument,
  resolved: ResolvedTable,
  unit: string,
): BlockDescriptor | undefined {
  const text = argument.text.trim();
  const range = {
    sourceStart: argument.start,
    sourceEnd: argument.end,
  };

  if (/^-?\d+(\.\d+)?$/.test(text)) {
    return {
      type: "pybricks_number_unit",
      fields: { NUM: text },
      extraState: { unit },
      ...range,
    };
  }

  const entry = resolved[text];
  if (entry && (entry.kind === "variable" || entry.objectKind)) {
    return {
      type: "pybricks_var_reporter",
      fields: { NAME: text },
      ...range,
    };
  }

  return undefined;
}

function applyNumericUnitArgument(
  descriptor: BlockDescriptor,
  inputName: string,
  argument: Argument | undefined,
  resolved: ResolvedTable,
  unit: string,
): boolean {
  if (!argument) {
    return true;
  }
  const reporter = collectNumericUnitReporter(argument, resolved, unit);
  if (!reporter) {
    return false;
  }
  descriptor.inputs ??= {};
  descriptor.inputs[inputName] = [reporter];
  return true;
}

function getFunctionResolvedTable(
  source: string,
  parameterList: ParseNode,
  resolved: ResolvedTable,
): ResolvedTable {
  const cursor = parameterList.cursor();
  let expectingParameterName = true;
  let scopedResolved: ResolvedTable | undefined;

  if (cursor.firstChild()) {
    do {
      if (cursor.name === "(" || cursor.name === ")") {
        continue;
      }
      if (cursor.name === ",") {
        expectingParameterName = true;
        continue;
      }
      if (cursor.name === "VariableName" && expectingParameterName) {
        const parameterName = source.slice(cursor.node.from, cursor.node.to);
        scopedResolved ??= { ...resolved };
        scopedResolved[parameterName] = {
          kind: "variable",
          ...(parameterName === "motor"
            ? { objectKind: "Motor" as const }
            : {}),
          origin: "parameter",
        };
        expectingParameterName = false;
      } else if (cursor.name === "AssignOp") {
        expectingParameterName = false;
      }
    } while (cursor.nextSibling());
  }

  return scopedResolved ?? resolved;
}

function getThenMode(value: string | undefined, defaultValue: string): string {
  const match = value?.match(/^Stop\.(COAST|BRAKE|HOLD)$/);
  return match ? match[1].toLowerCase() : defaultValue;
}

/** The drive bases resolved for this file, for the DRIVEBASE pill dropdown. */
function getDriveBaseNames(resolved: ResolvedTable): string[] {
  return Object.entries(resolved)
    .filter(([, entry]) => entry.objectKind === "DriveBase")
    .map(([name]) => name);
}

/** The color sensors resolved for this file, for the SENSOR pill dropdown. */
function getColorSensorNames(resolved: ResolvedTable): string[] {
  return Object.entries(resolved)
    .filter(([, entry]) => entry.objectKind === "ColorSensor")
    .map(([name]) => name);
}

/**
 * Turns `X = ColorSensor(Port.Y)` into a `pybricks_color_sensor_setup` block.
 *
 * Called from `collectBody`'s AssignStatement branch before
 * `collectHardwareBlock`, so a color sensor assignment never falls through to
 * `pybricks_var_declare`. Only the exact shape is accepted: one positional
 * `Port.<letter>` argument and no keywords. Anything else returns `undefined`
 * and the caller falls back to the variable block.
 */
function collectColorSensorSetup(
  source: string,
  node: ParseNode,
): BlockDescriptor | undefined {
  const assignmentCursor = node.cursor();
  let targetName: ParseNode | undefined;
  let rightHandSide: ParseNode | undefined;
  let afterAssignment = false;

  if (assignmentCursor.firstChild()) {
    do {
      if (assignmentCursor.name === "AssignOp") {
        afterAssignment = true;
        continue;
      }
      if (!afterAssignment) {
        if (assignmentCursor.name === "VariableName" && !targetName) {
          targetName = assignmentCursor.node;
        }
        continue;
      }
      rightHandSide = assignmentCursor.node;
      break;
    } while (assignmentCursor.nextSibling());
  }

  if (!targetName || rightHandSide?.type.name !== "CallExpression") {
    return undefined;
  }

  const call = readCallExpression(rightHandSide);
  if (!call || call.callee.type.name !== "VariableName") {
    return undefined;
  }
  if (source.slice(call.callee.from, call.callee.to) !== "ColorSensor") {
    return undefined;
  }

  const { positional, keywords } = getCallArgumentValues(
    source,
    call.argumentList,
  );
  if (positional.length !== 1 || Object.keys(keywords).length > 0) {
    return undefined;
  }

  return {
    type: "pybricks_color_sensor_setup",
    fields: {
      NAME: source.slice(targetName.from, targetName.to),
      PORT: positional[0].text.replace(/^Port\./, ""),
    },
    sourceStart: node.from,
    sourceEnd: node.to,
  };
}

/** The four `ColorSensor` read methods and the block each one becomes. */
const colorSensorReads: Record<string, { type: string; method?: string }> = {
  color: { type: "pybricks_color_sensor_color", method: "color" },
  hsv: { type: "pybricks_color_sensor_color", method: "hsv" },
  reflection: { type: "pybricks_color_sensor_reflection" },
  ambient: { type: "pybricks_color_sensor_ambient" },
};

/**
 * Turns `<var>.<method>()` into a color sensor reporter block, where `<var>`
 * resolves to a `ColorSensor`.
 *
 * Only the variable form is handled. `hub.port.X.device.color()` is deferred
 * to v2e. Any argument, an unknown method, or a variable that is not a
 * `ColorSensor` (a function parameter, for instance) returns `undefined` so the
 * caller falls through to the generic method-call block or raw code.
 */
function collectColorSensorRead(
  source: string,
  expression: ParseNode,
  resolved: ResolvedTable,
): BlockDescriptor | undefined {
  const call = readCallExpression(expression);
  if (!call || call.callee.type.name !== "MemberExpression") {
    return undefined;
  }

  const { objectName, memberName } = readMember(source, call.callee);
  if (!objectName || !memberName) {
    return undefined;
  }
  if (resolved[objectName]?.objectKind !== "ColorSensor") {
    return undefined;
  }

  const read = colorSensorReads[memberName];
  if (!read) {
    return undefined;
  }

  const { positional, keywords } = getCallArgumentValues(
    source,
    call.argumentList,
  );
  if (positional.length > 0 || Object.keys(keywords).length > 0) {
    return undefined;
  }

  const fields: Record<string, string> = { SENSOR: objectName };
  if (read.method !== undefined) {
    fields.METHOD = read.method;
  }

  return {
    type: read.type,
    fields,
    extraState: { sensors: getColorSensorNames(resolved) },
    sourceStart: expression.from,
    sourceEnd: expression.to,
  };
}

function collectMotorBlock(
  type: string,
  fields: Record<string, string>,
  args: Record<string, Argument | undefined>,
  resolved: ResolvedTable,
  node: ParseNode,
): BlockDescriptor | undefined {
  const descriptor: BlockDescriptor = {
    type,
    fields: { ...fields },
    sourceStart: node.from,
    sourceEnd: node.to,
  };

  const units: Record<string, string> =
    type === "pybricks_motor_run"
      ? { SPEED: "°/s", VALUE: "°", DUTY: "%" }
      : { VALUE: "°" };
  for (const [inputName, argument] of Object.entries(args)) {
    if (
      !applyNumericUnitArgument(
        descriptor,
        inputName,
        argument,
        resolved,
        units[inputName],
      )
    ) {
      return undefined;
    }
  }
  // The MOTOR pill dropdown lists the motors resolved for this file.
  const motors = Object.entries(resolved)
    .filter(([, entry]) => entry.objectKind === "Motor")
    .map(([name]) => name);
  descriptor.extraState = { motors };
  return descriptor;
}

function readCallExpression(
  node: ParseNode,
): { callee: ParseNode; argumentList: ParseNode } | undefined {
  if (node.type.name !== "CallExpression") {
    return undefined;
  }

  const cursor = node.cursor();
  let callee: ParseNode | undefined;
  let argumentList: ParseNode | undefined;

  if (cursor.firstChild()) {
    do {
      if (cursor.name === "ArgList") {
        argumentList = cursor.node;
      } else if (!callee) {
        callee = cursor.node;
      }
    } while (cursor.nextSibling());
  }

  return callee && argumentList ? { callee, argumentList } : undefined;
}

function isWaitCall(source: string, node: ParseNode): boolean {
  const call = readCallExpression(node);
  return (
    call?.callee.type.name === "VariableName" &&
    source.slice(call.callee.from, call.callee.to) === "wait"
  );
}

/** Drops the leading `#` from every line of a comment node. */
function stripComment(text: string): string {
  return text
    .split("\n")
    .map((line) => line.replace(/^# ?/, ""))
    .join("\n");
}

/**
 * Splits the comments inside `multitask(...)` by the argument they describe.
 *
 * Lezer flattens an argument list to `( Comment arg , Comment arg , Comment )`,
 * so a comment that follows argument N belongs to argument N, while anything
 * before the first argument describes the whole call. Keyword arguments span
 * several nodes (`race` `=` `True`), so "is this a new argument?" is decided by
 * matching the child's start offset against the positional argument nodes.
 */
function getMultitaskComments(
  source: string,
  argumentList: ParseNode,
  argumentNodes: ParseNode[],
): { multitask: CommentSpan[]; perArg: CommentSpan[][] } {
  const multitask: CommentSpan[] = [];
  const perArg: CommentSpan[][] = argumentNodes.map(() => []);
  const argumentStarts = argumentNodes.map((node) => node.from);
  let argsSeen = 0;

  const cursor = argumentList.cursor();
  if (!cursor.firstChild()) {
    return { multitask, perArg };
  }

  do {
    if (cursor.name === "Comment") {
      const span: CommentSpan = {
        text: stripComment(source.slice(cursor.node.from, cursor.node.to)),
        from: cursor.node.from,
        to: cursor.node.to,
      };
      if (argsSeen === 0) {
        multitask.push(span);
      } else {
        perArg[argsSeen - 1].push(span);
      }
      continue;
    }

    // Keyword arguments are not in argumentNodes, so they do not count here.
    if (argumentStarts.includes(cursor.from)) {
      argsSeen += 1;
    }
  } while (cursor.nextSibling());

  return { multitask, perArg };
}

/** Returns the expression inside `await ...`. */
function readAwaitInner(node: ParseNode): ParseNode | undefined {
  const cursor = node.cursor();
  if (!cursor.firstChild()) {
    return undefined;
  }
  do {
    if (cursor.name !== "await") {
      return cursor.node;
    }
  } while (cursor.nextSibling());
  return undefined;
}

/**
 * Turns `wait(<one numeric positional argument>)` into a `pybricks_wait` block.
 * The expression may be bare or wrapped in `await`.
 */
function collectWaitCall(
  source: string,
  expression: ParseNode,
  callExpression: ParseNode,
  resolved: ResolvedTable,
): BlockDescriptor | undefined {
  if (!isWaitCall(source, callExpression)) {
    return undefined;
  }

  const call = readCallExpression(callExpression)!;
  const { positional, keywords } = getCallArgumentValues(
    source,
    call.argumentList,
  );
  // Exactly one positional argument and no keyword arguments: anything else is
  // not the shape of Pybricks' wait block.
  if (positional.length !== 1 || Object.keys(keywords).length > 0) {
    return undefined;
  }

  const reporter = collectNumericUnitReporter(positional[0], resolved, "ms");
  if (!reporter) {
    return undefined;
  }

  return {
    type: "pybricks_wait",
    inputs: { TIME: [reporter] },
    sourceStart: expression.from,
    sourceEnd: expression.to,
  };
}

/**
 * Turns `print(<one positional argument>)` into a `pybricks_print` block.
 * Returns undefined when the shape does not match, so the caller falls through
 * to the generic call block (and ultimately raw code).
 *
 * A string literal loses its quotes: `print("hello")` stores `hello`, because
 * the block draws the quotes itself. Anything else — a bare identifier, an
 * f-string, an arbitrary expression — is stored as raw source. Zero arguments,
 * two or more arguments, and keyword arguments all return undefined; multi-arg
 * print is deferred.
 */
function collectPrintCall(
  source: string,
  expression: ParseNode,
): BlockDescriptor | undefined {
  const call = readCallExpression(expression);
  if (call?.callee.type.name !== "VariableName") {
    return undefined;
  }
  if (source.slice(call.callee.from, call.callee.to) !== "print") {
    return undefined;
  }

  const { positional, keywords } = getCallArgumentValues(
    source,
    call.argumentList,
  );
  if (positional.length !== 1 || Object.keys(keywords).length > 0) {
    // Multi-arg print is deferred. Returning undefined lets the statement fall
    // through to the generic `pybricks_call NAME=print` block, which keeps the
    // raw-block count on the four main fixtures unchanged (run.py calls
    // `print("Mission error:", e)`).
    return undefined;
  }

  const argument = positional[0];
  const raw = argument.text;
  const isStringLiteral =
    raw.length >= 2 &&
    (raw.startsWith('"') || raw.startsWith("'")) &&
    raw.at(-1) === raw[0];
  const text = isStringLiteral ? raw.slice(1, -1) : raw;

  return {
    type: "pybricks_print",
    fields: { TEXT: text },
    sourceStart: expression.from,
    sourceEnd: expression.to,
  };
}

/** Reads `object.member` into its two names. */
function readMember(
  source: string,
  node: ParseNode,
): { objectName?: string; memberName?: string } {
  const cursor = node.cursor();
  let objectName: string | undefined;
  let memberName: string | undefined;

  if (cursor.firstChild()) {
    do {
      if (cursor.name === "VariableName" && objectName === undefined) {
        objectName = source.slice(cursor.node.from, cursor.node.to);
      } else if (cursor.name === "PropertyName") {
        memberName = source.slice(cursor.node.from, cursor.node.to);
      }
    } while (cursor.nextSibling());
  }

  return { objectName, memberName };
}

/**
 * Turns a `hub.display.<method>(...)` call into a hub display block.
 *
 * Only the exact shape `hub . display . <method>` is accepted. Anything else —
 * `hub.buttons.pressed()`, `hub.light.on()`, a deeper chain like
 * `hub.display.something.else`, or a bare `hub.something` — returns `undefined`
 * so the caller falls through to the existing dispatch.
 *
 * Never throws on an unexpected shape.
 */
function collectHubDisplayCall(
  source: string,
  expression: ParseNode,
): BlockDescriptor | undefined {
  const call = readCallExpression(expression);
  if (!call || call.callee.type.name !== "MemberExpression") {
    return undefined;
  }

  // The callee must be `hub.display.<method>`: an outer MemberExpression whose
  // first child is itself a MemberExpression reading `hub.display`.
  const outerCursor = call.callee.cursor();
  let innerMember: ParseNode | undefined;
  let methodName: string | undefined;

  if (outerCursor.firstChild()) {
    do {
      if (
        outerCursor.name === "MemberExpression" &&
        innerMember === undefined
      ) {
        innerMember = outerCursor.node;
      } else if (outerCursor.name === "PropertyName") {
        methodName = source.slice(outerCursor.node.from, outerCursor.node.to);
      }
    } while (outerCursor.nextSibling());
  }

  if (!innerMember || !methodName) {
    return undefined;
  }

  const { objectName, memberName } = readMember(source, innerMember);
  if (objectName !== "hub" || memberName !== "display") {
    return undefined;
  }

  const argumentNodes = getCallArgumentNodes(call.argumentList);
  const range = { sourceStart: expression.from, sourceEnd: expression.to };

  const argumentText = (index: number) =>
    source.slice(argumentNodes[index].from, argumentNodes[index].to).trim();

  if (methodName === "icon" && argumentNodes.length === 1) {
    return {
      type: "pybricks_hub_display_icon",
      fields: { METHOD: "icon", ICON: argumentText(0) },
      ...range,
    };
  }

  if (methodName === "char" && argumentNodes.length === 1) {
    return {
      type: "pybricks_hub_display_char",
      fields: { METHOD: "char", CHAR: argumentText(0) },
      ...range,
    };
  }

  if (methodName === "number" && argumentNodes.length === 1) {
    return {
      type: "pybricks_hub_display_number",
      fields: { METHOD: "number", NUMBER: argumentText(0) },
      ...range,
    };
  }

  if (methodName === "off" && argumentNodes.length === 0) {
    return {
      type: "pybricks_hub_display_off",
      fields: { METHOD: "off" },
      ...range,
    };
  }

  return undefined;
}

/**
 * Turns a `hub.light.<method>(...)` call into the hub light block.
 *
 * Recognises exactly two shapes:
 *
 * - `hub.light.on(Color.RED)` → MODE `on`, COLOUR `RED`
 * - `hub.light.off()`         → MODE `off`, no COLOUR row
 *
 * Anything else returns `undefined` so the caller falls through to the raw
 * block: a different object, a different member, `.on()` with zero or several
 * arguments, an argument that is not `Color.<CONSTANT>`, a constant outside
 * `COLOUR_MAP`, or `.off()` with arguments.
 *
 * Never throws on an unexpected shape.
 */
function collectHubLightCall(
  source: string,
  expression: ParseNode,
): BlockDescriptor | undefined {
  const call = readCallExpression(expression);
  if (!call || call.callee.type.name !== "MemberExpression") {
    return undefined;
  }

  // The callee must be `hub.light.<method>`: an outer MemberExpression whose
  // first child is itself a MemberExpression reading `hub.light`.
  const outerCursor = call.callee.cursor();
  let innerMember: ParseNode | undefined;
  let methodName: string | undefined;

  if (outerCursor.firstChild()) {
    do {
      if (
        outerCursor.name === "MemberExpression" &&
        innerMember === undefined
      ) {
        innerMember = outerCursor.node;
      } else if (outerCursor.name === "PropertyName") {
        methodName = source.slice(outerCursor.node.from, outerCursor.node.to);
      }
    } while (outerCursor.nextSibling());
  }

  if (!innerMember || !methodName) {
    return undefined;
  }

  const { objectName, memberName } = readMember(source, innerMember);
  if (objectName !== "hub" || memberName !== "light") {
    return undefined;
  }

  const argumentNodes = getCallArgumentNodes(call.argumentList);
  const range = { sourceStart: expression.from, sourceEnd: expression.to };

  if (methodName === "off") {
    if (argumentNodes.length !== 0) {
      return undefined;
    }
    return {
      type: "pybricks_hub_light",
      fields: { MODE: "off" },
      extraState: { mode: "off" },
      ...range,
    };
  }

  if (methodName === "on") {
    if (argumentNodes.length !== 1) {
      return undefined;
    }
    const argument = argumentNodes[0];
    if (argument.type.name !== "MemberExpression") {
      return undefined;
    }
    const { objectName: colourObject, memberName: colourName } = readMember(
      source,
      argument,
    );
    if (
      colourObject !== "Color" ||
      !colourName ||
      !(colourName in COLOUR_MAP)
    ) {
      return undefined;
    }
    return {
      type: "pybricks_hub_light",
      fields: { MODE: "on", COLOUR: colourName },
      extraState: { mode: "on" },
      ...range,
    };
  }

  return undefined;
}

function collectDriveSettingsBlocks(
  source: string,
  expression: ParseNode,
  resolved: ResolvedTable,
): BlockDescriptor[] | undefined {
  const call = readCallExpression(expression);
  if (!call || call.callee.type.name !== "MemberExpression") {
    return undefined;
  }

  const { objectName, memberName } = readMember(source, call.callee);
  if (
    !objectName ||
    memberName !== "settings" ||
    resolved[objectName]?.objectKind !== "DriveBase"
  ) {
    return undefined;
  }

  const { keywords } = getCallArgumentValues(source, call.argumentList);
  const whatByKeyword: Record<string, string> = {
    straight_speed: "drive speed",
    straight_acceleration: "drive acceleration",
    turn_rate: "turn speed",
    turn_acceleration: "turn acceleration",
  };

  // One block per call: the first recognised keyword wins. `drive.settings()`
  // with several keywords is a preset, and the block shows the first one.
  const entry = Object.entries(keywords).find(([keyword]) =>
    Boolean(whatByKeyword[keyword]),
  );
  if (!entry) {
    return undefined;
  }

  const [keyword, argument] = entry;
  const descriptor: BlockDescriptor = {
    type: "pybricks_drive_configure",
    fields: { DRIVEBASE: objectName, WHAT: whatByKeyword[keyword] },
    sourceStart: expression.from,
    sourceEnd: expression.to,
  };
  if (
    !applyNumericUnitArgument(
      descriptor,
      "VALUE",
      argument,
      resolved,
      configureUnits[whatByKeyword[keyword]],
    )
  ) {
    return [rawDescriptor(source, expression)];
  }
  descriptor.extraState = { drivebases: getDriveBaseNames(resolved) };
  return [descriptor];
}

function collectExpression(
  source: string,
  expression: ParseNode,
  resolved: ResolvedTable,
): BlockDescriptor {
  if (expression.type.name === "AwaitExpression") {
    const innerExpression = readAwaitInner(expression);
    if (!innerExpression) {
      throw new Error("Await expressions must have an inner expression.");
    }

    // Matching the literal name is enough for v1.75.5 — the fixtures only ever
    // call `wait` from `pybricks.tools`, so module resolution is not worth the
    // extra machinery here.
    const waitDescriptor = collectWaitCall(
      source,
      expression,
      innerExpression,
      resolved,
    );
    if (waitDescriptor) {
      return waitDescriptor;
    }
    if (isWaitCall(source, innerExpression)) {
      return rawDescriptor(source, expression);
    }

    return {
      type: "pybricks_await",
      inputs: {
        INNER: [collectExpression(source, innerExpression, resolved)],
      },
      sourceStart: expression.from,
      sourceEnd: expression.to,
    };
  }

  if (expression.type.name === "CallExpression") {
    const call = readCallExpression(expression);

    // Hub light and hub display calls are both three-level members
    // (`hub.light.on`, `hub.display.icon`), so they must be checked before the
    // two-level DriveBase/Motor dispatch below. First match wins.
    const hubLightDescriptor = collectHubLightCall(source, expression);
    if (hubLightDescriptor) {
      return hubLightDescriptor;
    }

    const hubDisplayDescriptor = collectHubDisplayCall(source, expression);
    if (hubDisplayDescriptor) {
      return hubDisplayDescriptor;
    }

    // Color sensor reads are two-level members (`line_left.reflection()`), so
    // they must be checked before the generic method-call fallback below.
    const colorSensorDescriptor = collectColorSensorRead(
      source,
      expression,
      resolved,
    );
    if (colorSensorDescriptor) {
      return colorSensorDescriptor;
    }

    if (call?.callee.type.name === "VariableName") {
      return {
        type: "pybricks_call",
        fields: {
          NAME: source.slice(call.callee.from, call.callee.to),
          ARGS: getCallArguments(source, call.argumentList),
        },
        sourceStart: expression.from,
        sourceEnd: expression.to,
      };
    }

    if (call?.callee.type.name === "MemberExpression") {
      const { objectName, memberName } = readMember(source, call.callee);

      if (
        objectName &&
        memberName &&
        resolved[objectName]?.objectKind === "DriveBase"
      ) {
        const { positional, keywords } = getCallArgumentValues(
          source,
          call.argumentList,
        );

        if (memberName === "straight" || memberName === "turn") {
          const thenText = keywords.then?.text ?? "";
          const thenValue = /^Stop\.(COAST|BRAKE|HOLD)$/.test(thenText)
            ? thenText.slice("Stop.".length).toLowerCase()
            : "hold";
          const descriptor: BlockDescriptor = {
            type: "pybricks_drive_move",
            fields: {
              DRIVEBASE: objectName,
              MODE: memberName,
              THEN: thenValue,
            },
            sourceStart: expression.from,
            sourceEnd: expression.to,
          };
          // `turn` carries a second dropdown; `by` is the Pybricks default.
          if (memberName === "turn") {
            descriptor.fields!.TURN_MODE = "by";
          }
          if (
            !applyNumericUnitArgument(
              descriptor,
              "AMOUNT",
              positional[0],
              resolved,
              memberName === "turn" ? "°" : "mm",
            )
          ) {
            return rawDescriptor(source, expression);
          }
          descriptor.extraState = { drivebases: getDriveBaseNames(resolved) };
          return descriptor;
        }

        if (memberName === "reset") {
          const descriptor: BlockDescriptor = {
            type: "pybricks_drive_reset",
            fields: { DRIVEBASE: objectName },
            sourceStart: expression.from,
            sourceEnd: expression.to,
          };
          const validDistance = applyNumericUnitArgument(
            descriptor,
            "DISTANCE",
            keywords.distance ?? positional[0],
            resolved,
            "mm",
          );
          const validAngle = applyNumericUnitArgument(
            descriptor,
            "ANGLE",
            keywords.angle ?? positional[1],
            resolved,
            "°",
          );
          if (!validDistance || !validAngle) {
            return rawDescriptor(source, expression);
          }
          descriptor.extraState = { drivebases: getDriveBaseNames(resolved) };
          return descriptor;
        }

        if (memberName === "use_gyro") {
          const value = positional[0]?.text ?? keywords.value?.text;
          return {
            type: "pybricks_drive_use_gyro",
            fields: {
              DRIVEBASE: objectName,
              VALUE: value === "True" ? "gyro" : "no gyro",
            },
            extraState: { drivebases: getDriveBaseNames(resolved) },
            sourceStart: expression.from,
            sourceEnd: expression.to,
          };
        }
      }

      if (
        objectName &&
        memberName &&
        resolved[objectName]?.objectKind === "Motor"
      ) {
        const { positional, keywords } = getCallArgumentValues(
          source,
          call.argumentList,
        );
        const motor = objectName;

        if (memberName === "run_target") {
          return (
            collectMotorBlock(
            "pybricks_motor_run",
            {
              MOTOR: motor,
              MODE: "towards",
              THEN: getThenMode(keywords.then?.text, "hold"),
            },
            { SPEED: positional[0], VALUE: positional[1] },
            resolved,
            expression,
            ) ?? rawDescriptor(source, expression)
          );
        }

        if (memberName === "run_angle") {
          return (
            collectMotorBlock(
            "pybricks_motor_run",
            {
              MOTOR: motor,
              MODE: "by",
              THEN: getThenMode(keywords.then?.text, "hold"),
            },
            { SPEED: positional[0], VALUE: positional[1] },
            resolved,
            expression,
            ) ?? rawDescriptor(source, expression)
          );
        }

        if (memberName === "run_until_stalled") {
          return (
            collectMotorBlock(
            "pybricks_motor_run",
            {
              MOTOR: motor,
              MODE: "to end stop",
              THEN: getThenMode(
                keywords.then?.text ?? positional[1]?.text,
                "hold",
              ),
            },
            {
              SPEED: positional[0],
              DUTY: keywords.duty_limit ?? positional[2],
            },
            resolved,
            expression,
            ) ?? rawDescriptor(source, expression)
          );
        }

        if (memberName === "reset_angle") {
          return (
            collectMotorBlock(
            "pybricks_motor_reset_angle",
            { MOTOR: motor },
            { VALUE: positional[0] },
            resolved,
            expression,
            ) ?? rawDescriptor(source, expression)
          );
        }

        if (memberName === "stop") {
          return (
            collectMotorBlock(
            "pybricks_motor_stop",
            {
              MOTOR: motor,
              MODE: getThenMode(
                keywords.mode?.text ?? positional[0]?.text,
                "coast",
              ),
            },
            {},
            resolved,
            expression,
            ) ?? rawDescriptor(source, expression)
          );
        }
      }

      if (objectName && memberName) {
        return {
          type: "pybricks_method_call",
          fields: {
            OBJ: objectName,
            METHOD: memberName,
            ARGS: getCallArguments(source, call.argumentList),
          },
          sourceStart: expression.from,
          sourceEnd: expression.to,
        };
      }
    }
  }

  return rawDescriptor(source, expression);
}

/** Turns one expression statement into a descriptor, expanding `multitask`. */
function collectExpressionStatement(
  source: string,
  expression: ParseNode,
  resolved: ResolvedTable,
): BlockDescriptor {
  if (expression.type.name === "AwaitExpression") {
    const innerExpression = readAwaitInner(expression);
    const call = innerExpression
      ? readCallExpression(innerExpression)
      : undefined;

    if (
      innerExpression &&
      call?.callee.type.name === "VariableName" &&
      source.slice(call.callee.from, call.callee.to) === "multitask"
    ) {
      const argumentNodes = getCallArgumentNodes(call.argumentList);
      const { keywords } = getCallArgumentValues(source, call.argumentList);
      const descriptor: BlockDescriptor = {
        type: "pybricks_multitask",
        fields: { MODE: keywords.race?.text === "True" ? "any" : "all" },
        inputs: {},
        taskCount: Math.max(1, argumentNodes.length),
        sourceStart: expression.from,
        sourceEnd: expression.to,
      };

      // Build each argument once, then hand the same descriptor to the comment
      // pass and to the TASK inputs, so the comment lands on the block that
      // actually renders inside the slot.
      const argumentDescriptors = argumentNodes.map((argument) =>
        collectExpressionStatement(source, argument, resolved),
      );

      const { multitask, perArg } = getMultitaskComments(
        source,
        call.argumentList,
        argumentNodes,
      );

      if (multitask.length > 0) {
        descriptor.commentText = multitask.map((span) => span.text).join("\n");
        descriptor.commentSourceStart = multitask[0].from;
        descriptor.commentSourceEnd = multitask.at(-1)!.to;
      }

      argumentDescriptors.forEach((argumentDescriptor, index) => {
        const comments = perArg[index];
        if (comments.length > 0) {
          argumentDescriptor.commentText = comments
            .map((span) => span.text)
            .join("\n");
          argumentDescriptor.commentSourceStart = comments[0].from;
          argumentDescriptor.commentSourceEnd = comments.at(-1)!.to;
        }
        descriptor.inputs![`TASK${index}`] = [argumentDescriptor];
      });
      return descriptor;
    }
  }

  if (expression.type.name === "CallExpression") {
    const waitDescriptor = collectWaitCall(
      source,
      expression,
      expression,
      resolved,
    );
    if (waitDescriptor) {
      return waitDescriptor;
    }
    if (isWaitCall(source, expression)) {
      return rawDescriptor(source, expression);
    }
  }

  // `print(...)` is a plain statement call. Check it before the generic
  // expression dispatch so a single-argument print lands on its own block
  // instead of `pybricks_call NAME=print`.
  if (expression.type.name === "CallExpression") {
    const printDescriptor = collectPrintCall(source, expression);
    if (printDescriptor) {
      return printDescriptor;
    }
  }

  return collectExpression(source, expression, resolved);
}

type ImportBinding = {
  name: string;
  alias?: string;
  /** Source range of just this name (and its alias, if any). */
  from: number;
  to: number;
};

function readFromImport(
  source: string,
  node: ParseNode,
): { moduleName: string; bindings: ImportBinding[] } | undefined {
  const cursor = node.cursor();
  const moduleParts: string[] = [];
  const bindings: ImportBinding[] = [];
  let readingModule = false;
  let readingNames = false;
  let expectingAlias = false;

  if (cursor.firstChild()) {
    do {
      if (cursor.name === "from") {
        readingModule = true;
        continue;
      }
      if (readingModule && cursor.name === "import") {
        readingModule = false;
        readingNames = true;
        continue;
      }
      if (readingModule && cursor.name === "VariableName") {
        moduleParts.push(source.slice(cursor.node.from, cursor.node.to));
        continue;
      }
      if (!readingNames) {
        continue;
      }
      if (cursor.name === "as") {
        expectingAlias = true;
      } else if (cursor.name === ",") {
        expectingAlias = false;
      } else if (cursor.name === "VariableName") {
        const name = source.slice(cursor.node.from, cursor.node.to);
        const lastBinding = bindings.at(-1);
        if (expectingAlias && lastBinding) {
          lastBinding.alias = name;
          // The alias extends the range to cover `name as alias`.
          lastBinding.to = cursor.node.to;
          expectingAlias = false;
        } else {
          bindings.push({
            name,
            from: cursor.node.from,
            to: cursor.node.to,
          });
        }
      }
    } while (cursor.nextSibling());
  }

  if (moduleParts.length === 0 || bindings.length === 0) {
    return undefined;
  }

  return { moduleName: moduleParts.join("."), bindings };
}

function collectImportBlocks(
  source: string,
  node: ParseNode,
): BlockDescriptor[] | undefined {
  const parsedImport = readFromImport(source, node);
  if (!parsedImport) {
    return undefined;
  }

  return parsedImport.bindings.map((binding) => ({
    type: binding.alias ? "pybricks_import_as" : "pybricks_import",
    fields: {
      MODULE: parsedImport.moduleName,
      NAME: binding.name,
      ...(binding.alias ? { ALIAS: binding.alias } : {}),
    },
    // Each block points at its own name (plus alias), not the whole statement.
    sourceStart: binding.from,
    sourceEnd: binding.to,
    // Fallback range: the whole `from ... import ...` statement.
    statementStart: node.from,
    statementEnd: node.to,
  }));
}

function collectFunctionBlock(
  source: string,
  functionNode: ParseNode,
  resolved: ResolvedTable,
): BlockDescriptor {
  const functionCursor = functionNode.cursor();
  let afterDef = false;
  let isAsync = false;
  let functionName = "";
  let parameters = "";
  let body: ParseNode | undefined;
  let functionResolved = resolved;

  if (functionCursor.firstChild()) {
    do {
      if (functionCursor.name === "async") {
        isAsync = true;
      } else if (functionCursor.name === "def") {
        afterDef = true;
      } else if (afterDef && functionCursor.name === "VariableName") {
        functionName = source.slice(
          functionCursor.node.from,
          functionCursor.node.to,
        );
        afterDef = false;
      } else if (functionCursor.name === "ParamList") {
        parameters = getParameters(source, functionCursor.node);
        functionResolved = getFunctionResolvedTable(
          source,
          functionCursor.node,
          resolved,
        );
      } else if (functionCursor.name === "Body") {
        body = functionCursor.node;
      }
    } while (functionCursor.nextSibling());
  }

  if (!body) {
    throw new Error("Function definitions must have a body.");
  }

  const descriptor: BlockDescriptor = {
    type: isAsync ? "pybricks_task" : "pybricks_function",
    fields: { NAME: functionName, PARAMS: parameters },
    sourceStart: functionNode.from,
    sourceEnd: functionNode.to,
  };

  const collected = collectBody(source, body, functionResolved, {
    topLevel: false,
    block: descriptor,
  });
  descriptor.inputs = { BODY: collected.statements };
  return descriptor;
}

/**
 * Reads `for <loop var> in <iterable>:` into a C-shaped block.
 *
 * The loop variable and the iterable are kept as raw source text: tuple forms
 * (`i, mission`) and calls (`enumerate(missions)`) both survive verbatim.
 * A `for ... else:` has no block shape yet, so it returns undefined and the
 * caller falls back to a raw-code block.
 */
function collectForBlock(
  source: string,
  node: ParseNode,
  resolved: ResolvedTable,
): { descriptor: BlockDescriptor; functions: BlockDescriptor[] } | undefined {
  const cursor = node.cursor();
  let forTokenEnd: number | undefined;
  let inToken: ParseNode | undefined;
  let body: ParseNode | undefined;
  let hasElse = false;

  if (cursor.firstChild()) {
    do {
      if (cursor.name === "for" && forTokenEnd === undefined) {
        forTokenEnd = cursor.node.to;
      } else if (cursor.name === "in" && inToken === undefined) {
        inToken = cursor.node;
      } else if (cursor.name === "Body" && body === undefined) {
        body = cursor.node;
      } else if (cursor.name === "else") {
        hasElse = true;
      }
    } while (cursor.nextSibling());
  }

  if (forTokenEnd === undefined || !inToken || !body || hasElse) {
    return undefined;
  }

  const descriptor: BlockDescriptor = {
    type: "pybricks_for",
    fields: {
      LOOP_VAR: source.slice(forTokenEnd, inToken.from).trim(),
      ITERABLE: source.slice(inToken.to, body.from).trim(),
    },
    inputs: {},
    sourceStart: node.from,
    sourceEnd: node.to,
  };

  const collected = collectBody(source, body, resolved, {
    topLevel: false,
    block: descriptor,
  });
  descriptor.inputs = { BODY: collected.statements };
  return { descriptor, functions: collected.functions };
}

/**
 * Reads `while <condition>:` into a C-shaped block.
 *
 * The condition is kept as raw source text, so `True`, `not x.done()`, and
 * `x < 10` all survive verbatim. The slice stops at the body, whose first
 * child is the `:` token, so the colon is excluded without extra trimming.
 * A `while ... else:` has no block shape yet, so it returns undefined and the
 * caller falls back to a raw-code block.
 */
function collectWhileBlock(
  source: string,
  node: ParseNode,
  resolved: ResolvedTable,
): { descriptor: BlockDescriptor; functions: BlockDescriptor[] } | undefined {
  const cursor = node.cursor();
  let whileTokenEnd: number | undefined;
  let body: ParseNode | undefined;
  let hasElse = false;

  if (cursor.firstChild()) {
    do {
      if (cursor.name === "while" && whileTokenEnd === undefined) {
        whileTokenEnd = cursor.node.to;
      } else if (cursor.name === "Body" && body === undefined) {
        body = cursor.node;
      } else if (cursor.name === "else") {
        hasElse = true;
      }
    } while (cursor.nextSibling());
  }

  if (whileTokenEnd === undefined || !body || hasElse) {
    return undefined;
  }

  const descriptor: BlockDescriptor = {
    type: "pybricks_while",
    fields: { CONDITION: source.slice(whileTokenEnd, body.from).trim() },
    inputs: {},
    sourceStart: node.from,
    sourceEnd: node.to,
  };

  const collected = collectBody(source, body, resolved, {
    topLevel: false,
    block: descriptor,
  });
  descriptor.inputs = { BODY: collected.statements };
  return { descriptor, functions: collected.functions };
}

/** One arm of an `if` chain: a condition (absent for `else`) and its body. */
type IfBranch = {
  condition?: ParseNode;
  body?: ParseNode;
  start: number;
  end: number;
};

/**
 * Reads `if` / `elif` / `else` into nested C-shaped blocks.
 *
 * Lezer keeps the whole chain in one `IfStatement` node, with `if`, `elif`,
 * and `else` as sibling tokens and one `Body` child per arm. Each `elif`
 * becomes an `if` block inside the previous arm's `else` slot, which is how
 * Blockly renders else-if chains without a mutator.
 *
 * Conditions are kept as raw source text, so `Button.LEFT in pressed` and
 * `label == choice` both survive verbatim. The slice stops at the condition
 * node, so neither the `if`/`elif` keyword nor the `:` is included.
 *
 * An unexpected shape (an `else` that is not last, an arm with no body, a
 * chain with no condition) returns undefined and the caller falls back to a
 * raw-code block.
 */
function collectIfBlock(
  source: string,
  node: ParseNode,
  resolved: ResolvedTable,
): { descriptor: BlockDescriptor; functions: BlockDescriptor[] } | undefined {
  const cursor = node.cursor();
  const branches: IfBranch[] = [];
  const functions: BlockDescriptor[] = [];
  let current: IfBranch | undefined;
  let expectingCondition = false;

  if (cursor.firstChild()) {
    do {
      if (cursor.name === "if" || cursor.name === "elif") {
        current = { start: cursor.node.from, end: cursor.node.to };
        branches.push(current);
        expectingCondition = true;
        continue;
      }
      if (cursor.name === "else") {
        current = { start: cursor.node.from, end: cursor.node.to };
        branches.push(current);
        expectingCondition = false;
        continue;
      }
      if (cursor.name === "Body") {
        if (!current || current.body) {
          return undefined;
        }
        current.body = cursor.node;
        current.end = cursor.node.to;
        expectingCondition = false;
        continue;
      }
      if (expectingCondition && current) {
        current.condition = cursor.node;
        expectingCondition = false;
      }
    } while (cursor.nextSibling());
  }

  if (
    branches.length === 0 ||
    branches.some((branch) => !branch.body) ||
    !branches.some((branch) => branch.condition)
  ) {
    return undefined;
  }

  // Build from the last arm backwards: each arm's `else` slot holds the arm
  // below it, so the first arm ends up as the root descriptor.
  let tail: BlockDescriptor | undefined;
  let tailBody: ParseNode | undefined;

  for (let index = branches.length - 1; index >= 0; index -= 1) {
    const branch = branches[index];
    const body = branch.body!;

    if (!branch.condition) {
      // `else` must be the final arm; anything else is a shape we cannot draw.
      if (index !== branches.length - 1) {
        return undefined;
      }
      tailBody = body;
      continue;
    }

    const hasElse = tail !== undefined || tailBody !== undefined;
    const descriptor: BlockDescriptor = {
      type: hasElse ? "pybricks_if_else" : "pybricks_if",
      fields: {
        CONDITION: source
          .slice(branch.condition.from, branch.condition.to)
          .trim(),
      },
      inputs: {},
      // The root spans the whole statement; a nested `elif` spans its own arm.
      sourceStart: index === 0 ? node.from : branch.start,
      sourceEnd: index === 0 ? node.to : branch.end,
    };

    const collected = collectBody(source, body, resolved, {
      topLevel: false,
      block: descriptor,
    });
    descriptor.inputs = { DO: collected.statements };
    functions.push(...collected.functions);

    if (tailBody) {
      const elseCollected = collectBody(source, tailBody, resolved, {
        topLevel: false,
        block: descriptor,
      });
      descriptor.inputs.ELSE = elseCollected.statements;
      functions.push(...elseCollected.functions);
      tailBody = undefined;
    } else if (tail) {
      descriptor.inputs.ELSE = [tail];
    }

    tail = descriptor;
  }

  return tail ? { descriptor: tail, functions } : undefined;
}

/**
 * Reads `try:` / `except <type>:` into one C-shaped block with two slots.
 *
 * Lezer keeps the whole statement in one `TryStatement` node, with `try` and
 * `except` as sibling tokens and one `Body` child per clause. The exception
 * type is a `VariableName` sitting between the `except` token and its body;
 * a bare `except:` has no such node, so the field is left empty.
 *
 * The exception text is kept verbatim, so `Exception` and `ValueError` both
 * survive as written. The slice stops at the type node, so neither the
 * `except` keyword nor the `:` is included.
 *
 * Anything we cannot draw returns undefined and the caller falls back to a
 * raw-code block: `finally`, `else`, multiple `except` clauses, and any
 * exception clause that is not a single type optionally followed by `as`.
 *
 * The parser emits `except X as e:` as three flat siblings (`VariableName`,
 * `as`, `VariableName`); the loop handles that sequence with a flag.
 */
function collectTryExceptBlock(
  source: string,
  node: ParseNode,
  resolved: ResolvedTable,
): { descriptor: BlockDescriptor; functions: BlockDescriptor[] } | undefined {
  const cursor = node.cursor();
  const bodies: ParseNode[] = [];
  let tryTokenEnd: number | undefined;
  let exceptTokenEnd: number | undefined;
  let exceptionType: ParseNode | undefined;
  let asName: ParseNode | undefined;
  let seenAsToken = false;
  let exceptCount = 0;
  let unsupported = false;

  if (cursor.firstChild()) {
    do {
      if (cursor.name === "try" && tryTokenEnd === undefined) {
        tryTokenEnd = cursor.node.to;
        continue;
      }
      if (cursor.name === "except") {
        exceptCount += 1;
        exceptTokenEnd = cursor.node.to;
        continue;
      }
      if (cursor.name === "else" || cursor.name === "finally") {
        unsupported = true;
        continue;
      }
      if (cursor.name === "Body") {
        bodies.push(cursor.node);
        continue;
      }
      // Between `except` and its body only a single exception type is allowed,
      // optionally followed by `as <name>`. The parser flattens that into
      // `VariableName`, `as`, `VariableName` siblings, so a flag tracks which
      // VariableName we are looking at.
      if (exceptTokenEnd !== undefined && bodies.length === 1) {
        if (cursor.name === "as") {
          if (seenAsToken || exceptionType === undefined) {
            unsupported = true;
          } else {
            seenAsToken = true;
          }
        } else if (cursor.name === "VariableName") {
          if (!seenAsToken && exceptionType === undefined) {
            exceptionType = cursor.node;
          } else if (seenAsToken && asName === undefined) {
            asName = cursor.node;
          } else {
            unsupported = true;
          }
        } else {
          unsupported = true;
        }
      }
    } while (cursor.nextSibling());
  }

  if (
    tryTokenEnd === undefined ||
    exceptTokenEnd === undefined ||
    exceptCount !== 1 ||
    bodies.length !== 2 ||
    unsupported ||
    (seenAsToken && asName === undefined)
  ) {
    return undefined;
  }

  const descriptor: BlockDescriptor = {
    type: "pybricks_try_except",
    fields: {
      EXCEPTION:
        exceptionType === undefined
          ? ""
          : source.slice(exceptionType.from, exceptionType.to).trim(),
      AS_NAME:
        asName === undefined ? "" : source.slice(asName.from, asName.to).trim(),
    },
    inputs: {},
    sourceStart: node.from,
    sourceEnd: node.to,
  };

  const tryCollected = collectBody(source, bodies[0], resolved, {
    topLevel: false,
    block: descriptor,
  });
  const exceptCollected = collectBody(source, bodies[1], resolved, {
    topLevel: false,
    block: descriptor,
  });
  descriptor.inputs = {
    TRY: tryCollected.statements,
    EXCEPT: exceptCollected.statements,
  };

  return {
    descriptor,
    functions: [...tryCollected.functions, ...exceptCollected.functions],
  };
}

/**
 * Reads the value that follows a leading keyword token (`return`, `raise`).
 *
 * Lezer puts the keyword first and the value as flat siblings after it, so
 * `return i, ATTACHMENTS[i][1]` is `return`, `VariableName`, `,`,
 * `MemberExpression` — not one tuple node. Slicing from the first value child
 * to the last keeps the text verbatim, commas included. A bare `return` has no
 * value children and yields an empty string.
 */
function collectKeywordValueText(source: string, node: ParseNode): string {
  const cursor = node.cursor();
  if (!cursor.firstChild()) {
    return "";
  }

  let valueStart: number | undefined;
  let valueEnd: number | undefined;
  while (cursor.nextSibling()) {
    valueStart ??= cursor.node.from;
    valueEnd = cursor.node.to;
  }

  return valueStart === undefined || valueEnd === undefined
    ? ""
    : source.slice(valueStart, valueEnd).trim();
}

/**
 * Walks one body (the whole file, or a function body) and returns the
 * statements to chain plus any functions, which float on their own.
 */
function collectBody(
  source: string,
  node: ParseNode,
  resolved: ResolvedTable,
  parent: ParentBlockInfo,
): CollectedBody {
  const statements: BlockDescriptor[] = [];
  const functions: BlockDescriptor[] = [];
  const cursor = node.cursor();
  let previousNonCommentNode: ParseNode | undefined;
  let docstringConsumed = false;

  if (!cursor.firstChild()) {
    return { statements, functions };
  }

  do {
    if (cursor.name === "Comment") {
      const commentNode = cursor.node;
      // Compound statements (`for`, `while`, `if`, `try`) end at the newline
      // that closes their last line, so the gap to a following comment is
      // empty even though the comment sits on its own line. Treat a previous
      // node that already ends in a newline as "the comment is below it".
      const previousText =
        previousNonCommentNode === undefined
          ? ""
          : source.slice(
              previousNonCommentNode.from,
              previousNonCommentNode.to,
            );
      const isStandalone =
        previousNonCommentNode === undefined ||
        previousText.endsWith("\n") ||
        source
          .slice(previousNonCommentNode.to, commentNode.from)
          .includes("\n");
      const commentText = source.slice(commentNode.from, commentNode.to);

      if (!isStandalone && statements.length > 0) {
        // `await` is a transparent wrapper: the block is a container, but the
        // comment describes the command inside it. Descend so the icon lands on
        // the inner block instead of the purple await wrapper. No other block
        // type is transparent — multitask, task, function, and import blocks
        // keep the comment on themselves.
        let target = statements.at(-1)!;
        while (target.type === "pybricks_await" && target.inputs?.INNER?.[0]) {
          target = target.inputs.INNER[0];
        }
        target.commentText = commentText.replace(/^# ?/, "");
        target.commentSourceStart = commentNode.from;
        target.commentSourceEnd = commentNode.to;
        continue;
      }

      statements.push({
        type: "pybricks_comment",
        fields: { TEXT: commentText },
        sourceStart: commentNode.from,
        sourceEnd: commentNode.to,
      });
      continue;
    }

    if (parent.topLevel && cursor.name === "FunctionDefinition") {
      docstringConsumed = true;
      functions.push(collectFunctionBlock(source, cursor.node, resolved));
      previousNonCommentNode = cursor.node;
      continue;
    }

    if (
      cursor.name === ":" ||
      cursor.name === "Indent" ||
      cursor.name === "Dedent"
    ) {
      previousNonCommentNode = cursor.node;
      continue;
    }

    if (!docstringConsumed && cursor.name === "ExpressionStatement") {
      const expressionCursor = cursor.node.cursor();
      if (
        expressionCursor.firstChild() &&
        expressionCursor.name === "String" &&
        !expressionCursor.nextSibling()
      ) {
        const raw = source.slice(cursor.node.from, cursor.node.to);
        const stripped = raw.replace(/^['"]{3}|['"]{3}$/g, "").trim();
        if (parent.block) {
          parent.block.commentText = stripped;
          parent.block.commentSourceStart = cursor.node.from;
          parent.block.commentSourceEnd = cursor.node.to;
        }
        docstringConsumed = true;
        previousNonCommentNode = cursor.node;
        continue;
      }
    }

    docstringConsumed = true;
    let blocks: BlockDescriptor[];
    if (parent.topLevel && cursor.name === "ImportStatement") {
      blocks = collectImportBlocks(source, cursor.node) ?? [
        rawDescriptor(source, cursor.node),
      ];
    } else if (cursor.name === "AssignStatement") {
      blocks = [
        (parent.topLevel
          ? (collectColorSensorSetup(source, cursor.node) ??
            collectHardwareBlock(source, cursor.node, resolved))
          : undefined) ??
          collectVariableBlock(source, cursor.node, parent.topLevel, resolved) ??
          rawDescriptor(source, cursor.node),
      ];
    } else if (cursor.name === "PassStatement") {
      blocks = [
        {
          type: "pybricks_pass",
          sourceStart: cursor.node.from,
          sourceEnd: cursor.node.to,
        },
      ];
    } else if (cursor.name === "ExpressionStatement") {
      const expressionCursor = cursor.node.cursor();
      if (!expressionCursor.firstChild()) {
        blocks = [rawDescriptor(source, cursor.node)];
      } else {
        const expression = expressionCursor.node;
        blocks = collectDriveSettingsBlocks(source, expression, resolved) ?? [
          collectExpressionStatement(source, expression, resolved),
        ];
      }
    } else if (cursor.name === "ForStatement") {
      const collectedFor = collectForBlock(source, cursor.node, resolved);
      if (collectedFor) {
        blocks = [collectedFor.descriptor];
        functions.push(...collectedFor.functions);
      } else {
        blocks = [rawDescriptor(source, cursor.node)];
      }
    } else if (cursor.name === "WhileStatement") {
      const collectedWhile = collectWhileBlock(source, cursor.node, resolved);
      if (collectedWhile) {
        blocks = [collectedWhile.descriptor];
        functions.push(...collectedWhile.functions);
      } else {
        blocks = [rawDescriptor(source, cursor.node)];
      }
    } else if (cursor.name === "IfStatement") {
      const collectedIf = collectIfBlock(source, cursor.node, resolved);
      if (collectedIf) {
        blocks = [collectedIf.descriptor];
        functions.push(...collectedIf.functions);
      } else {
        blocks = [rawDescriptor(source, cursor.node)];
      }
    } else if (cursor.name === "TryStatement") {
      const collectedTry = collectTryExceptBlock(source, cursor.node, resolved);
      if (collectedTry) {
        blocks = [collectedTry.descriptor];
        functions.push(...collectedTry.functions);
      } else {
        blocks = [rawDescriptor(source, cursor.node)];
      }
    } else if (cursor.name === "ReturnStatement") {
      blocks = [
        {
          type: "pybricks_return",
          fields: { VALUE: collectKeywordValueText(source, cursor.node) },
          sourceStart: cursor.node.from,
          sourceEnd: cursor.node.to,
        },
      ];
    } else if (cursor.name === "RaiseStatement") {
      blocks = [
        {
          type: "pybricks_raise",
          fields: { VALUE: collectKeywordValueText(source, cursor.node) },
          sourceStart: cursor.node.from,
          sourceEnd: cursor.node.to,
        },
      ];
    } else {
      blocks = [rawDescriptor(source, cursor.node)];
    }

    statements.push(...blocks);
    previousNonCommentNode = cursor.node;
  } while (cursor.nextSibling());

  return { statements, functions };
}

/**
 * Walks the whole file and returns the `set up` hat, the statements below it,
 * and the function blocks that float beside it.
 */
export function collectBlocks(
  source: string,
  resolved: ResolvedTable,
): BlockDescriptor[] {
  const tree = parser.parse(source);
  const setup: BlockDescriptor = {
    type: "pybricks_setup",
    sourceStart: 0,
    sourceEnd: source.length,
  };
  const body = collectBody(source, tree.topNode, resolved, {
    topLevel: true,
    block: setup,
  });
  return [setup, ...body.statements, ...body.functions];
}

/**
 * Sets a field, or the shadow block inside a value input. Literal arguments
 * live in `fields` under the input's name, so they land on the shadow.
 */
function applyFieldValue(
  block: Blockly.Block,
  name: string,
  value: string,
): void {
  const getField = (block as Partial<Blockly.Block>).getField;
  if (typeof getField !== "function") {
    // Test stubs implement only setFieldValue.
    block.setFieldValue(value, name);
    return;
  }

  if (getField.call(block, name)) {
    block.setFieldValue(value, name);
    return;
  }

  const shadow = block.getInput(name)?.connection?.targetBlock();
  if (shadow?.type === "math_number") {
    shadow.setFieldValue(value, "NUM");
  }
}

function createBlock(
  descriptor: BlockDescriptor,
  workspace: Blockly.WorkspaceSvg,
): Blockly.BlockSvg {
  const block = workspace.newBlock(descriptor.type);

  if (descriptor.extraState !== undefined) {
    (
      block as Blockly.Block & {
        loadExtraState: (state: any) => void;
      }
    ).loadExtraState(descriptor.extraState);
  }

  for (const [name, value] of Object.entries(descriptor.fields ?? {})) {
    applyFieldValue(block, name, value);
    if (name === "MODE") {
      (
        block as Blockly.Block & { updateModeShape?: () => void }
      ).updateModeShape?.();
    } else if (name === "WHAT") {
      (
        block as Blockly.Block & { updateConfigureUnit?: () => void }
      ).updateConfigureUnit?.();
    }
  }

  if (descriptor.type === "pybricks_drivebase_setup") {
    (block.getField("WHEEL") as FieldWhiteInPill).setSuffix("mm");
    (block.getField("TRACK") as FieldWhiteInPill).setSuffix("mm");
  }

  // The mutator must add its task slots before we look for them.
  if (descriptor.taskCount !== undefined) {
    (
      block as Blockly.Block & {
        loadExtraState: (state: { taskCount: number }) => void;
      }
    ).loadExtraState({ taskCount: descriptor.taskCount });

    // The slots are already built, so the gear icon has nothing left to do.
    // Removing it lets the comment icon own the top-left corner instead.
    // Blockly 13 has no setVisible(); removeIcon() disposes the icon and
    // clears block.mutator (block_svg.js).
    block.removeIcon(Blockly.icons.IconType.MUTATOR);
  }

  block.initSvg();
  block.render();

  if (descriptor.commentText !== undefined) {
    block.setCommentText?.(descriptor.commentText);
  }

  const ranged = block as Blockly.BlockSvg & Partial<BlockWithSourceRange>;
  ranged.sourceStart = descriptor.sourceStart;
  ranged.sourceEnd = descriptor.sourceEnd;
  if (
    descriptor.statementStart !== undefined &&
    descriptor.statementEnd !== undefined
  ) {
    ranged.statementStart = descriptor.statementStart;
    ranged.statementEnd = descriptor.statementEnd;
  }
  if (
    descriptor.commentSourceStart !== undefined &&
    descriptor.commentSourceEnd !== undefined
  ) {
    ranged.commentSourceStart = descriptor.commentSourceStart;
    ranged.commentSourceEnd = descriptor.commentSourceEnd;
  }
  return block;
}

/** Places a block that has nothing above it: the hat, or a function. */
function placeRootBlock(
  block: Blockly.BlockSvg,
  descriptor: BlockDescriptor,
  bounds: Blockly.utils.Rect | null,
): void {
  if (descriptor.type === "pybricks_setup") {
    block.moveBy(ROOT_BLOCK_MARGIN_PX, ROOT_BLOCK_MARGIN_PX);
    return;
  }

  const position = block.getRelativeToSurfaceXY?.();
  if (!bounds || !position) {
    return;
  }
  block.moveBy(
    ROOT_BLOCK_MARGIN_PX - position.x,
    bounds.bottom + ROOT_BLOCK_STACK_GAP_PX - position.y,
  );
}

function materializeInputs(
  block: Blockly.BlockSvg,
  descriptor: BlockDescriptor,
  workspace: Blockly.WorkspaceSvg,
): void {
  for (const [inputName, children] of Object.entries(descriptor.inputs ?? {})) {
    const input = block.getInput?.(inputName);
    if (!input?.connection) {
      throw new Error(
        `Block ${descriptor.type} has no input named ${inputName}.`,
      );
    }

    if (input.connection.type === Blockly.ConnectionType.INPUT_VALUE) {
      const child = children[0];
      if (!child) {
        continue;
      }
      const childBlock = createBlock(child, workspace);
      if (!childBlock.outputConnection) {
        throw new Error(`Value block ${child.type} needs an output.`);
      }
      childBlock.outputConnection.connect(input.connection);
      // Reporter blocks wired from parsed source (pybricks_number, pybricks_string,
      // pybricks_boolean) must render at shadow size, identical to the default
      // shadow that setShadowState produces. Without this, Zelos uses the full
      // block height (r=20, h=40) instead of the compressed shadow height (r=16, h=32).
      childBlock.setShadow(true);
      materializeInputs(childBlock, child, workspace);
      childBlock.render();
      continue;
    }

    materialize(children, workspace, input.connection);
  }
}

/**
 * Turns descriptors into real blocks. Statements chain downwards; blocks with
 * no previous connection (the hat, functions) are placed on their own.
 */
function materialize(
  descriptors: BlockDescriptor[],
  workspace: Blockly.WorkspaceSvg,
  parentConnection: Blockly.Connection | null,
): void {
  let connection = parentConnection;

  for (const descriptor of descriptors) {
    // Measure before creating the block, so a function lands below what is
    // already on the workspace rather than below itself.
    const bounds = workspace.getBlocksBoundingBox?.() ?? null;
    const block = createBlock(descriptor, workspace);

    if (connection && block.previousConnection) {
      block.previousConnection.connect(connection);
      connection = block.nextConnection ?? null;
    } else {
      placeRootBlock(block, descriptor, bounds);
      // The hat starts the top-level chain; functions stay on their own.
      if (descriptor.type === "pybricks_setup") {
        connection = block.nextConnection ?? null;
      }
    }

    materializeInputs(block, descriptor, workspace);
    block.render();
  }
}

export function renderFile(
  source: string,
  workspace: Blockly.WorkspaceSvg,
  resolved: ResolvedTable,
): void {
  const descriptors = collectBlocks(source, resolved);
  materialize(descriptors, workspace, null);
}
