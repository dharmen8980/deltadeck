// The samples warmHighlighter tokenizes: a short text in each of the most common grammars.
import type { ShikiLang } from "@/lib/highlight/languages";

/** The grammars warmed at idle after the app's first paint: the most common ones. */
export const WARM_SAMPLES: [ShikiLang, string][] = [
  [
    "python",
    'from __future__ import annotations\nimport os\n\n\n@dataclass\nclass Item(Base):\n    """Doc."""\n\n    name: str = "x"\n\n    def run(self, n: int = 0) -> list[str]:\n        # comment\n        if n > 1 and self.name:\n            return [f"{self.name}-{i}" for i in range(n)]\n        raise ValueError(r"\\d+")\n',
  ],
  [
    "typescript",
    'import { a, type B } from "./b";\n\nexport interface Props<T> {\n  id: number;\n  items?: readonly T[];\n}\n\n/** Doc. */\nexport async function run(x: string, n = 0): Promise<void> {\n  // comment\n  const re = /a+b/g;\n  for (const k of Object.keys({ a: 1 })) console.log(`${k}:${n}`, re);\n  await new Promise((r) => setTimeout(r, 0));\n}\n',
  ],
  [
    "tsx",
    '"use client";\nimport { useState } from "react";\n\nexport function View({ title }: { title: string }) {\n  const [n, setN] = useState(0);\n  // comment\n  return (\n    <div className="p-2" onClick={() => setN(n + 1)}>\n      {title ? <span>{`${title}: ${n}`}</span> : null}\n    </div>\n  );\n}\n',
  ],
  ["markdown", "# Title\n\nSome *text* with `code` and a [link](x.md).\n\n- item\n- **bold**\n\n| a | b |\n|---|---|\n| 1 | 2 |\n"],
  ["json", '{\n  "name": "x",\n  "n": 1,\n  "ok": true,\n  "list": [null, 2.5]\n}\n'],
];
