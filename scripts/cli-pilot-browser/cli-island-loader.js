const root = document.querySelector("[data-cli-copy]");
const panel = root?.querySelector("[data-cli-copy-panel]");
const moduleUrl = root?.dataset.cliCopy;

if (panel && /^\/assets\/cli-copy-install\.[a-f0-9]{64}\.js$/.test(moduleUrl ?? "")) {
  let loading = false;
  const loadIsland = async () => {
    if (!panel.open || loading) return;
    loading = true;
    try {
      const { mountCopyInstall } = await import(moduleUrl);
      mountCopyInstall(root);
      panel.removeEventListener("toggle", loadIsland);
    } catch {
      // The rendered commands and manual-copy instructions remain usable.
      loading = false;
    }
  };
  panel.addEventListener("toggle", loadIsland);
  void loadIsland();
}
