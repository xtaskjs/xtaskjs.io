(() => {
  const editor = document.querySelector("[data-news-editor]");
  if (!editor) return;

  const textarea = editor.querySelector("textarea");
  const source = editor.querySelector("#news-editor-source");
  const preview = editor.querySelector("#news-editor-preview");
  const status = editor.querySelector("[data-editor-status]");
  const input = editor.querySelector("[data-editor-file]");
  const writeButton = editor.querySelector('[data-editor-mode="write"]');
  const previewButton = editor.querySelector('[data-editor-mode="preview"]');
  let pending;

  const setMode = (previewing) => {
    pending?.abort();
    source.hidden = previewing;
    preview.hidden = !previewing;
    preview.replaceChildren();
    status.textContent = "";
    writeButton.setAttribute("aria-pressed", String(!previewing));
    previewButton.setAttribute("aria-pressed", String(previewing));
  };

  const insert = (value, start, end, selectedFrom = value.length, selectedTo = selectedFrom) => {
    if (textarea.value.length - (end - start) + value.length > textarea.maxLength) {
      status.textContent = editor.dataset.limitError;
      return;
    }
    textarea.setRangeText(value, start, end);
    textarea.focus();
    textarea.setSelectionRange(start + selectedFrom, start + selectedTo);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const format = (kind) => {
    const { selectionStart: start, selectionEnd: end, value } = textarea;
    const selection = value.slice(start, end);
    status.textContent = "";

    if (kind === "bold" || kind === "italic") {
      const delimiter = kind === "bold" ? "**" : "*";
      const before = value.slice(Math.max(0, start - delimiter.length), start);
      const after = value.slice(end, end + delimiter.length);
      const isBold = kind === "italic" && value.slice(Math.max(0, start - 2), start) === "**";
      if (before === delimiter && after === delimiter && !isBold) {
        insert(selection, start - delimiter.length, end + delimiter.length, 0, selection.length);
      } else {
        insert(delimiter + selection + delimiter, start, end, delimiter.length, delimiter.length + selection.length);
      }
      return;
    }

    if (kind === "link") {
      const label = (selection || editor.dataset.linkLabel).replace(/[\[\]\\]/g, "\\$&");
      const address = "https://example.com";
      const head = "[" + label.replace(/\r?\n/g, " ") + "](";
      insert(head + address + ")", start, end, head.length, head.length + address.length);
      return;
    }

    const firstLine = start === 0 ? 0 : value.lastIndexOf("\n", start - 1) + 1;
    const selectionBoundary = end > start && value[end - 1] === "\n" ? end - 1 : end;
    const nextBreak = value.indexOf("\n", selectionBoundary);
    const lastLine = nextBreak === -1 ? value.length : nextBreak;
    const lines = value.slice(firstLine, lastLine);
    if (kind === "code") {
      const longestTildeRun = Math.max(2, ...(lines.match(/~+/g) || []).map((run) => run.length));
      const fence = "~".repeat(longestTildeRun + 1);
      const head = fence + "\n";
      insert(head + lines + "\n" + fence + (nextBreak === -1 ? "\n" : ""), firstLine, lastLine, head.length, head.length + lines.length);
      return;
    }

    const prefix = kind === "heading" ? "## " : kind === "quote" ? "> " : "- ";
    const formatted = lines.split("\n").map((line, index) =>
      (kind === "ordered" ? String(index + 1) + ". " : prefix) + line,
    ).join("\n");
    insert(formatted, firstLine, lastLine);
  };

  const showPreview = async () => {
    setMode(true);
    if (!textarea.value.trim()) {
      status.textContent = editor.dataset.previewEmpty;
      return;
    }

    const request = new AbortController();
    pending = request;
    status.textContent = editor.dataset.previewLoading;
    try {
      const response = await fetch(editor.dataset.previewUrl, {
        method: "POST",
        credentials: "same-origin",
        redirect: "error",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ content: textarea.value }),
        signal: request.signal,
      });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("application/json")) {
        throw new Error("Preview unavailable");
      }
      const result = await response.json();
      if (request.signal.aborted) return;
      if (typeof result.html !== "string") throw new Error("Preview unavailable");
      // The authenticated, same-origin renderer disables embedded HTML and filters links.
      preview.innerHTML = result.html;
      status.textContent = "";
    } catch {
      if (!request.signal.aborted) status.textContent = editor.dataset.previewError;
    } finally {
      if (pending === request) pending = undefined;
    }
  };

  editor.querySelectorAll("[data-editor-controls]").forEach((element) => { element.hidden = false; });
  editor.querySelectorAll("[data-editor-command]").forEach((button) => {
    button.addEventListener("click", () => format(button.dataset.editorCommand));
  });
  writeButton.addEventListener("click", () => setMode(false));
  previewButton.addEventListener("click", showPreview);
  textarea.addEventListener("invalid", () => setMode(false));
  textarea.addEventListener("keydown", (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const key = event.key.toLowerCase();
    if (key !== "b" && key !== "i") return;
    event.preventDefault();
    format(key === "b" ? "bold" : "italic");
  });
  editor.querySelector("[data-editor-import]").addEventListener("click", () => input.click());
  input.addEventListener("change", async () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    setMode(false);
    if (!/\.(?:md|markdown)$/i.test(file.name)) {
      status.textContent = editor.dataset.fileError;
      return;
    }
    if (file.size > textarea.maxLength * 4 + 3) {
      status.textContent = editor.dataset.limitError;
      return;
    }
    try {
      const text = (await file.text()).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
      insert(text, textarea.selectionStart, textarea.selectionEnd);
    } catch {
      status.textContent = editor.dataset.fileError;
    }
  });
})();
