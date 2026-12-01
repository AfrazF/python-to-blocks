import * as Blockly from "blockly";
import { FieldPillDropdown } from "./fields/FieldPillDropdown";
import { FieldWhiteInPill } from "./fields/FieldWhiteInPill";
import { FieldDarkSquare } from "./fields/FieldDarkSquare";
import { FieldColourPill } from "./fields/FieldColourPill";
import { FieldQuotedTextInPill } from "./fields/FieldQuotedTextInPill";
import "./style.css";
import "./pybricks.css";
import "blockly/blocks";
import "./blocks/rawCode";
import "./blocks/setup";
import "./blocks/importBlock";
import "./blocks/task";
import "./blocks/function";
import "./blocks/call";
import "./blocks/await";
import "./blocks/wait";
import "./blocks/multitask";
import "./blocks/driveBase";
import "./blocks/motor";
import "./blocks/variable";
import "./blocks/reporters";
import "./blocks/operators";
import "./blocks/comment";
import "./blocks/pass";
import "./blocks/hardware";
import "./blocks/for";
import "./blocks/while";
import "./blocks/if";
import "./blocks/tryExcept";
import "./blocks/returnRaise";
import "./blocks/hub";
import "./blocks/hubLight";
import "./blocks/colour";
import "./blocks/colorSensor";
import "./blocks/print";
import "./blocks/testField";
import mainSource from "../fixtures/main.py?raw";
import robotSource from "../fixtures/robot.py?raw";
import runSource from "../fixtures/run.py?raw";
import exampleattachSource from "../fixtures/exampleattach.py?raw";
import { createWorkspace } from "./blockly";
import { resolveProject } from "./resolve";
import { createSidebar } from "./sidebar";
import { renderFile } from "./walk";
import { createEditor } from "./editor";
import { attachFlyoutCloneHover } from "./flyoutClone";
import { createTabBar } from "./tabs";
import { pybricksDark, pybricksTheme } from "./theme";

Blockly.fieldRegistry.register("field_pill_dropdown", FieldPillDropdown);
Blockly.fieldRegistry.register("field_white_in_pill", FieldWhiteInPill);
Blockly.fieldRegistry.register("field_dark_square", FieldDarkSquare);
Blockly.fieldRegistry.register("field_colour_pill", FieldColourPill);
Blockly.fieldRegistry.register(
  "field_quoted_text_in_pill",
  FieldQuotedTextInPill,
);

let currentFiles: Record<string, string> = {
  "main.py": mainSource,
  "robot.py": robotSource,
  "run.py": runSource,
  "exampleattach.py": exampleattachSource,
};

let hasUploaded = false;

// The resolved table for the file currently on screen. A drivebase dragged
// from the toolbox has no source range, so it cannot look up its own motors;
// the BLOCK_CREATE listener reads them from here instead.
let currentResolvedTable: import("./resolve").ResolvedTable | undefined;

// v2b feature flag. Without ?editable=1 the app is the v1.1.0 read-only
// viewer: no block dragging, no typing in Monaco, no badge.
const isEditable =
  new URLSearchParams(window.location.search).get("editable") === "1";
const REVERSE_SYNC_DEBOUNCE_MS = 50;
const MIN_EDITOR_WIDTH_PX = 240;
const MAX_EDITOR_WIDTH_RATIO = 0.6;

type CanvasControlAction = "zoom-in" | "zoom-out" | "zoom-fit" | "toggle-sound";

interface CanvasControlSpec {
  action: CanvasControlAction;
  icon?: string;
  label: string;
}

// Zoom controls are grouped; sound sits apart at the bottom.
const CANVAS_CONTROLS: CanvasControlSpec[] = [
  { action: "zoom-in", icon: "zoom_in", label: "Zoom in" },
  { action: "zoom-out", icon: "zoom_out", label: "Zoom out" },
  { action: "zoom-fit", icon: "zoom_out_map", label: "Fit to view" },
  { action: "toggle-sound", label: "Mute block sounds" },
];

