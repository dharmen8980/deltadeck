"use client";

// A tree of the Hidden files dialog's rows with a roving tabindex: Up/Down/Home/End move, Right/Left
// expand, collapse or go to the parent, Space toggles the eye, Enter opens (or expands).

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronRightIcon, FolderIcon, LockIcon } from "lucide-react";
import { FileKindIcon } from "@/components/file-icon";
import { HiddenCheck } from "@/components/hiding/hidden-check";
import { findNode, keysOf, nextVisible, safeId, type NodeIcon, type TNode } from "@/lib/hiding/hidden-tree";
import { cn } from "@/lib/utils";

function Icon({ icon }: { icon: NodeIcon }) {
  if (!icon) return null;
  if (icon.kind === "lock") return <LockIcon className="size-3.5" aria-label="protected" />;
  if (icon.kind === "folder") return <FolderIcon className="size-4" />;
  if (icon.kind === "pattern") return <span className="font-mono text-[10px]">*</span>;
  return <FileKindIcon kind={icon.fileKind} className="size-4" />;
}

/** Row indent: per tree level, plus the first level's. */
const LEVEL_REM = 1.25;
const BASE_REM = 0.5;
const indent = (level: number) => ({ paddingLeft: `${level * LEVEL_REM + BASE_REM}rem` });

export function RowTree({ label, nodes }: { label: string; nodes: TNode[] }) {
  const [active, setActive] = useState<string | null>(null);
  const ref = useRef<HTMLUListElement>(null);
  const keys = keysOf(nodes);
  const activeKey = active && keys.includes(active) ? active : (keys[0] ?? null);

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const li = e.target as HTMLElement;
    if (li.getAttribute("role") !== "treeitem" || !ref.current) return;
    const node = findNode(nodes, li.dataset.key ?? "");
    if (!node) return;
    const all = Array.from(ref.current.querySelectorAll<HTMLElement>('[role="treeitem"]'));
    const i = all.indexOf(li);
    const focus = (el: HTMLElement | null | undefined) => el?.focus();
    switch (e.key) {
      case "ArrowDown":
        focus(all[i + 1]);
        break;
      case "ArrowUp":
        focus(all[i - 1]);
        break;
      case "Home":
        focus(all[0]);
        break;
      case "End":
        focus(all[all.length - 1]);
        break;
      case "ArrowRight":
        if (node.onExpand && !node.expanded) node.onExpand(true);
        else if (node.expanded) focus(all[i + 1]);
        break;
      case "ArrowLeft":
        if (node.onExpand && node.expanded) node.onExpand(false);
        else focus(li.parentElement?.closest<HTMLElement>('[role="treeitem"]'));
        break;
      case " ":
        if (node.check && !node.check.disabled) node.check.onChange(nextVisible(node.check));
        break;
      case "Enter":
        node.onActivate?.();
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  const render = (list: TNode[], level: number): ReactNode =>
    list.map((n) => {
      if (n.note) {
        return (
          <li
            key={n.key}
            role="none"
            className={cn("py-1 text-xs", n.noteError ? "text-destructive" : "text-muted-foreground italic")}
            style={indent(level)}
          >
            {n.note}
          </li>
        );
      }
      const hintId = n.hint ? safeId(`${n.key}-hint`) : undefined;
      return (
        <li
          key={n.key}
          role="treeitem"
          aria-level={level + 1}
          aria-expanded={n.onExpand ? Boolean(n.expanded) : undefined}
          aria-selected={false}
          aria-label={[n.title ?? (n.code ? "" : n.name), n.hint].filter(Boolean).join(", ")}
          data-key={n.key}
          tabIndex={n.key === activeKey ? 0 : -1}
          onFocus={(e) => {
            if (e.target === e.currentTarget) setActive(n.key);
          }}
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex min-h-7 items-center gap-2 rounded-md pr-1 hover:bg-muted/60" style={indent(level)}>
            {n.check ? <HiddenCheck spec={n.check} describedBy={hintId} /> : <span className="size-4 shrink-0" />}
            <span className="flex size-4 shrink-0 items-center justify-center text-muted-foreground">
              <Icon icon={n.icon} />
            </span>
            <button
              type="button"
              tabIndex={-1}
              title={n.title}
              className="flex min-w-0 flex-1 items-center gap-1.5 py-1 text-left"
              onClick={n.onActivate}
            >
              <span className="min-w-0 truncate">
                {n.code ? <code className="text-xs">{n.name}</code> : n.name}
                {n.sub ? <span className="ml-1.5 text-xs text-muted-foreground">{n.sub}</span> : null}
              </span>
              {n.hint ? (
                <span id={hintId} className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">
                  {n.hint}
                </span>
              ) : (
                <span className="ml-auto" />
              )}
              {n.onExpand ? (
                <ChevronRightIcon
                  className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", n.expanded && "rotate-90")}
                  aria-hidden
                />
              ) : (
                <span className="size-3.5 shrink-0" />
              )}
            </button>
          </div>
          {n.expanded && n.children ? <ul role="group">{render(n.children, level + 1)}</ul> : null}
        </li>
      );
    });

  return (
    <ul ref={ref} role="tree" aria-label={label} className="space-y-px" onKeyDown={onKeyDown}>
      {render(nodes, 0)}
    </ul>
  );
}
