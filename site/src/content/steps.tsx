import { ClipboardCopy, Hand, Layers, StepForward } from "lucide-react";
import { Kbd } from "@/components/layout/kbd";

// The four How it works cards, in order (numbered "Step 1".."Step 4").
export const STEPS = [
  {
    icon: Layers,
    title: "The deck",
    body: (
      <>
        Every change since you last looked, across the folder.{" "}
        <strong className="font-medium text-foreground">What&apos;s new</strong>{" "}
        lists them, newest first. Files you have not seen get a dot.
      </>
    ),
  },
  {
    icon: StepForward,
    title: "Flip through",
    body: (
      <>
        Open a file and the changes are highlighted in place. <Kbd>n</Kbd> and{" "}
        <Kbd>p</Kbd> jump to the next and previous change.
      </>
    ),
  },
  {
    icon: Hand,
    title: "Pick cards",
    body: (
      <>
        <Kbd>b</Kbd> puts a change in the review basket, with a note if you
        like. <Kbd>c</Kbd> copies just that one change.
      </>
    ),
  },
  {
    icon: ClipboardCopy,
    title: "Deal back",
    body: (
      <>
        <strong className="font-medium text-foreground">Copy for AI</strong>{" "}
        builds one prompt with a diff and your note per change. Paste it into
        your agent.
      </>
    ),
  },
];
