import { EyeOff, FileDiff, GitBranch, Search, ShieldCheck, ShoppingBasket, Sparkles } from "lucide-react";

export const FEATURES = [
  {
    icon: FileDiff,
    title: "Changes in the rendered view",
    body: "Edited blocks in amber, new ones in green, removals as a dashed line. In rendered markdown and .docx, and line by line in code and text.",
  },
  {
    icon: Sparkles,
    title: "What's new, folder-wide",
    body: "A feed of every file that changed since you last opened it, with what changed in each, including files git never sees, like git-ignored agent memory, skills and plans. The history stays in the app's data dir, never in your folder.",
  },
  {
    icon: ShoppingBasket,
    title: "Review basket and Copy for AI",
    body: "Pick changes, add a note to each, copy one prompt: diffs, repo-relative paths, line ranges and symbols. Session only, nothing saved.",
  },
  {
    icon: GitBranch,
    title: "Git, read-only",
    body: "See what changed since the last commit with the same highlights, an Uncommitted list with +/- counts, and blame. Nothing is written to the repo.",
  },
  {
    icon: Search,
    title: "Search and autocomplete",
    body: "Project-wide full-text search with folder and type filters. With editing on, the editor completes names from the whole folder.",
  },
  {
    icon: EyeOff,
    title: "Hidden files, handled",
    body: "A short list (.git, node_modules, __pycache__, .venv) is hidden for you, but never files git tracks. Dotfiles like .github and .gitignore are tucked away too. Right-click anything else to hide it. One button lists everything hidden, with an eye to show each item. Git-ignored files stay visible unless you hide them. .env files and private keys stay locked behind a confirm; .env files can then be edited, keys stay read-only.",
  },
  {
    icon: ShieldCheck,
    title: "Local only",
    body: "Nothing leaves your machine. No AI calls, no account, no telemetry. --read-only turns off editing.",
  },
];
