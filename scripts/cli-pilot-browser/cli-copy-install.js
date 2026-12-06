export function mountCopyInstall(root) {
  const commands = root.querySelector("pre code");
  const controls = root.querySelector("[data-cli-copy-controls]");
  const button = root.querySelector("[data-cli-copy-button]");
  const status = root.querySelector("[data-cli-copy-status]");
  if (!commands || !controls || !button || !status || !navigator.clipboard?.writeText) return;

  button.addEventListener("click", async () => {
    status.textContent = "";
    try {
      await navigator.clipboard.writeText(commands.textContent.trim());
      status.textContent = status.dataset.success;
    } catch {
      status.textContent = status.dataset.error;
    }
  });
  controls.hidden = false;
}
