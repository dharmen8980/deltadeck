"use client";

import { useId, useState } from "react";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api";
import { addRule, appliedSummary } from "@/lib/hiding/api";

/** The dialog's footer: add a pattern to hide (an error shows under the field), and how patterns work. */
export function AddPatternForm({
  root,
  enabled,
  maxLength,
  onAdded,
}: {
  root: string;
  enabled: boolean;
  maxLength?: number;
  /** a pattern was added: refetch the listing */
  onAdded: () => void;
}) {
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const inputErrorId = useId();

  const addPattern = async () => {
    const v = input.trim();
    if (!v || adding) return;
    setAdding(true);
    try {
      const res = await addRule(root, v);
      setInput("");
      setInputError(null);
      const summary = appliedSummary(res.applied);
      if (summary) toast(summary);
      onAdded();
    } catch (e) {
      setInputError(errorMessage(e));
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-1.5 border-t pt-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void addPattern();
        }}
      >
        <Input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setInputError(null);
          }}
          placeholder="*.log, fixtures, /docs/old"
          maxLength={maxLength}
          disabled={!enabled || adding}
          aria-label="Pattern to hide"
          aria-invalid={!!inputError}
          aria-describedby={inputError ? inputErrorId : undefined}
          className="font-mono text-xs"
        />
        <Button type="submit" size="sm" disabled={!enabled || adding || !input.trim()}>
          <PlusIcon /> Add
        </Button>
      </form>
      {inputError ? (
        <p id={inputErrorId} className="text-xs text-destructive">
          {inputError}
        </p>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Hide a pattern: a name or <code>*.ext</code> hides it at any depth; <code>/path</code> or <code>a/b/c</code> is
        relative to the folder; a trailing <code>/</code> is optional. Case does not matter.
      </p>
      <p className="text-xs text-muted-foreground">
        .git, temp files and DeltaDeck&apos;s data dir are never shown. Protected files open read-only after you
        confirm.
      </p>
    </div>
  );
}
