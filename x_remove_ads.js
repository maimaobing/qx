/*
 * Quantumult X - X (x.com) 去广告 + 去推荐关注 + 去热搜广告
 */

let body = $response.body;

if (!body) {
  $done({});
} else {
  try {
    let obj = JSON.parse(body);

    // 递归清理数组中的广告与推荐模块
    function cleanData(data) {
      if (!data || typeof data !== "object") return;

      if (Array.isArray(data)) {
        for (let i = data.length - 1; i >= 0; i--) {
          const item = data[i];
          if (shouldRemove(item)) {
            data.splice(i, 1);
          } else {
            cleanData(item);
          }
        }
      } else {
        for (const key in data) {
          if (Object.prototype.hasOwnProperty.call(data, key)) {
            cleanData(data[key]);
          }
        }
      }
    }

    // 判断是否为需要移除的条目
    function shouldRemove(item) {
      if (!item || typeof item !== "object") return false;

      // 1. 匹配 entryId（涵盖信息流广告、热搜广告、推荐关注、推荐订阅）
      if (typeof item.entryId === "string") {
        const id = item.entryId.toLowerCase();
        if (
          id.startsWith("promoted-") ||
          id.includes("promoted-tweet") ||
          id.includes("promoted-trend") ||
          id.startsWith("who-to-follow-") ||
          id.startsWith("who-to-subscribe-") ||
          id.startsWith("whotofollow")
        ) {
          return true;
        }
      }

      // 2. 匹配 GraphQL 中的推广元数据（信息流推文 & 右侧热搜趋势）
      if (
        item.promotedMetadata ||
        item.content?.itemContent?.promotedMetadata ||
        item.item?.itemContent?.promotedMetadata
      ) {
        return true;
      }

      // 3. 匹配 v2 guide.json 中的热搜趋势广告
      if (item.content?.item?.content?.trend?.promotedMetadata) {
        return true;
      }

      // 4. 匹配部分信息流内嵌的“推荐关注”模块类型
      if (item.content?.clientEventInfo?.component === "suggest_who_to_follow") {
        return true;
      }

      return false;
    }

    cleanData(obj);
    $done({ body: JSON.stringify(obj) });
  } catch (e) {
    console.log("X净化脚本解析失败: " + e);
    $done({});
  }
}
