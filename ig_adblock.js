/**
 * Quantumult X - Instagram 网页版去广告 & 去 "Use the app" 横幅
 */

const headers = Object.assign({}, $response.headers || {});
let body = $response.body;

if (!body) {
  $done({});
} else {
  const ct = headers["Content-Type"] || headers["content-type"] || "";
  const isHtml = ct.includes("text/html") || body.includes("</head>");

  if (isHtml) {
    // 1. 直接在脚本中移除 CSP 响应头并写入调试标记 x-qx-ig: 1
    for (const key of Object.keys(headers)) {
      if (/^content-security-policy/i.test(key) || /^content-length$/i.test(key)) {
        delete headers[key];
      }
    }
    headers["x-qx-ig"] = "1";

    // 2. 提取页面原生 nonce，保证脚本在 Safari 下正常执行
    const nonceMatch = body.match(/nonce=["']([^"']+)["']/i);
    const nonceAttr = nonceMatch ? ` nonce="${nonceMatch[1]}"` : "";

    const injectCode = `<script${nonceAttr}>
(function(){
  window.__qxIgAdblock = true;
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(function(regs){
      regs.forEach(function(r){ r.unregister(); });
    }).catch(function(){});
  }

  var AD_LABELS = { "Ad": 1, "Sponsored": 1, "赞助": 1, "广告": 1 };
  var APP_LABELS = { "Use the app": 1, "Open app": 1, "Use the Instagram app": 1, "使用应用": 1, "打开应用": 1 };

  function findAdCard(el) {
    var art = el.closest && el.closest("article");
    if (art) return art;
    var curr = el.parentElement;
    for (var i = 0; i < 14 && curr && curr !== document.body; i++) {
      var rect = curr.getBoundingClientRect();
      if (rect.height > 260 && rect.height < 1600 && rect.width >= window.innerWidth * 0.85) {
        if (curr.querySelector("img, video") && !curr.querySelector("main") && !curr.querySelector("a[href='/explore/']")) {
          return curr;
        }
      }
      curr = curr.parentElement;
    }
    return null;
  }

  function cleanDom() {
    if (!document.body) return;
    var els = document.querySelectorAll("span, a, div, button");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.children.length > 0) continue;
      var txt = (el.textContent || "").trim();
      if (!txt) continue;

      if (AD_LABELS[txt]) {
        var card = findAdCard(el);
        if (card && card.style.display !== "none") {
          card.style.setProperty("display", "none", "important");
        }
      } else if (APP_LABELS[txt]) {
        var bar = el.parentElement;
        for (var j = 0; j < 6 && bar && bar !== document.body; j++) {
          var rect = bar.getBoundingClientRect();
          var isNav = bar.querySelector("a[href='/'], a[href='/explore/'], a[href='/reels/']");
          if (!isNav && rect.width >= window.innerWidth * 0.7 && rect.height >= 26 && rect.height <= 110) {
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

  var timer = null;
  function scheduleClean() {
    if (timer) return;
    timer = setTimeout(function() {
      timer = null;
      cleanDom();
    }, 80);
  }

  document.addEventListener("DOMContentLoaded", cleanDom);
  window.addEventListener("scroll", scheduleClean, { passive: true });
  var obs = new MutationObserver(scheduleClean);
  obs.observe(document.documentElement, { childList: true, subtree: true });
})();
</script>`;

    if (body.includes("</head>")) {
      body = body.replace("</head>", () => injectCode + "</head>");
    } else if (body.includes("</body>")) {
      body = body.replace("</body>", () => injectCode + "</body>");
    }

    $done({ headers, body });
  } else {
    // 3. 过滤 /api/graphql/ 与信息流接口返回数据中的广告节点
    try {
      const prefix = body.startsWith("for (;;);") ? "for (;;);" : "";
      const raw = prefix ? body.slice(prefix.length) : body;

      if (raw.includes("\n")) {
        const cleaned = raw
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
        body = prefix + cleaned;
      } else {
        const obj = JSON.parse(raw);
        stripJsonAds(obj);
        body = prefix + JSON.stringify(obj);
      }
    } catch (e) {}

    $done({ body });
  }
}

function isAdItem(item) {
  if (!item || typeof item !== "object") return false;
  if (item.ad || item.ad4ad_in_webfeed || item.ad_id || item.is_ad || item.injected) return true;
  if (item.node) {
    const n = item.node;
    if (n.ad || n.ad4ad_in_webfeed || n.ad_id || n.is_ad) return true;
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
      if (isAdItem(data[i])) data.splice(i, 1);
      else stripJsonAds(data[i]);
    }
    return;
  }
  for (const key of Object.keys(data)) {
    const val = data[key];
    if (Array.isArray(val) && (key === "edges" || key === "feed_items" || key === "items" || key === "reels")) {
      data[key] = val.filter((item) => !isAdItem(item));
      data[key].forEach((item) => stripJsonAds(item));
    } else if (val && typeof val === "object") {
      stripJsonAds(val);
    }
  }
}
