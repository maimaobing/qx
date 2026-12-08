/**
 * Quantumult X - Instagram Web 去广告脚本
 */

let body = $response.body;

if (!body) {
  $done({});
} else {
  try {
    // 兼容 Instagram GraphQL 的多行流式 JSON (NDJSON) 与标准 JSON
    if (body.includes("\n")) {
      const lines = body.split("\n");
      const processed = lines.map((line) => {
        if (!line.trim()) return line;
        try {
          const obj = JSON.parse(line);
          cleanAds(obj);
          return JSON.stringify(obj);
        } catch (e) {
          return line;
        }
      });
      body = processed.join("\n");
    } else {
      const obj = JSON.parse(body);
      cleanAds(obj);
      body = JSON.stringify(obj);
    }
  } catch (err) {
    // 解析失败时原样返回，避免页面白屏
  }

  $done({ body });
}

function isAdItem(item) {
  if (!item || typeof item !== "object") return false;

  // GraphQL edges.node 广告特征
  if (item.node) {
    const n = item.node;
    if (n.ad || n.ad_id || n.is_ad) return true;
    if (n.media && (n.media.injected || n.media.ad_id || n.media.is_ad)) return true;
    if (n.explore_story && n.explore_story.media && n.explore_story.media.injected) return true;
  }

  // v1 timeline / feed_items 广告特征
  if (item.ad || item.ad_id || item.is_ad || item.injected) return true;
  if (item.media_or_ad && (item.media_or_ad.injected || item.media_or_ad.ad_id)) return true;
  if (item.media && (item.media.injected || item.media.ad_id)) return true;

  return false;
}

function cleanAds(data) {
  if (!data || typeof data !== "object") return;

  if (Array.isArray(data)) {
    for (let i = data.length - 1; i >= 0; i--) {
      if (isAdItem(data[i])) {
        data.splice(i, 1);
      } else {
        cleanAds(data[i]);
      }
    }
    return;
  }

  for (const key of Object.keys(data)) {
    const val = data[key];
    if (Array.isArray(val) && (key === "edges" || key === "feed_items" || key === "items" || key === "reels")) {
      data[key] = val.filter((item) => !isAdItem(item));
      data[key].forEach((item) => cleanAds(item));
    } else if (val && typeof val === "object") {
      cleanAds(val);
    }
  }
}
