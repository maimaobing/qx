/**
 * Quantumult X - Instagram 移动端网页去广告 & 去 "Use the app" 横幅
 */

let body = $response.body;

if (!body) {
  $done({});
} else if (body.includes("</html>") || body.includes("</body>")) {
  // 提取页面原生 nonce 属性，确保注入脚本在 Safari 严格 CSP 下正常执行
  const nonceMatch = body.match(/<script[^>]+nonce=["']([^"']+)["']/i);
  const nonceAttr = nonceMatch ? ` nonce="${nonceMatch[1]}"` : "";

  const injectScript = `
<script${nonceAttr}>
(function() {
  // 注销 Service Worker，避免浏览器从本地缓存加载旧页面绕过代理
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(function(regs) {
      regs.forEach(function(r) { r.unregister(); });
    });
  }

  const AD_TEXTS = new Set(["Ad", "Sponsored", "赞助", "广告"]);
  const APP_TEXTS = new Set(["Use the app", "Open app", "使用应用", "打开应用"]);

  function findPostCard(el) {
    const article = el.closest("article");
    if (article) return article;

    // 向上查找包含完整帖子内容（宽度接近全屏、高度大于 280px 且包含操作栏图标）的最内层卡片容器
    let curr = el.parentElement;
    for (let i = 0; i < 14 && curr && curr !== document.body; i++) {
      const rect = curr.getBoundingClientRect();
      if (rect.width >= window.innerWidth * 0.85 && rect.height >= 280 && curr.querySelectorAll("svg").length >= 3) {
        return curr;
      }
      curr = curr.parentElement;
    }
    return null;
  }

  function cleanPage() {
    const nodes = document.querySelectorAll("span, a, div, button");
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.children.length > 0) continue;
      const text = el.textContent.trim();

      if (AD_TEXTS.has(text)) {
        const card = findPostCard(el);
        if (card && card.style.display !== "none") {
          card.style.setProperty("display", "none", "important");
        }
      } else if (APP_TEXTS.has(text)) {
        let bar = el.parentElement;
        for (let j = 0; j < 6 && bar && bar !== document.body; j++) {
          const rect = bar.getBoundingClientRect();
          const isNavBar = bar.querySelector("a[href='/'], a[href='/explore/'], a[href='/reels/']");
          if (!isNavBar && rect.width >= window.innerWidth * 0.75 && rect.height >= 28 && rect.height <= 90) {
            if (bar.style.display !== "none") {
              bar.style.setProperty("display", "none", "important");
            }
            break;
          }
          bar = bar.parentElement;
        }
      }
    }
  }

  cleanPage();
  const observer = new MutationObserver(cleanPage);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("scroll", cleanPage, { passive: true });
})();
</script>
`;

  if (body.includes("</body>")) {
    body = body.replace("</body>", injectScript + "</body>");
  } else {
    body += injectScript;
  }
  $done({ body });
} else {
  // 过滤 GraphQL / Timeline 返回的 JSON 广告节点
  try {
    if (body.includes("\n")) {
      body = body
        .split("\n")
        .map((line) => {
          if (!line.trim()) return line;
          try {
            const obj = JSON.parse(line);
            stripJsonAds(obj);
            return JSON.stringify(obj);
          } catch (e) {
            return line;
          }
        })
        .join("\n");
    } else {
      const obj = JSON.parse(body);
      stripJsonAds(obj);
      body = JSON.stringify(obj);
    }
  } catch (e) {}
  $done({ body });
}

function isAdNode(item) {
  if (!item || typeof item !== "object") return false;
  if (item.ad || item.ad_id || item.is_ad || item.injected) return true;
  if (item.node) {
    const n = item.node;
    if (n.ad || n.ad_id || n.is_ad) return true;
    if (n.media && (n.media.injected || n.media.ad_id || n.media.is_ad)) return true;
  }
  if (item.media_or_ad && (item.media_or_ad.injected || item.media_or_ad.ad_id)) return true;
  if (item.media && (item.media.injected || item.media.ad_id)) return true;
  return false;
}

function stripJsonAds(data) {
  if (!data || typeof data !== "object") return;
  if (Array.isArray(data)) {
    for (let i = data.length - 1; i >= 0; i--) {
      if (isAdNode(data[i])) data.splice(i, 1);
      else stripJsonAds(data[i]);
    }
    return;
  }
  for (const key of Object.keys(data)) {
    const val = data[key];
    if (Array.isArray(val) && (key === "edges" || key === "feed_items" || key === "items" || key === "reels")) {
      data[key] = val.filter((item) => !isAdNode(item));
      data[key].forEach((item) => stripJsonAds(item));
    } else if (val && typeof val === "object") {
      stripJsonAds(val);
    }
  }
}
