import * as Blockly from "blockly";
import {
  registerContinuousToolbox,
  ContinuousMetrics,
  ContinuousFlyout,
  ContinuousToolbox,
} from "@blockly/continuous-toolbox";
import { pybricksTheme } from "./theme";

const TOOLBOX_RAIL_WIDTH_PX = 62;
const FLYOUT_WIDTH_PX = 250;
const TOOLBOX_FLYOUT_SCALE = 0.675;
const CATEGORY_SCROLL_THRESHOLD = 0.5;
const GRID_SPACING_PX = 20;
const GRID_DOT_LENGTH_PX = 3;
const INITIAL_WORKSPACE_SCALE = 0.9;

// v2b.2 step 2: force the Scratch / SPIKE Prime rail and flyout widths.
class CustomMetrics extends ContinuousMetrics {
  override getToolboxMetrics() {
    return { ...super.getToolboxMetrics(), width: TOOLBOX_RAIL_WIDTH_PX };
  }
  override getFlyoutMetrics(getWorkspaceCoordinates = false) {
    return {
      ...super.getFlyoutMetrics(getWorkspaceCoordinates),
      width: FLYOUT_WIDTH_PX,
    };
  }
}

class CustomFlyout extends ContinuousFlyout {
  private categorySelectionFrame?: number;

  constructor(workspaceOptions: Blockly.Options) {
    super(workspaceOptions);
    this.getWorkspace().addChangeListener((event) => {
      if (event.type === Blockly.Events.VIEWPORT_CHANGE) {
        this.correctCategorySelectionAfterScroll();
      }
    });
  }

  override getWidth(): number {
    return FLYOUT_WIDTH_PX;
  }

  override getFlyoutScale(): number {
    return TOOLBOX_FLYOUT_SCALE;
  }

  private correctCategorySelectionAfterScroll(): void {
    if (this.categorySelectionFrame !== undefined) {
      return;
    }

    const frame = () => {
      if (!this.isVisible()) {
        this.categorySelectionFrame = undefined;
        return;
      }
      const scrollTarget = (this as unknown as { scrollTarget?: number })
        .scrollTarget;
      if (scrollTarget !== undefined) {
        this.categorySelectionFrame = requestAnimationFrame(frame);
        return;
      }
      this.categorySelectionFrame = undefined;

      const toolbox = this.targetWorkspace?.getToolbox();
      if (!(toolbox instanceof ContinuousToolbox)) {
        return;
      }

      const position = -this.getWorkspace().scrollY / this.getWorkspace().scale;
      const category = toolbox
        .getToolboxItems()
        .filter(
          (item): item is Blockly.ToolboxCategory =>
            item instanceof Blockly.ToolboxCategory && item.isSelectable(),
        )
        .reverse()
        .find((item) => {
          const categoryPosition = this.getCategoryScrollPosition(
            item.getName(),
          );
          return (
            categoryPosition !== null &&
            position + CATEGORY_SCROLL_THRESHOLD >= categoryPosition
          );
        });

      if (category) {
        toolbox.selectCategoryByName(category.getName());
      }
    };

    this.categorySelectionFrame = requestAnimationFrame(frame);
  }
}

