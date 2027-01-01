// The example Copy for AI prompt shown (and copyable) in How it works.
export const PROMPT = `Review feedback on recent changes. For each item, revise as noted.

## src/parser.ts

### 1. Line 5-6 · Parser > parse (edited)

\`\`\`diff
-    const files = this.walk(root);
-    return files.map((f) => this.read(f));
+    const files = this.walk(root, { cache: true });
+    return this.readAll(files);
\`\`\`

Note: keep the old read() for single files.`;
