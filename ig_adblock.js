/**
 * Quantumult X - Instagram 移动端网页去广告 & 去 "Use the app" 横幅
 */

let body = $response.body;

if (body && body.includes("</body>")) {
  const injectScript = `
<script>
(function() {
  const AD_LABELS = new Set(["Ad", "Sponsored", "赞助", "广告"]);
  const APP_PROMPTS = ["Use the app", "Open app", "使用应用", "打开应用"];

  function hideAdsAndBanners() {
    // 1. 隐藏信息流中的赞助广告帖子
    document.querySelectorAll("article").forEach((article) => {
      if (article.dataset.qxAdChecked === "1") return;
      const spans = article.querySelectorAll("span, a");
      for (const el of spans) {
        if (el.children.length === 0 && AD_LABELS.has(el.textContent.trim())) {
          article.style.setProperty("display", "none", "important");
          article.dataset.qxAdChecked = "1";
          break;
        }
      }
    });

    // 2. 隐藏底部的 "Use the app" 提示栏
    document.querySelectorAll("a, button, span, div").forEach((el) => {
      if (el.children.length > 0) return;
      const text = el.textContent.trim();
      if (!APP_PROMPTS.includes(text)) return;

      // 向上查找包含该提示和关闭按钮的横幅容器
      let container = el.parentElement;
      for (let i = 0; i < 5 && container; i++) {
        const rect = container.getBoundingClientRect();
        if (rect.height > 25 && rect.height < 90 && rect.width > 200) {
          container.style.setProperty("display", "none", "important");
          break;
        }
        container = container.parentElement;
      }
    });
  }

  hideAdsAndBanners();
  const observer = new MutationObserver(hideAdsAndBanners);
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
</script>
`;

  body = body.replace("</body>", injectScript + "</body>");
  $done({ body });
} else {
  $done({});
}
