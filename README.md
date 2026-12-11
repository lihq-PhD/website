# 李昊谦 · 科研个人主页

主页包含个人简介、教育经历、研究方向、发表论文、科研项目和FGOALS-g3-CFS1.0简介。

## 预览和编辑

解压源码包后，用浏览器打开 `public/index.html`。保持 `public/assets/` 与该文件的相对位置。正文和栏目在 `public/index.html`，首页布局和配色在 `public/assets/homepage.css`，通用样式在 `public/assets/styles.css`。

`academic-homepage-preview.html` 是另附的独立离线预览文件，内嵌样式，可直接在浏览器打开。

论文按正式卷期年份倒序排列，采用APA第7版期刊论文格式。

中英文首页位于 `public/index.html` 和 `public/en/index.html`，预测页位于 `public/enso-forecast.html` 和 `public/en/enso-forecast.html`。两种语言共用 `public/assets/` 中的样式和绘图代码，以及 `public/data/enso/` 中的观测与预测数据。

## ENSO实时预测数据

从首页的FGOALS-g3-CFS1.0板块进入查询页。页面默认显示数据目录中起报年月最新的一期。每次查询从起报月算作第1个预测月，集合平均由所有成员按月等权计算。目录没有预测表时，页面显示2000年1月的演示曲线。

将CSV或Excel（.xlsx）表格放到 `public/data/enso/`。预测文件以 `YYYY-MM.csv` 或 `YYYY-MM.xlsx` 命名，例如 `2000-01.csv`。共用观测表命名为 `observations.csv` 或 `observations.xlsx`。Excel读取第一张工作表，CSV请保存为UTF-8。

| 数据表 | 格式 |
| --- | --- |
| 集合预测表 | 表头为 `member,lead01,lead02,…,lead13`，每行是一个成员名和13个预测值。也可以按实际时间使用 `YYYY-MM` 列名，从起报月依次排到第13个预测月。用实际月份作 Excel 表头时，将表头单元格设为文本。 |
| 观测表 | 表头为 `month,nino34`，每行是一个 `YYYY-MM` 和对应的观测值。每个月只出现一次。两类表格中的Niño3.4数值均用°C，数值单元格只填数字。 |

本地预览时，在仓库根目录运行 `python -m http.server 8765 --bind 127.0.0.1 --directory public`，再打开 `http://127.0.0.1:8765/enso-forecast.html`。新增或替换数据表后刷新查询页即可。EdgeOne部署时会扫描数据文件并生成 `catalog.json`，访客可以按起报年月查询随网站发布的表格。

## 部署到 EdgeOne Pages

在 GitHub 仓库根目录保留 `public/`、`scripts/` 和 `edgeone.json`。EdgeOne Pages 的项目根目录使用 `./`，选择无框架或通用预设。构建命令为 `node scripts/build-site.mjs`，发布目录为 `./dist`。

构建会在 `dist/` 生成预测数据目录，并为页面引用的 CSS 和 JavaScript 自动生成带内容指纹的文件名。更新源码或数据后提交并推送即可，`dist/` 由部署时生成。首页和预测页通过 `Cache-Control: no-cache` 在复用缓存前检查更新。

## 地图来源

备用地图文件位于 `public/assets/tropical-pacific.webp`。热带太平洋地图基于 [Natural Earth I with Shaded Relief and Water](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-natural-earth-1/50m-natural-earth-i-with-shaded-relief-and-water/) 绘制，以180°经线为中心。Niño3.4区域范围依据 [NOAA PSL](https://psl.noaa.gov/enso/data.html)。