// v2b.2 step 1: nested category toolbox for the continuous toolbox plugin.
// Only injected when ?editable=1 is present; the default read-only viewer
// keeps no toolbox at all.
const toolboxXml = {
  kind: "categoryToolbox",
  contents: [
    {
      kind: "category",
      name: "Setup",
      colour: "#ffbf00",
      contents: [
        { kind: "block", type: "pybricks_hub" },
        { kind: "block", type: "python_test_fields" },
        { kind: "block", type: "pybricks_motor_setup" },
        { kind: "block", type: "pybricks_drivebase_setup" },
        { kind: "block", type: "pybricks_color_sensor_setup" },
      ],
    },
    {
      kind: "category",
      name: "Output",
      colour: "#4c97ff",
      contents: [
        { kind: "label", text: "Drivebase" },
        { kind: "block", type: "pybricks_drive_move" },
        { kind: "block", type: "pybricks_drive_reset" },
        { kind: "block", type: "pybricks_drive_use_gyro" },
        { kind: "block", type: "pybricks_drive_configure" },

        { kind: "label", text: "Motors" },
        { kind: "block", type: "pybricks_motor_run" },
        { kind: "block", type: "pybricks_motor_reset_angle" },
        { kind: "block", type: "pybricks_motor_stop" },

        { kind: "label", text: "Terminal" },
        { kind: "block", type: "python_print" },
      ],
    },
    {
      kind: "category",
      name: "Input",
      colour: "#5cb1d6",
      contents: [
        { kind: "label", text: "Color" },
        { kind: "block", type: "pybricks_colour" },
        { kind: "block", type: "pybricks_color_sensor_color" },
        { kind: "block", type: "pybricks_color_sensor_reflection" },
        { kind: "block", type: "pybricks_color_sensor_ambient" },
        { kind: "label", text: "Distance" },
        { kind: "label", text: "Force" },
        { kind: "label", text: "IMU" },
      ],
    },
    {
      kind: "category",
      name: "Light & Sound",
      colour: "#9b6af6",
      contents: [
        { kind: "label", text: "Matrix" },
        { kind: "block", type: "pybricks_hub_display_icon" },

        { kind: "label", text: "Button Light" },
        { kind: "block", type: "pybricks_hub_light" },
        { kind: "label", text: "Sound" },
      ],
    },
    {
      kind: "category",
      name: "Control",
      colour: "#ffab19",
      contents: [
        { kind: "block", type: "python_if" },
        { kind: "block", type: "python_while" },
        { kind: "block", type: "python_wait" },
      ],
    },
    {
      kind: "category",
      name: "Operators",
      colour: "#21a176",
      contents: [
        { kind: "label", text: "Math" },
        { kind: "block", type: "math_number" },
        { kind: "block", type: "python_math_arithmetic" },
        { kind: "block", type: "python_math_unary" },
        { kind: "block", type: "python_math_binary" },
        { kind: "block", type: "python_math_max" },
        { kind: "block", type: "python_math_min" },
        { kind: "block", type: "python_randint" },

        { kind: "label", text: "Compare" },
                { kind: "block", type: "python_logic_compare" },
                { kind: "block", type: "python_logic_compare_double" },

        { kind: "label", text: "Logic" },
        { kind: "block", type: "python_boolean" },
                { kind: "block", type: "python_logic_operation" },
                { kind: "block", type: "python_logic_is_none" },
                { kind: "block", type: "python_logic_ternary" },

        { kind: "label", text: "Text" },
        { kind: "block", type: "python_string" },
        { kind: "label", text: "Lists" },
        { kind: "block", type: "python_list_create" },
        { kind: "block", type: "python_list_get" },
        { kind: "block", type: "python_list_set" },
        { kind: "block", type: "python_list_length" },
        { kind: "block", type: "python_list_mutate" },
        { kind: "block", type: "python_list_unpack" },
        { kind: "block", type: "python_range" },
        { kind: "block", type: "python_range_opts" },
      ],
    },
    {
      kind: "category",
      name: "Variables",
      colour: "#ff6680",
      contents: [
        { kind: "block", type: "python_var_declare" },
        { kind: "block", type: "python_var_set" },
        { kind: "block", type: "python_var_reporter" },
      ],
    },
    {
      kind: "category",
      name: "Functions",
      colour: "#ff6680",
      contents: [
        { kind: "block", type: "python_task" },
        { kind: "block", type: "python_call" },
      ],
    },
  ],
};

export function createWorkspace(
  container: HTMLElement,
  isEditable = false,
): Blockly.WorkspaceSvg {
  if (isEditable) {
    registerContinuousToolbox();
  }

  const workspace = Blockly.inject(container, {
    renderer: "zelos",
    theme: pybricksTheme,
    // Read-only stays the default everywhere; only ?editable=1 unlocks
    // gesture editing (v2b behind a feature flag).
    readOnly: !isEditable,
    trashcan: isEditable,
    toolbox: isEditable ? (toolboxXml as any) : undefined,
    plugins: isEditable
      ? {
          toolbox: "ContinuousToolbox",
          flyoutsVerticalToolbox: CustomFlyout,
          metricsManager: CustomMetrics,
        }
      : undefined,
    grid: {
      spacing: GRID_SPACING_PX,
      length: GRID_DOT_LENGTH_PX,
      colour: "#ccc",
      snap: false,
    },
    zoom: {
      // Built-in zoom buttons are replaced by the custom Material Symbol
      // controls mounted in main.ts (top-right of the canvas).
      controls: false,
      wheel: true,
      startScale: INITIAL_WORKSPACE_SCALE,
    },
    move: {
      scrollbars: true,
      drag: true,
      wheel: true,
    },
  });

  return workspace;
}