function createVolumeIcon(): SVGSVGElement {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.classList.add("volume-icon");
  icon.setAttribute("viewBox", "0 -960 960 960");
  icon.setAttribute("aria-hidden", "true");

  const paths = [
    [
      "volume-arc",
      "M560-131v-82q90-26 145-100t55-168q0-94-55-168t-145-100v-82q124 28 202 125.5T840-481q0 127-78 224.5T560-131Z",
    ],
    [
      "volume-speaker",
      "M120-360v-240h160l200-200v640L280-360H120Zm280-246-86 86H200v80h114l86 86v-252Z",
    ],
    [
      "volume-arc",
      "M560-320v-322q47 22 73.5 66t26.5 96q0 51-26.5 94.5T560-320Z",
    ],
    ["volume-slash icon-slash", "M84-820 820-84"],
  ];

  for (const [classNames, pathData] of paths) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("class", classNames);
    path.setAttribute("d", pathData);
    if (classNames.includes("icon-slash")) {
      path.setAttribute("pathLength", "1");
    }
    icon.appendChild(path);
  }

  return icon;
}

/**
 * Mounts the custom Material Symbol controls in the top-right of the Blockly
 * canvas. These replace Blockly's built-in zoom buttons, which do not render
 * on Ubuntu Chromebook and do not match the app's icon style.
 *
 * `parentEl` must be the element Blockly.inject() was called on; style.css
 * makes it position: relative so the controls anchor to the canvas corner.
 */
function mountCanvasControls(
  workspace: Blockly.WorkspaceSvg,
  parentEl: HTMLElement,
): void {
  const controls = document.createElement("div");
  controls.className = "blockly-canvas-controls";

  const audio = workspace.getAudioManager();
  // Read the real state before the first paint so the icon and aria-pressed
  // match whatever the audio manager already has.
  let muted = audio.getMuted();

  const buttons = new Map<CanvasControlAction, HTMLButtonElement>();

  for (const spec of CANVAS_CONTROLS) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = spec.action;
    button.setAttribute("aria-label", spec.label);
    button.title = spec.label;

    if (spec.action === "toggle-sound") {
      button.appendChild(createVolumeIcon());
    } else {
      const icon = document.createElement("span");
      icon.className = "material-symbols-outlined";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = spec.icon ?? "";
      button.appendChild(icon);
    }

    buttons.set(spec.action, button);
    controls.appendChild(button);
  }

  const soundButton = buttons.get("toggle-sound");
  const soundIcon = soundButton?.querySelector(".volume-icon");
  if (!soundButton || !soundIcon) {
    throw new Error("The sound control must exist.");
  }

  const renderSoundState = (): void => {
    const label = muted ? "Unmute block sounds" : "Mute block sounds";
    soundButton.setAttribute("aria-label", label);
    soundButton.title = label;
    soundButton.setAttribute("aria-pressed", String(muted));
  };

  renderSoundState();

  controls.addEventListener("click", (event: MouseEvent) => {
    const target = event.target as Element | null;
    const button = target?.closest<HTMLButtonElement>("button[data-action]");
    if (!button) {
      return;
    }
    switch (button.dataset.action as CanvasControlAction) {
      case "zoom-in":
        workspace.zoomCenter(1);
        break;
      case "zoom-out":
        workspace.zoomCenter(-1);
        break;
      case "zoom-fit":
        workspace.zoomToFit();
        break;
      case "toggle-sound":
        muted = !muted;
        audio.setMuted(muted);
        renderSoundState();
        break;
    }
  });

  parentEl.appendChild(controls);
}

/**
 * Reveals the EDITABLE badge that flags the ?editable=1 session. The element
 * ships hidden in index.html so the default read-only path never paints it.
 */
function showEditableBadge(): void {
  if (!isEditable) {
    return;
  }
  const badge = document.getElementById("editable-badge");
  if (badge) {
    badge.style.display = "block";
  }
}

