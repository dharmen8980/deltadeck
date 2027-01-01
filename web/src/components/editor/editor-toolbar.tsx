"use client";

import { Columns2Icon, EyeIcon, HistoryIcon, Loader2Icon, PencilIcon, SaveIcon, SearchIcon, UploadIcon, WrapTextIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TooltipButton } from "@/components/common/tooltip-button";
import { WithTooltip } from "@/components/common/with-tooltip";
import type { EditorMode } from "@/hooks/editor/use-editor-prefs";
import type { JsonProblem } from "@/lib/edit/json-problem";
import { COMMON_MESSAGES } from "@/lib/messages/common";
import { JsonStatus } from "./json-status";

export interface EditorToolbarProps {
  /** md / mmd: the Editor / Split / Preview switch */
  hasPreview: boolean;
  mode: EditorMode;
  onMode: (m: EditorMode) => void;
  wrap: boolean;
  onWrap: (w: boolean) => void;
  onFind: () => void;
  /** JSON files once loaded: the live check (null problem = valid) */
  json: { problem: JsonProblem | null } | null;
  onGotoJson: (p: JsonProblem) => void;
  uploading: boolean;
  saving: boolean;
  dirty: boolean;
  loaded: boolean;
  /** protected files keep no history */
  showHistory: boolean;
  onHistory: () => void;
  onSave: () => void;
  onExit: () => void;
}

export function EditorToolbar(p: EditorToolbarProps) {
  return (
    <div role="toolbar" aria-label="Editor" className="flex shrink-0 flex-wrap items-center gap-1 border-b bg-muted/30 px-2 py-1">
      {p.hasPreview ? (
        <ToggleGroup
          type="single"
          size="sm"
          variant="outline"
          value={p.mode}
          onValueChange={(v) => v && p.onMode(v as EditorMode)}
          aria-label="Layout"
        >
          <ToggleGroupItem value="editor" aria-label="Editor only">
            <PencilIcon /> <span className="hidden sm:inline">Editor</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="split" aria-label="Editor and preview">
            <Columns2Icon /> <span className="hidden sm:inline">Split</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="preview" aria-label="Preview only">
            <EyeIcon /> <span className="hidden sm:inline">Preview</span>
          </ToggleGroupItem>
        </ToggleGroup>
      ) : null}
      <WithTooltip tip="Wrap long lines">
        <Toggle size="sm" pressed={p.wrap} onPressedChange={p.onWrap} aria-label="Wrap long lines">
          <WrapTextIcon />
        </Toggle>
      </WithTooltip>
      <TooltipButton label="Find and replace (⌘F)" onClick={p.onFind}>
        <SearchIcon />
      </TooltipButton>
      {p.json ? <JsonStatus problem={p.json.problem} onGoto={p.onGotoJson} /> : null}
      {p.uploading ? (
        <span className="ml-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
          <UploadIcon className="size-3.5" /> uploading...
        </span>
      ) : null}
      <div className="flex-1" />
      <span className="mr-1 hidden text-xs text-muted-foreground sm:inline" aria-live="polite">
        {p.saving ? COMMON_MESSAGES.saving : p.dirty ? "Unsaved changes" : p.loaded ? "All changes saved" : ""}
      </span>
      {p.showHistory ? (
        <TooltipButton label="Version history" onClick={p.onHistory}>
          <HistoryIcon />
        </TooltipButton>
      ) : null}
      <Button size="sm" variant={p.dirty ? "default" : "outline"} onClick={p.onSave} disabled={!p.loaded || p.saving}>
        {p.saving ? <Loader2Icon className="animate-spin" /> : <SaveIcon />} Save
        <kbd className="ml-1 hidden font-mono text-[10px] opacity-70 md:inline">⌘S</kbd>
      </Button>
      <Button size="sm" variant="ghost" onClick={p.onExit}>
        Done
      </Button>
    </div>
  );
}
