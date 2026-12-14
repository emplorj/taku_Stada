(function () {
  const root = document.getElementById("coappearances");
  if (!root) return;
  const button = root.querySelector("[data-co-toggle]"), panel = root.querySelector("[data-co-panel]");
  let mounted = false, loading = false;
  button.addEventListener("click", async () => {
    if (loading) return;
    const open = panel.hidden || button.dataset.retry === "true";
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? "共演マップを閉じる" : "共演マップを開く";
    if (!open || mounted) return;
    loading = true; button.disabled = true;
    const status = root.querySelector("[data-co-status]");
    status.textContent = "キャラと共演履歴を読み込んでいます…";
    try {
      if (!document.getElementById("coappearance-css")) {
        const link = document.createElement("link");
        link.id = "coappearance-css"; link.rel = "stylesheet";
        link.href = "css/coappearance-map.css?v=20261214-portraits";
        document.head.appendChild(link);
      }
      const module = await import("./coappearance-map.js?v=20261214-portraits");
      await module.mount(root);
      mounted = true; delete button.dataset.retry;
    } catch (error) {
      status.textContent = error.message || "読み込めませんでした。もう一度お試しください。";
      button.textContent = "共演マップを再読み込み"; button.dataset.retry = "true";
    } finally { loading = false; button.disabled = false; }
  });
})();
