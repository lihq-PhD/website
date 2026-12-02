"use strict";

(() => {
  const data = ForecastData;
  const year = document.querySelector("#forecast-year");
  const month = document.querySelector("#forecast-month");
  const query = document.querySelector("#forecast-query");
  const status = document.querySelector("#forecast-status");
  const result = document.querySelector("#forecast-result");
  const canvas = document.querySelector("#forecast-chart");
  const table = document.querySelector("#forecast-table");
  const title = document.querySelector("#forecast-title");
  const counts = document.querySelector("#forecast-count");
  const runs = new Map();
  let observations = new Map();
  let archiveNotice = "";
  let requestId = 0;
  let activeStart = null;
  let chart = null;

  function selectedStart() {
    return `${year.value}-${month.value}`;
  }

  function setStart(start) {
    [year.value, month.value] = start.split("-");
  }

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  async function fetchTable(name) {
    if (!data.tablePattern.test(name)) throw new Error("数据目录中的表格文件名无效。");
    const response = await fetch(`./data/enso/${encodeURIComponent(name)}`, { cache: "no-cache" });
    if (!response.ok) throw new Error(`无法读取 ${name}（HTTP ${response.status}）。`);
    return data.readRows(await response.blob(), name);
  }

  async function showForecast(start) {
    const currentRequest = ++requestId;
    activeStart = start;
    showStatus("正在读取预测数据…");
    result.hidden = true;
    try {
      const filename = runs.get(start);
      const example = !runs.size && start === data.exampleStart ? data.example() : null;
      if (!filename && !example) {
        showStatus(`${start.replace("-", ".")} 尚无可查询的预测。${archiveNotice}`);
        return;
      }
      const members = example?.members ?? data.parseForecast(await fetchTable(filename), start);
      if (currentRequest !== requestId) return;
      chart = data.seriesFor(start, members, example?.observations ?? observations);
      const missing = chart.observed.filter(value => value === null).length;
      const missingNotice = missing ? `起报前 ${missing} 个月缺少观测数据。` : "";
      showStatus(missingNotice + archiveNotice);
      title.textContent = `${start.replace("-", ".")} 起报 · Niño3.4 指数预测`;
      counts.textContent = `${members.length} 个成员 · ${data.forecastLength} 个预测月${example ? " · 演示" : ""}`;
      result.hidden = false;
      drawChart();
      updateTable();
    } catch (error) {
      if (currentRequest === requestId) showStatus(`读取预测失败。${error.message}`);
    }
  }

  function drawChart() {
    if (result.hidden || !chart) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    const ctx = canvas.getContext("2d");
    ctx.scale(canvas.width / width, canvas.height / height);
    const compact = width < 480;
    const left = compact ? 46 : 64;
    const right = width - (compact ? 23 : 30);
    const top = 49;
    const bottom = height - 49;
    const min = -3.5;
    const max = 3.5;
    const y = value => bottom - (value - min) / (max - min) * (bottom - top);
    const lastMonth = chart.months.length - 1;
    const monthWidth = (right - left) / lastMonth;
    const x = index => left + index * monthWidth;
    const boundary = (x(data.historyLength - 1) + x(data.historyLength)) / 2;

    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#e7f2fa";
    ctx.fillRect(boundary, top, right - boundary, bottom - top);
    ctx.fillStyle = "#000";
    ctx.font = "12px system-ui";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let tick = Math.ceil(min); tick <= Math.floor(max); tick++) {
      const pos = y(tick);
      ctx.strokeStyle = tick === 0 ? "#9eb5c8" : "#dce7ef";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, pos);
      ctx.lineTo(right, pos);
      ctx.stroke();
      ctx.fillText(String(tick), left - 9, pos);
    }
    ctx.strokeStyle = "#7898af";
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.lineTo(right, bottom);
    ctx.stroke();
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(boundary, top - 8);
    ctx.lineTo(boundary, bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = "center";
    ctx.font = "13px system-ui";
    ctx.fillText("观测", (left + boundary) / 2, 32);
    const forecastLabel = compact ? "集合预测" : `起报 ${chart.months[data.historyLength].replace("-", ".")} · 集合预测`;
    ctx.fillText(forecastLabel, (boundary + right) / 2, 32);
    ctx.font = "10px system-ui";
    const labelSpacing = ctx.measureText("0000.00").width + 8;
    const monthStep = Math.ceil(labelSpacing / monthWidth);
    // Reserve room for the final label, even when it falls between regular ticks.
    for (let i = 0; i <= lastMonth - monthStep; i += monthStep) {
      ctx.fillText(chart.months[i].replace("-", "."), x(i), bottom + 13);
    }
    ctx.fillText(chart.months[lastMonth].replace("-", "."), x(lastMonth), bottom + 13);
    ctx.font = "12px system-ui";
    ctx.fillText("年月", (left + right) / 2, bottom + 34);
    ctx.save();
    ctx.translate(compact ? 11 : 16, (top + bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("Niño3.4 (°C)", 0, 0);
    ctx.restore();

    function drawSeries(values, offset, color, lineWidth, markEveryMonth = false) {
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = "round";
      ctx.beginPath();
      let hasPrevious = false;
      values.forEach((value, index) => {
        if (value === null) {
          hasPrevious = false;
          return;
        }
        const px = x(index + offset);
        const py = y(value);
        if (hasPrevious) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
        hasPrevious = true;
      });
      ctx.stroke();
      if (!markEveryMonth && offset !== 0) return;
      ctx.fillStyle = color;
      values.forEach((value, index) => {
        const isolated = values[index - 1] == null && values[index + 1] == null;
        if (value === null || (!markEveryMonth && !isolated)) return;
        ctx.beginPath();
        ctx.arc(x(index + offset), y(value), markEveryMonth ? 3.7 : 2.5, 0, 2 * Math.PI);
        ctx.fill();
      });
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, width, bottom - top);
    ctx.clip();
    drawSeries(chart.observed, 0, "#111111", 2.5);
    for (const member of chart.members) drawSeries(member.values, data.historyLength, "#808080", 1);
    drawSeries(chart.mean, data.historyLength, "#b72d35", 2.8, true);
    ctx.restore();
  }

  function updateTable() {
    const labels = ["年月", "观测", "集合平均", ...chart.members.map((_, index) => `M${index + 1}`)];
    table.replaceChildren();
    const header = table.createTHead().insertRow();
    for (const label of labels) {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = label;
      header.append(cell);
    }
    const body = table.createTBody();
    chart.months.forEach((date, index) => {
      const row = body.insertRow();
      const lead = index - data.historyLength;
      row.insertCell().textContent = date.replace("-", ".");
      const values = [chart.observed[index], chart.mean[lead], ...chart.members.map(member => member.values[lead])];
      for (const value of values) row.insertCell().textContent = value == null ? "—" : value.toFixed(2);
    });
  }

  query.addEventListener("submit", event => {
    event.preventDefault();
    showForecast(selectedStart());
  });

  async function localTableNames() {
    if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return null;
    try {
      const response = await fetch("./data/enso/", { cache: "no-store" });
      if (!response.ok) return null;
      const listing = new DOMParser().parseFromString(await response.text(), "text/html");
      const files = [...listing.querySelectorAll("a[href]")].map(link => link.getAttribute("href"));
      const tables = files.filter(name => data.tablePattern.test(name)).sort();
      return files.includes("catalog.json") || tables.length ? tables : null;
    } catch {
      return null;
    }
  }

  async function readCatalog() {
    const response = await fetch("./data/enso/catalog.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("无法读取预测目录。");
    return response.json();
  }

  async function readArchive() {
    const [listing, catalogResult] = await Promise.allSettled([localTableNames(), readCatalog()]);
    const files = listing.value ?? null;
    const catalog = catalogResult.value;
    const entries = new Map(Object.entries(catalog?.runs ?? {}));
    if (files) {
      for (const filename of files) {
        const start = filename.slice(0, filename.lastIndexOf("."));
        if (data.monthPattern.test(start) && !files.includes(entries.get(start))) entries.set(start, filename);
      }
    }
    for (const [start, filename] of entries) {
      const startYear = Number(start.slice(0, 4));
      if (data.monthPattern.test(start) && startYear >= 1901 && startYear <= 9998
        && typeof filename === "string" && data.tablePattern.test(filename) && (!files || files.includes(filename))) {
        runs.set(start, filename);
      }
    }
    const observationFile = files && !files.includes(catalog?.observations)
      ? files.find(name => /^observations\.(csv|xlsx)$/i.test(name))
      : catalog?.observations;
    if (observationFile) {
      try {
        observations = data.parseObservations(await fetchTable(observationFile));
      } catch {
        archiveNotice = "观测表读取失败。";
      }
    }
    if (!files && !catalog) archiveNotice = "预测目录读取失败。";
  }

  new ResizeObserver(drawChart).observe(canvas);
  async function initialize() {
    if (location.protocol !== "file:") await readArchive();
    const latest = [...runs.keys()].sort().at(-1);
    const start = activeStart ?? latest ?? data.exampleStart;
    setStart(start);
    await showForecast(start);
  }

  initialize();
})();