function startWorkspace(): void {
  const sidebarContainer = document.querySelector<HTMLElement>("#sidebar");
  const workspaceRow = document.querySelector<HTMLElement>("#workspace-row");
  const tabBarContainer = document.querySelector<HTMLElement>("#tab-bar");
  const container = document.querySelector<HTMLElement>("#blockly");
  const splitter = document.querySelector<HTMLElement>("#editor-splitter");
  const editorContainer = document.querySelector<HTMLElement>("#editor");
  if (
    !sidebarContainer ||
    !workspaceRow ||
    !tabBarContainer ||
    !container ||
    !splitter ||
    !editorContainer
  ) {
    throw new Error(
      "The sidebar, tab bar, Blockly, splitter, and editor containers must " +
        "exist.",
    );
  }
  // The splitter drag and the blocks-hidden rule both assume these three are
  // siblings inside the workspace row.
  for (const child of [container, splitter, editorContainer]) {
    if (child.parentElement !== workspaceRow) {
      throw new Error(
        "Blockly, the splitter, and the editor must share #workspace-row.",
      );
    }
  }
  const workspace = createWorkspace(container, isEditable);
  mountCanvasControls(workspace, container);

  // v2b.2: hover a flyout block and a clone of it floats above the app, so
  // wide blocks are readable even though the flyout itself is 250px and clips.
  // Only the editable path has a flyout.
  const flyout = workspace.getFlyout();
  if (flyout) {
    (
      flyout as unknown as {
        setAutoClose: (autoClose: boolean) => void;
      }
    ).setAutoClose(false);
    container.addEventListener("click", (event) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest(".blocklyToolboxCategoryContainer")
      ) {
        return;
      }
      requestAnimationFrame(() => {
        if (!workspace.getToolbox()?.getSelectedItem()) {
          flyout.hide();
        }
      });
    });
    attachFlyoutCloneHover(container, flyout);
  }

  const editor = createEditor(editorContainer, isEditable);
  showEditableBadge();
  let editorVisible = false;
  (window as any).__pybricks = { workspace, editor };
  let resolved = resolveProject(currentFiles);
  const files = Object.keys(currentFiles);
  const errorBanner = document.getElementById(
    "sidebar-error",
  ) as HTMLDivElement | null;

  // Assigned by createSidebar below; the tab bar calls it to keep the sidebar
  // selection in step with the active tab.
  let setActive = (_name: string): void => {};

  const relayout = (): void => {
    Blockly.svgResize(workspace);
    editor.layout();
  };

  /** Clears both panels when the last tab closes. */
  const clearPanels = (): void => {
    workspace.clear();
    editor.setValue("");
    editor.clearSelection();
    clearBlockHighlight();
    closeMonacoOpenedBubble();
    // No file is open, so no sidebar entry should read as selected.
    setActive("");
  };

  const tabBar = createTabBar({
    container: tabBarContainer,
    editorContainer,
    // The blank-state overlay spans the whole row, so it survives the code and
    // blocks panels being closed.
    emptyStateContainer: workspaceRow,
    saveViewState: () => editor.saveViewState(),
    restoreViewState: (state) => editor.restoreViewState(state),
    // Blockly 13: `scrollX` / `scrollY` / `scale` are plain properties, and
    // `scroll(x, y)` / `setScale(n)` are the setters (see workspace_svg.d.ts).
    saveBlocklyViewState: () => ({
      scrollX: workspace.scrollX,
      scrollY: workspace.scrollY,
      scale: workspace.scale,
    }),
    restoreBlocklyViewState: (state) => {
      workspace.scroll(state.scrollX, state.scrollY);
      workspace.setScale(state.scale);
    },
    loadFile: (name) => {
      const source = currentFiles[name];
      const fileResolution = resolved[name];
      if (!source || !fileResolution) {
        throw new Error(`Unknown project file: ${name}`);
      }
      workspace.clear();
      currentResolvedTable = fileResolution;
      renderFile(source, workspace, fileResolution);
      editor.setValue(source);
      setActive(name);
      // workspace.clear() disposed the old blocks (and their bubbles), so the
      // tracked id is stale. Drop it rather than leave it pointing at a block
      // that no longer exists.
      monacoOpenedBubbleBlockId = null;
    },
    clearFile: clearPanels,
    onLayout: relayout,
  });

  const sidebar = createSidebar(sidebarContainer, files, {
    onSelect: (name) => {
      // Opening a file that is already tabbed focuses that tab; the tab bar
      // de-duplicates, so this never stacks two tabs for one file.
      tabBar.open(name);
    },
    onUpload: async (uploadedFiles) => {
      if (errorBanner) {
        errorBanner.hidden = true;
        errorBanner.textContent = "";
      }
      try {
        const newFiles: Record<string, string> = hasUploaded
          ? { ...currentFiles }
          : {};
        for (const [name, content] of Object.entries(uploadedFiles)) {
          newFiles[name] = content;
        }
        const firstUpload = !hasUploaded;
        const newResolved = resolveProject(newFiles);
        currentFiles = newFiles;
        resolved = newResolved;
        hasUploaded = true;
        const names = Object.keys(currentFiles);
        sidebar.setFiles(names);

        if (firstUpload) {
          // The first upload replaces the fixture set, so the old tabs point at
          // files that no longer exist. Drop every tab and open the first file
          // of the new project.
          tabBar.reset();
          if (names[0]) {
            tabBar.open(names[0]);
          }
        } else {
          // Merge: the surviving files keep their tabs and their view state.
          // A tab whose file vanished hands over to its left neighbour.
          tabBar.retain(names);
        }
        relayout();
      } catch (error) {
        if (error instanceof Error && errorBanner) {
          errorBanner.hidden = false;
          errorBanner.textContent = error.message;
        }
      }
    },
  });

  setActive = sidebar.setActive;

  const toggleEditorButton = document.getElementById(
    "toggle-editor-btn",
  ) as HTMLButtonElement | null;
  if (!toggleEditorButton) {
    throw new Error("The editor toggle button must exist.");
  }

  toggleEditorButton.addEventListener("click", () => {
    editorVisible = !editorVisible;
    editorContainer.classList.toggle("visible", editorVisible);
    splitter.classList.toggle("visible", editorVisible);
    document.body.classList.toggle("code-visible", editorVisible);
    toggleEditorButton.title = editorVisible ? "Hide code" : "Show code";
    toggleEditorButton.setAttribute("aria-label", toggleEditorButton.title);
    toggleEditorButton.setAttribute("aria-pressed", String(editorVisible));
    Blockly.svgResize(workspace);
    editor.layout();
  });

  const toggleBlocksButton = document.getElementById(
    "toggle-blocks-btn",
  ) as HTMLButtonElement | null;
  if (!toggleBlocksButton) {
    throw new Error("The blocks toggle button must exist.");
  }

  // Hiding the blocks is independent of the code panel: with the panel closed
  // the result is a sidebar-only view, which is a valid state. The splitter's
  // own `.visible` class still governs it once blocks come back, so nothing
  // else needs restoring here.
  let blocksHidden = false;

  const applyBlocksHidden = (hidden: boolean): void => {
    blocksHidden = hidden;
    document.body.classList.toggle("blocks-hidden", blocksHidden);
    const label = blocksHidden ? "Show blocks" : "Hide blocks";
    toggleBlocksButton.title = label;
    toggleBlocksButton.setAttribute("aria-label", label);
    toggleBlocksButton.setAttribute("aria-pressed", String(blocksHidden));
    // automaticLayout is off, so both panels need an explicit relayout.
    Blockly.svgResize(workspace);
    editor.layout();
  };

  toggleBlocksButton.addEventListener("click", () => {
    applyBlocksHidden(!blocksHidden);
  });

  const revealBlockSource = (block: Blockly.Block): void => {
    // The setup hat spans the whole file, so highlighting it is noise.
    if (block.type === "pybricks_setup") {
      return;
    }

    const { sourceStart, sourceEnd } = block as Blockly.Block & {
      sourceStart?: number;
      sourceEnd?: number;
    };
    if (typeof sourceStart === "number" && typeof sourceEnd === "number") {
      editor.revealRange(sourceStart, sourceEnd);
    }
  };

  // --- Comment bubbles driven from Monaco -----------------------------------
  // Blockly 13 exposes the comment bubble through the block's COMMENT icon:
  // `block.getIcon(Blockly.icons.IconType.COMMENT)` returns an ICommentIcon,
  // which implements IHasBubble (`bubbleIsVisible` / `setBubbleVisible`).
  // setBubbleVisible() flips its internal visibility flag synchronously and
  // only then awaits the pending render, so open/close in the same tick is
  // safe, and it never calls focus() — Monaco keeps the caret.
  type CommentRanged = Blockly.Block & {
    commentSourceStart?: number;
    commentSourceEnd?: number;
  };

  // The block whose bubble Monaco opened, or null. Only bubbles opened by
  // cursor movement are tracked; icon-opened bubbles stay Blockly's business.
  let monacoOpenedBubbleBlockId: string | null = null;

  const openBubbleForBlock = (block: Blockly.Block): boolean => {
    const icon = block.getIcon(Blockly.icons.IconType.COMMENT);
    if (!icon) {
      return false;
    }
    void icon.setBubbleVisible(true).catch(() => {});
    return true;
  };

  const closeBubbleForBlock = (block: Blockly.Block): void => {
    const icon = block.getIcon(Blockly.icons.IconType.COMMENT);
    if (!icon) {
      return;
    }
    void icon.setBubbleVisible(false).catch(() => {});
  };

  const closeMonacoOpenedBubble = (): void => {
    if (!monacoOpenedBubbleBlockId) {
      return;
    }
    const previous = workspace.getBlockById(monacoOpenedBubbleBlockId);
    if (previous) {
      closeBubbleForBlock(previous);
    }
    monacoOpenedBubbleBlockId = null;
  };

  // The most specific block whose comment/docstring range contains `offset`.
  // Docstrings sit inside their owner's body, so ranges can nest; the smallest
  // range wins. The setup hat is skipped for the same reason it is skipped in
  // reverse sync.
  const findCommentOwner = (offset: number): Blockly.Block | null => {
    let best: CommentRanged | null = null;
    for (const block of workspace.getAllBlocks(false) as CommentRanged[]) {
      if (block.type === "pybricks_setup") {
        continue;
      }
      const { commentSourceStart, commentSourceEnd } = block;
      if (
        typeof commentSourceStart !== "number" ||
        typeof commentSourceEnd !== "number"
      ) {
        continue;
      }
      if (offset < commentSourceStart || offset > commentSourceEnd) {
        continue;
      }
      if (
        !best ||
        commentSourceEnd - commentSourceStart <
          best.commentSourceEnd! - best.commentSourceStart!
      ) {
        best = block;
      }
    }
    return best;
  };

  // Blockly readOnly mode suppresses gesture-driven SELECTED events, so mouse
  // clicks are read straight off the SVG. Blockly 13 puts `data-id` on each
  // block's <g> (class `blocklyBlock`, not `blocklyDraggable`).
  const canvas = workspace.getCanvas();
  canvas.addEventListener("click", (event: MouseEvent) => {
    let el = event.target as Element | null;

    // A comment icon sits inside the block's <g data-id>, so it would otherwise
    // fall through to the block-body branch and reveal the whole block. Handle
    // it first: paint the comment's own range and stop. highlightComment() is a
    // model decoration, so it does not focus Monaco and the bubble stays open.
    // If the block carries no comment range, fall through to the block reveal
    // so that icon keeps its old behaviour.
    const icon = el?.closest?.(".blocklyCommentIcon");
    if (icon) {
      // The user switched context to the icon, so drop any bubble Monaco
      // opened. Blockly's own pointerdown handler opens this icon's bubble;
      // calling openBubbleForBlock here would be redundant, and leaving the
      // bubble untracked keeps its native close behaviour intact.
      closeMonacoOpenedBubble();
      const owner = icon.closest("[data-id]");
      const ownerId = owner?.getAttribute("data-id");
      const ownerBlock = ownerId ? workspace.getBlockById(ownerId) : null;
      const { commentSourceStart, commentSourceEnd } = (ownerBlock ?? {}) as {
        commentSourceStart?: number;
        commentSourceEnd?: number;
      };
      if (
        typeof commentSourceStart === "number" &&
        typeof commentSourceEnd === "number"
      ) {
        editor.highlightComment(commentSourceStart, commentSourceEnd);
        return;
      }
    }

    while (el && el !== canvas && !el.hasAttribute("data-id")) {
      el = el.parentElement;
    }

    const blockId = el && el !== canvas ? el.getAttribute("data-id") : null;
    const block = blockId ? workspace.getBlockById(blockId) : null;
    if (!block) {
      // An element inside the block canvas that is not part of a block: drop
      // both highlights left over from the last block.
      editor.clearSelection();
      editor.clearCommentHighlight();
      clearBlockHighlight();
      closeMonacoOpenedBubble();
      return;
    }

    editor.clearCommentHighlight();
    if (block.type === "pybricks_setup") {
      // The hat spans the whole file, so revealBlockSource() returns early and
      // no cursor event fires to close a Monaco-opened bubble. Every other
      // block moves the cursor, and the reverse-sync debounce closes it.
      closeMonacoOpenedBubble();
    }
    revealBlockSource(block);
  });

  // The empty-area background rect lives in the `.blocklyWorkspace` group,
  // which is a sibling of `.blocklyBlockCanvas` — clicks there never bubble
  // through the canvas listener above. Without this, clicking empty space
  // left the previous block glowing. Comment bubbles and comment icons render
  // inside block groups, so they do not reach this listener.
  const backgroundRect = workspace
    .getParentSvg()
    .querySelector<SVGElement>(".blocklyMainBackground");
  backgroundRect?.addEventListener("click", () => {
    editor.clearSelection();
    editor.clearCommentHighlight();
    clearBlockHighlight();
    closeMonacoOpenedBubble();
  });

  // A drivebase or motor command dragged from the toolbox is created with the
  // placeholder left/right options. Parsed blocks get their motors from the
  // walker's extraState, so only a fresh drag needs filling in — and only when
  // the fields still hold the placeholder values.
  const MOTOR_COMMAND_BLOCKS = new Set([
    "pybricks_motor_run",
    "pybricks_motor_reset_angle",
    "pybricks_motor_stop",
  ]);

  const DRIVE_COMMAND_BLOCKS = new Set([
    "pybricks_drive_move",
    "pybricks_drive_reset",
    "pybricks_drive_use_gyro",
    "pybricks_drive_configure",
  ]);

  const COLOR_SENSOR_BLOCKS = new Set([
    "pybricks_color_sensor_color",
    "pybricks_color_sensor_reflection",
    "pybricks_color_sensor_ambient",
  ]);

  workspace.addChangeListener((event: Blockly.Events.Abstract) => {
    if (event.type !== Blockly.Events.BLOCK_CREATE) {
      return;
    }
    const createEvent = event as Blockly.Events.BlockCreate;
    if (!createEvent.blockId) {
      return;
    }
    const block = workspace.getBlockById(createEvent.blockId);
    if (!block) {
      return;
    }

    if (DRIVE_COMMAND_BLOCKS.has(block.type)) {
      const driveBaseField = block.getField(
        "DRIVEBASE",
      ) as Blockly.Field | null;
      if (!driveBaseField || driveBaseField.getValue() !== "drive") {
        return;
      }
      if (!currentResolvedTable) {
        return;
      }
      const drivebases = Object.entries(currentResolvedTable)
        .filter(([, entry]) => entry.objectKind === "DriveBase")
        .map(([name]) => name);
      if (drivebases.length > 0) {
        (
          block as Blockly.Block & { loadExtraState: (state: any) => void }
        ).loadExtraState({ drivebases });
      }
      return;
    }

    if (MOTOR_COMMAND_BLOCKS.has(block.type)) {
      const motorField = block.getField("MOTOR") as Blockly.Field | null;
      if (!motorField || motorField.getValue() !== "left") {
        return;
      }
      if (!currentResolvedTable) {
        return;
      }
      const motors = Object.entries(currentResolvedTable)
        .filter(([, entry]) => entry.objectKind === "Motor")
        .map(([name]) => name);
      if (motors.length > 0) {
        (
          block as Blockly.Block & { loadExtraState: (state: any) => void }
        ).loadExtraState({ motors });
      }
      return;
    }

    if (COLOR_SENSOR_BLOCKS.has(block.type)) {
      const sensorField = block.getField("SENSOR") as Blockly.Field | null;
      if (!sensorField || sensorField.getValue() !== "sensor") {
        return;
      }
      if (!currentResolvedTable) {
        return;
      }
      const sensors = Object.entries(currentResolvedTable)
        .filter(([, entry]) => entry.objectKind === "ColorSensor")
        .map(([name]) => name);
      if (sensors.length > 0) {
        (
          block as Blockly.Block & { loadExtraState: (state: any) => void }
        ).loadExtraState({ sensors });
      }
      return;
    }

    if (block.type === "pybricks_var_set") {
      const nameField = block.getField("NAME") as Blockly.Field | null;
      if (!nameField || nameField.getValue() !== "variable") {
        return;
      }
      if (!currentResolvedTable) {
        return;
      }
      const variables = Object.entries(currentResolvedTable)
        .filter(([, entry]) => entry.kind === "variable")
        .map(([name]) => name);
      if (variables.length > 0) {
        (
          block as Blockly.Block & { loadExtraState: (state: any) => void }
        ).loadExtraState({ variables });
      }
      return;
    }

    if (block.type !== "pybricks_drivebase_setup") {
      return;
    }
    const leftField = block.getField("LEFT") as Blockly.Field | null;
    if (!leftField || leftField.getValue() !== "left") {
      return;
    }
    if (!currentResolvedTable) {
      return;
    }
    const motors = Object.entries(currentResolvedTable)
      .filter(([, entry]) => entry.objectKind === "Motor")
      .map(([name]) => name);
    if (motors.length > 0) {
      (
        block as Blockly.Block & { loadExtraState: (state: any) => void }
      ).loadExtraState({ motors });
    }
  });

  // Kept for keyboard navigation, which still emits SELECTED in readOnly mode.
  workspace.addChangeListener((event: Blockly.Events.Abstract) => {
    if (event.type !== Blockly.Events.SELECTED) {
      return;
    }
    const selectedEvent = event as Blockly.Events.Selected;
    // newElementId is undefined when the canvas is clicked (deselect).
    if (!selectedEvent.newElementId) {
      return;
    }

    const block = workspace.getBlockById(selectedEvent.newElementId);
    if (block) {
      revealBlockSource(block);
    }
  });

  // Reverse sync: moving the cursor in Monaco briefly glows the innermost
  // block whose source range contains the cursor. highlightBlock() is a
  // temporary visual effect and does not fire SELECTED, so this cannot loop
  // back into the block -> Monaco handler above.
  let lastHighlightedBlockId: string | null = null;
  let highlightTimer: ReturnType<typeof setTimeout> | null = null;

  // highlightBlock(null) clears every stored highlight synchronously (it calls
  // setHighlighted(false), which only toggles the `blocklyHighlighted` class),
  // so clearing then re-adding in a loop is safe and leaves no stray glow.
  const clearBlockHighlight = (): void => {
    if (lastHighlightedBlockId) {
      workspace.highlightBlock(lastHighlightedBlockId, false);
    }
    workspace.highlightBlock(null);
    lastHighlightedBlockId = null;
  };

  // Highlight a block and everything nested inside it: statement inputs,
  // value inputs, and the statement chain that follows within those inputs.
  // `getChildren()` also returns the block's own next statement, which is a
  // sibling rather than a descendant, so it is skipped at the root but kept
  // once we are inside a statement input. Shadow blocks (inline literals)
  // render inside their parent's outline, so they are skipped too.
  const highlightSubtree = (
    block: Blockly.Block,
    includeNext: boolean,
  ): void => {
    if (block.isShadow()) {
      return;
    }
    workspace.highlightBlock(block.id, true);
    const next = block.getNextBlock();
    for (const child of block.getChildren(false)) {
      if (!includeNext && child === next) {
        continue;
      }
      highlightSubtree(child, true);
    }
  };

  editor.onCursorChange((offset) => {
    // Cursor events fire on every click and scroll; settle before acting.
    if (highlightTimer) {
      clearTimeout(highlightTimer);
    }
    highlightTimer = setTimeout(() => {
      highlightTimer = null;
      type Ranged = Blockly.Block & {
        sourceStart?: number;
        sourceEnd?: number;
        statementStart?: number;
        statementEnd?: number;
      };

      // Cursor landed on a comment or docstring line: open that block's bubble
      // and stop. The bubble is the feedback here, so the reverse-sync glow is
      // skipped — glowing the block as well is visual noise.
      const commentOwner = findCommentOwner(offset);
      if (commentOwner) {
        if (monacoOpenedBubbleBlockId !== commentOwner.id) {
          closeMonacoOpenedBubble();
          if (openBubbleForBlock(commentOwner)) {
            monacoOpenedBubbleBlockId = commentOwner.id;
          }
        }
        clearBlockHighlight();
        return;
      }

      // Cursor left every comment range: close the bubble Monaco opened. A
      // bubble opened by clicking the icon is untracked and stays untouched.
      closeMonacoOpenedBubble();

      const allBlocks = workspace
        .getAllBlocks(false)
        .filter((block) => block.type !== "pybricks_setup") as Ranged[];

      // 1. Narrow ranges first: the innermost block containing the cursor.
      const narrow = allBlocks.filter(
        (block) =>
          typeof block.sourceStart === "number" &&
          typeof block.sourceEnd === "number" &&
          offset >= block.sourceStart &&
          offset <= block.sourceEnd,
      );

      let best: Ranged | null = null;

      if (narrow.length > 0) {
        // Innermost = smallest range; ties broken by earliest start.
        best = narrow.sort((a, b) => {
          const aSize = a.sourceEnd! - a.sourceStart!;
          const bSize = b.sourceEnd! - b.sourceStart!;
          if (aSize !== bSize) {
            return aSize - bSize;
          }
          return a.sourceStart! - b.sourceStart!;
        })[0];
      } else {
        // 2. Fall back to whole-statement ranges (imports), so clicking the
        // `from`/`import` keywords or a comma still finds a block.
        const atStatement = allBlocks.filter(
          (block) =>
            typeof block.statementStart === "number" &&
            typeof block.statementEnd === "number" &&
            offset >= block.statementStart &&
            offset <= block.statementEnd,
        );
        if (atStatement.length > 0) {
          best = atStatement.sort((a, b) => a.sourceStart! - b.sourceStart!)[0];
        }
      }

      if (best) {
        if (best.id !== lastHighlightedBlockId) {
          // Clear first so a click on a nested block replaces the parent's
          // glow at any depth instead of stacking on top of it.
          clearBlockHighlight();
          lastHighlightedBlockId = best.id;
          highlightSubtree(best, false);
        }
      } else {
        clearBlockHighlight();
      }
    }, REVERSE_SYNC_DEBOUNCE_MS);
  });

  const themeToggleButton = document.getElementById(
    "theme-toggle-btn",
  ) as HTMLButtonElement | null;
  if (!themeToggleButton) {
    throw new Error("The theme toggle button must exist.");
  }

  const applyTheme = (theme: "light" | "dark") => {
    document.body.classList.toggle("dark", theme === "dark");
    workspace.setTheme(theme === "dark" ? pybricksDark : pybricksTheme);
    workspace.render();
    editor.setTheme(theme);
    themeToggleButton.setAttribute(
      "aria-label",
      theme === "dark" ? "Switch to light theme" : "Switch to dark theme",
    );
    localStorage.setItem("theme", theme);
  };

  themeToggleButton.addEventListener("click", () => {
    applyTheme(document.body.classList.contains("dark") ? "light" : "dark");
  });

  applyTheme(localStorage.getItem("theme") === "dark" ? "dark" : "light");

  const onSplitterMouseMove = (event: MouseEvent) => {
    const width = Math.max(
      MIN_EDITOR_WIDTH_PX,
      Math.min(
        window.innerWidth * MAX_EDITOR_WIDTH_RATIO,
        window.innerWidth - event.clientX,
      ),
    );
    editorContainer.style.width = `${width}px`;
    editor.layout();
    Blockly.svgResize(workspace);
  };

  const onSplitterMouseUp = () => {
    document.removeEventListener("mousemove", onSplitterMouseMove);
    document.removeEventListener("mouseup", onSplitterMouseUp);
    document.body.classList.remove("resizing");
  };

  splitter.addEventListener("mousedown", (event: MouseEvent) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    document.body.classList.add("resizing");
    document.addEventListener("mousemove", onSplitterMouseMove);
    document.addEventListener("mouseup", onSplitterMouseUp);
  });

  const resizeObserver = new ResizeObserver(() => {
    Blockly.svgResize(workspace);
    editor.layout();
  });
  resizeObserver.observe(sidebarContainer);

  // main.py opens as the only tab on load, matching the pre-tabs behaviour.
  tabBar.open("main.py");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startWorkspace, { once: true });
} else {
  startWorkspace();
}
