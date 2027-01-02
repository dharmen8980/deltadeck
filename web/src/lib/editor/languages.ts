// CodeMirror language support per editor language (imported only inside the lazy editor chunk).

import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { yaml } from "@codemirror/lang-yaml";
import { StreamLanguage } from "@codemirror/language";
import { diff as diffMode } from "@codemirror/legacy-modes/mode/diff";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { go } from "@codemirror/legacy-modes/mode/go";
import { jinja2 } from "@codemirror/legacy-modes/mode/jinja2";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { rust } from "@codemirror/legacy-modes/mode/rust";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { standardSQL } from "@codemirror/legacy-modes/mode/sql";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { xml } from "@codemirror/legacy-modes/mode/xml";
import type { Extension } from "@codemirror/state";
import type { EditorLang } from "@/lib/edit/editor-lang";

export function langExtension(lang: EditorLang): Extension {
  switch (lang) {
    case "markdown":
      return markdown({ base: markdownLanguage });
    case "json":
      return json();
    case "python":
      return python();
    case "yaml":
      return yaml();
    case "shell":
      return StreamLanguage.define(shell);
    case "javascript":
      return javascript();
    case "jsx":
      return javascript({ jsx: true });
    case "typescript":
      return javascript({ typescript: true });
    case "tsx":
      return javascript({ typescript: true, jsx: true });
    case "css":
      return css();
    case "html":
      return html();
    case "xml":
      return StreamLanguage.define(xml);
    case "toml":
      return StreamLanguage.define(toml);
    case "sql":
      return StreamLanguage.define(standardSQL);
    case "dockerfile":
      return StreamLanguage.define(dockerFile);
    case "go":
      return StreamLanguage.define(go);
    case "rust":
      return StreamLanguage.define(rust);
    case "diff":
      return StreamLanguage.define(diffMode);
    case "ini":
      return StreamLanguage.define(properties);
    case "jinja":
      return StreamLanguage.define(jinja2);
    default:
      return [];
  }
}
