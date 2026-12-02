"use strict";

(() => {
  const stats = document.querySelector("#forecast-stats");
  const visits = stats.querySelector("#forecast-visits");
  const likes = stats.querySelector("#forecast-likes");
  const likeButton = stats.querySelector("button");
  const status = stats.querySelector("#forecast-stats-status");
  const format = new Intl.NumberFormat("zh-CN");
  const maxBatch = 100;
  let displayedVisits = 0;
  let displayedLikes = 0;
  let queuedLikes = 0;
  let timer;
  let sendsInProgress = 0;

  async function record(event, count) {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
      byte.toString(16).padStart(2, "0")).join("");
    const query = new URLSearchParams({ event, count, id });
    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      try {
        const response = await fetch(`./api/enso-stats?${query}`, {
          method: "POST", cache: "no-store", keepalive: true, signal: controller.signal,
        });
        if (response.status === 429) return "访问量较大，统计接口暂忙。";
        if ((!response.ok && response.status < 500) || response.status === 503) break;
        if (!response.ok) throw new Error("统计接口暂不可用");
        const counts = await response.json();
        displayedVisits = Math.max(displayedVisits, counts.visits);
        displayedLikes = Math.max(displayedLikes, counts.likes);
        visits.textContent = format.format(displayedVisits);
        likes.textContent = format.format(displayedLikes);
        return "";
      } catch {
        if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 300));
      } finally {
        clearTimeout(timeout);
      }
    }
    return event === "like" ? "暂时无法确认本次点赞，请稍后刷新查看。" : "暂时无法获取统计数据。";
  }

  async function flushLikes(leaving = false) {
    clearTimeout(timer);
    if ((!leaving && sendsInProgress > 0) || !queuedLikes) return;
    sendsInProgress += 1;
    const count = Math.min(queuedLikes, maxBatch);
    queuedLikes -= count;
    const warning = await record("like", count);
    if (warning) status.textContent = warning;
    sendsInProgress -= 1;
    if (!sendsInProgress && queuedLikes) timer = setTimeout(flushLikes, 250);
  }

  likeButton.addEventListener("click", () => {
    queuedLikes += 1;
    status.textContent = "";
    if (!sendsInProgress && queuedLikes === 1) timer = setTimeout(flushLikes, 250);
  });

  window.addEventListener("pageshow", async () => {
    const warning = await record("visit", 1);
    if (warning && visits.textContent === "—") status.textContent = warning;
  });

  window.addEventListener("pagehide", () => {
    while (queuedLikes) flushLikes(true);
  });
})();
