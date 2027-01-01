import { ClipboardCopy } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { Section } from "@/components/layout/section";
import { PROMPT } from "@/content/prompt";
import { STEPS } from "@/content/steps";

export function HowItWorks() {
  return (
    <Section
      id="how"
      title="How it works"
      intro="Your agent edited twelve files. You want to read what changed, not the whole repository."
    >
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(({ icon: Icon, title, body }, i) => (
          <li key={title} className="relative rounded-xl border bg-card p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-300">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                Step {i + 1}
              </span>
            </div>
            <h3 className="mt-4 font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {body}
            </p>
          </li>
        ))}
      </ol>
      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-3 text-sm leading-6 text-muted-foreground">
          <h3 className="text-base font-semibold text-foreground">
            What lands in your agent
          </h3>
          <p>
            One markdown prompt. Each item has its location, whether it was
            added, edited or removed, a diff of the old and new text, and your
            note.
          </p>
          <p>
            Paths are relative to the git repository, so an agent running at the
            repo root finds the files. Code items carry the line range and the
            enclosing symbol.
          </p>
        </div>
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center gap-2 border-b px-3 py-1.5 text-xs text-muted-foreground">
            <ClipboardCopy className="size-3.5" aria-hidden />
            <span className="flex-1">Copied prompt</span>
            <CopyButton text={PROMPT} label="Copy the example prompt" />
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-5">
            <code>
              {PROMPT.split("\n").map((line, i) => (
                <span
                  key={i}
                  className={
                    line.startsWith("+")
                      ? "block text-emerald-700 dark:text-emerald-400"
                      : line.startsWith("-")
                        ? "block text-red-700 dark:text-red-400"
                        : line.startsWith("#")
                          ? "block font-semibold"
                          : "block"
                  }
                >
                  {line || " "}
                </span>
              ))}
            </code>
          </pre>
        </div>
      </div>
    </Section>
  );
}
