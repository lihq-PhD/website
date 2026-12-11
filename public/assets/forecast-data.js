"use strict";

const ForecastData = (() => {
  const english = globalThis.document?.documentElement.lang === "en";
  const translate = (zh, en) => english ? en : zh;
  const historyLength = 7;
  const forecastLength = 13;
  const exampleStart = "2000-01";
  const leads = Array.from({ length: forecastLength }, (_, i) => `lead${String(i + 1).padStart(2, "0")}`);
  const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
  const tablePattern = /^[\w.-]+\.(csv|xlsx)$/i;

  function shiftMonth(month, offset) {
    const [year, number] = month.split("-").map(Number);
    const index = year * 12 + number - 1 + offset;
    return `${Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, "0")}`;
  }

  function csvRows(text) {
    const rows = [];
    let row = [];
    let value = "";
    let quoted = false;
    const input = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
    for (let i = 0; i < input.length; i++) {
      const character = input[i];
      if (character === '"') {
        if (quoted && input[i + 1] === '"') {
          value += '"';
          i++;
        } else {
          quoted = !quoted;
        }
      } else if (!quoted && (character === "," || character === "\n")) {
        row.push(value.trim());
        value = "";
        if (character === "\n") {
          rows.push(row);
          row = [];
        }
      } else {
        value += character;
      }
    }
    if (quoted) throw new Error(translate("CSV 中有未闭合的引号。", "The CSV file contains an unclosed quote."));
    return rows.filter(row => row.some(Boolean));
  }

  async function excelRows(file) {
    const zip = await JSZip.loadAsync(file);
    const elements = (xml, name) => Array.from(xml.getElementsByTagNameNS("*", name));
    async function readXml(path) {
      const entry = zip.file(path);
      if (!entry) throw new Error(translate("Excel 工作簿结构不完整。", "The Excel workbook is incomplete."));
      const xml = new DOMParser().parseFromString(await entry.async("string"), "application/xml");
      if (elements(xml, "parsererror").length) {
        throw new Error(translate("无法读取 Excel 工作表。", "Could not read the Excel worksheet."));
      }
      return xml;
    }

    const workbook = await readXml("xl/workbook.xml");
    const sheet = elements(workbook, "sheet")[0];
    const relationId = sheet && Array.from(sheet.attributes).find(attribute => attribute.localName === "id")?.value;
    const relationships = await readXml("xl/_rels/workbook.xml.rels");
    const target = elements(relationships, "Relationship").find(item => item.getAttribute("Id") === relationId)?.getAttribute("Target");
    if (!target) throw new Error(translate("Excel 文件中没有可读取的工作表。", "The Excel file has no readable worksheet."));
    const worksheet = await readXml(new URL(target, "https://worksheet.invalid/xl/workbook.xml").pathname.slice(1));
    const cellText = node => elements(node, "t").map(item => item.textContent).join("");
    const shared = zip.file("xl/sharedStrings.xml")
      ? elements(await readXml("xl/sharedStrings.xml"), "si").map(cellText)
      : [];
    const rows = elements(worksheet, "row").map(row => {
      const values = [];
      for (const cell of elements(row, "c")) {
        const reference = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
        const column = reference
          ? [...reference].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1
          : values.length;
        const value = elements(cell, "v")[0]?.textContent ?? "";
        const type = cell.getAttribute("t");
        values[column] = (type === "s" ? shared[Number(value)] ?? "" : type === "inlineStr" ? cellText(cell) : value).trim();
      }
      return Array.from(values, value => value ?? "");
    }).filter(row => row.some(Boolean));
    if (rows[0]?.[0].toLowerCase() === "month") {
      const date1904 = elements(workbook, "workbookPr")[0]?.getAttribute("date1904");
      const epoch = /^(1|true)$/.test(date1904 ?? "") ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
      for (const row of rows.slice(1)) {
        if (/^\d{1,7}(?:\.\d+)?$/.test(row[0])) {
          row[0] = new Date(epoch + Number(row[0]) * 86400000).toISOString().slice(0, 7);
        }
      }
    }
    return rows;
  }

  async function readRows(blob, name) {
    if (/\.csv$/i.test(name)) return csvRows(await blob.text());
    if (/\.xlsx$/i.test(name)) return excelRows(await blob.arrayBuffer());
    throw new Error(translate("请选择 .csv 或 .xlsx 表格。", "Expected a CSV or XLSX file."));
  }

  function monthKey(value) {
    const match = /^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?$/.exec(value);
    return match ? `${match[1]}-${match[2].padStart(2, "0")}` : "";
  }

  function numeric(value, location) {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value ?? "") || !Number.isFinite(Number(value))) {
      throw new Error(translate(`${location}缺少有效数值。`, `${location} must contain a valid number.`));
    }
    return Number(value);
  }

  function parseForecast(rows, start) {
    const [header, ...data] = rows;
    const validHeader = header?.length === forecastLength + 1
      && header[0].toLowerCase() === "member"
      && leads.every((lead, i) => header[i + 1].toLowerCase() === lead || monthKey(header[i + 1]) === shiftMonth(start, i));
    if (!validHeader || data.length === 0) {
      throw new Error(translate(
        "预测表应以 member、lead01 至 lead13 为表头，每行对应一个成员。也可用与起报年月一致的 13 个实际年月作列名。",
        "The forecast table must list one member per row, with columns member and lead01 through lead13, or 13 monthly columns beginning at initialization."));
    }
    const names = new Set();
    return data.map(([name, ...values], index) => {
      if (!name || names.has(name) || values.length !== forecastLength) {
        throw new Error(translate(
          `预测表第 ${index + 2} 行需包含唯一的成员名和 13 个预测值。`,
          `Forecast row ${index + 2} must contain a unique member name and 13 forecast values.`));
      }
      names.add(name);
      return { name, values: values.map((value, i) => numeric(value,
        translate(`成员 ${name} 第 ${i + 1} 个月`, `Forecast month ${i + 1} for member ${name}`))) };
    });
  }

  function parseObservations(rows) {
    const [header, ...data] = rows;
    if (header?.length !== 2 || header[0].toLowerCase() !== "month" || header[1].toLowerCase() !== "nino34" || !data.length) {
      throw new Error(translate("观测表应包含 month、nino34 两列及至少一行观测。",
        "The observation table must contain the month and nino34 columns and at least one data row."));
    }
    const observations = new Map();
    for (const [label, value, ...extra] of data) {
      const month = monthKey(label);
      if (!monthPattern.test(month) || observations.has(month) || extra.length) {
        throw new Error(translate(
          `请检查观测表的年月 ${label || "（空）"}，每个月只能出现一次。`,
          `Check the observation date ${label || "(blank)"}. Each valid month must appear only once.`));
      }
      observations.set(month, numeric(value, translate(`${month} 的观测`, `The ${month} observation`)));
    }
    return observations;
  }

  function seriesFor(start, members, observations) {
    const months = Array.from({ length: historyLength + forecastLength }, (_, i) => shiftMonth(start, i - historyLength));
    const observed = months.slice(0, historyLength).map(month => observations.get(month) ?? null);
    const mean = leads.map((_, i) => members.reduce((sum, member) => sum + member.values[i] / members.length, 0));
    return { months, observed, members, mean };
  }

  function example() {
    const observed = [-0.35, -0.46, -0.61, -0.72, -0.93, -1.1, -1.26];
    const average = [-1.2, -1.08, -0.95, -0.8, -0.65, -0.52, -0.41, -0.34, -0.28, -0.29, -0.35, -0.39, -0.4];
    const members = Array.from({ length: 10 }, (_, i) => ({
      name: translate(`示例成员 ${i + 1}`, `Example member ${i + 1}`),
      values: average.map((value, j) => Number((value + (i - 4.5) * (0.028 + j * 0.006) + 0.13 * Math.sin(i * 1.3 + j * 0.65)).toFixed(3))),
    }));
    return { members, observations: new Map(observed.map((value, i) => [shiftMonth(exampleStart, i - historyLength), value])) };
  }

  return { historyLength, forecastLength, exampleStart, monthPattern, tablePattern, readRows, parseForecast, parseObservations, seriesFor, example };
})();
