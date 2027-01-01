export const FAQ = [
  {
    q: "Is my code sent anywhere?",
    a: "No. A small server on 127.0.0.1 reads the folder and your browser or the desktop app shows it. Nothing goes over the network.",
  },
  {
    q: "Does it call an AI?",
    a: "No. Copy for AI puts a prompt on your clipboard. You paste it into the agent you already use.",
  },
  {
    q: "Does it edit my files?",
    a: "Only when you do. Files open read-only; pressing Edit opens an editor, and file management comes with version history and undo. Start it with --read-only, or turn off Allow editing in the desktop app's menu, to remove editing altogether.",
  },
  {
    q: "Why is the Mac app unsigned?",
    a: "It is an early project without an Apple Developer account yet. The install script downloads the app with curl, so macOS shows no prompt. For a browser download, see Direct download above.",
  },
  {
    q: "Which files does it show?",
    a: "Markdown, .mmd diagrams, Word .docx, source code, plain text and logs, JSON, CSV, xlsx, images and PDFs. Change highlights cover markdown, .docx, code and text.",
  },
];
