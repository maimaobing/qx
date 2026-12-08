/**
 * Quantumult X - Instagram 网页版去广告 & 去 "Use the app" 横幅（防白屏修复版）
 */

const headers = Object.assign({}, $response.headers || {});
let body = $response.body;
const ct = headers["Content-Type"] || headers["content-type"] || "";

if (body && (ct.includes("text/html") || body.includes("</head>"))) {
  // 1. 移除 CSP 响应头并添加验证标识
  for (const key of Object.keys(headers)) {
    if (/^content-security-policy/i.test(key) || /^content-length$/i.test(key)) {
      delete headers[key];
    }
  }
  headers["x-qx-ig"] = "2";

  // 2. 提取页面原生 nonce
  const nonceMatch = body.match(/nonce=["']([^"']+)["']/i);
  const nonceAttr = nonceMatch ? ` nonce="${nonceMatch[1]}"` : "";

  const injectCode = `<script${nonceAttr}>
(function(){
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(function(regs){
      regs.forEach(function(r){ r.unregister(); });
    }).catch(function(){});
  }

  var AD_LABELS = { "Ad": 1, "Sponsored": 1, "赞助": 1, "广告": 1 };
  var APP_LABELS = { "Use the app": 1, "Open app": 1, "Use the Instagram app": 1, "使用应用": 1, "打开应用": 1 };

  function collapseCard(card) {
    if (!card || card.dataset.qxAdHidden === "1") return;
    card.dataset.qxAdHidden = "1";
    card.style.setProperty("height", "0px", "important");
    card.style.setProperty("min-height", "0px", "important");
    card.style.setProperty("max-height", "0px", "important");
    card.style.setProperty("overflow", "hidden", "important");
    card.style.setProperty("margin", "0px", "important");
    card.style.setProperty("padding", "0px", "important");
    card.style.setProperty("border", "0px", "important");
    card.style.setProperty("opacity", "0", "important");
    card.style.setProperty("pointer-events", "none", "important");
  }

  function findSingleAdCard(el) {
    var elRect = el.getBoundingClientRect();
    if (elRect.height === 0 || elRect.width === 0) return null;

    // 优先匹配 <article>，且要求 Ad 标签位于帖子顶部 130px 标题区，防止误伤正文/评论
    var art = el.closest && el.closest("article");
    if (art) {
      var artRect = art.getBoundingClientRect();
      if (elRect.top - artRect.top >= 0 && elRect.top - artRect.top <= 130) {
        return art;
      }
      return null;
    }

    // 非 <article> 结构时，向上找单条帖子容器，严禁选中包含多条帖子的外层列表
    var curr = el.parentElement;
    for (var i = 0; i < 12 && curr && curr !== document.body; i++) {
      if (curr.tagName === "MAIN" || curr.tagName === "SECTION" || curr.querySelector("main, nav, footer")) {
        break;
      }
      if (curr.querySelectorAll("article").length > 1) {
        break;
      }
      var rect = curr.getBoundingClientRect();
      var topOffset = elRect.top - rect.top;

      // Ad 标签一旦距离当前容器顶部超过 130px，说明已经越界到外层列表，立即停止
      if (topOffset > 130) break;

      if (rect.height >= 260 && rect.height <= 1400 && rect.width >= window.innerWidth * 0.85) {
        var moreBtns = curr.querySelectorAll("svg[aria-label*='More'], svg[aria-label*='更多']").length;
        if (moreBtns <= 1 && curr.querySelector("img, video")) {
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
        var card = findSingleAdCard(el);
        if (card) collapseCard(card);
      } else if (APP_LABELS[txt]) {
        var bar = el.parentElement;
        for (var j = 0; j < 6 && bar && bar !== document.body; j++) {
          var rect = bar.getBoundingClientRect();
          var isNav = bar.querySelector("a[href='/'], a[href='/explore/'], a[href='/reels/'], main");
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
    }, 100);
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
  $done({});
}
