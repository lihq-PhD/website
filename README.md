# 李昊谦 · 科研个人主页

主页包含个人简介、教育经历、研究方向、发表论文、科研项目和FGOALS-g3-CFS1.0简介。

## 预览和编辑

解压源码包后，用浏览器打开 `public/index.html`。保持 `public/assets/` 与该文件的相对位置。正文和栏目在 `public/index.html`，首页布局和配色在 `public/assets/homepage.css`，通用样式在 `public/assets/styles.css`。

`academic-homepage-preview.html` 是另附的独立离线预览文件，内嵌样式，可直接在浏览器打开。

论文按正式卷期年份倒序排列，采用APA第7版期刊论文格式。

## ENSO实时预测数据

从首页的FGOALS-g3-CFS1.0板块进入查询页。页面默认显示数据目录中起报年月最新的一期。每次查询从起报月算作第1个预测月，集合平均由所有成员按月等权计算。目录没有预测表时，页面显示2000年1月的演示曲线。

将CSV或Excel（.xlsx）表格放到 `public/data/enso/`。预测文件以 `YYYY-MM.csv` 或 `YYYY-MM.xlsx` 命名，例如 `2000-01.csv`。共用观测表命名为 `observations.csv` 或 `observations.xlsx`。Excel读取第一张工作表，CSV请保存为UTF-8。

| 数据表 | 格式 |
| --- | --- |
| 集合预测表 | 表头为 `member,lead01,lead02,…,lead13`，每行是一个成员名和13个预测值。也可以按实际时间使用 `YYYY-MM` 列名，从起报月依次排到第13个预测月。用实际月份作 Excel 表头时，将表头单元格设为文本。 |
| 观测表 | 表头为 `month,nino34`，每行是一个 `YYYY-MM` 和对应的观测值。每个月只出现一次。两类表格中的Niño3.4数值均用°C，数值单元格只填数字。 |

本地预览时，在仓库根目录运行 `python -m http.server 8765 --bind 127.0.0.1 --directory public`，再打开 `http://127.0.0.1:8765/enso-forecast.html`。新增或替换数据表后刷新查询页即可。EdgeOne部署时会扫描数据文件并生成 `catalog.json`，访客可以按起报年月查询随网站发布的表格。

## 部署到 EdgeOne Pages

将 `public/`、`scripts/`、`edge-functions/` 和 `edgeone.json` 提交到 GitHub 仓库根目录。EdgeOne Pages 导入仓库时，根目录使用 `./`，选择无框架或通用预设。构建命令由 `edgeone.json` 指定，用于生成预测数据目录，输出目录为 `./public`。

### 启用 ENSO 页面统计

在 EdgeOne Pages 的项目环境变量中设置 Upstash Redis 的 `UPSTASH_REDIS_REST_URL` 和 `UPSTASH_REDIS_REST_TOKEN`，然后重新部署。凭据只保存在服务端环境变量中。统计接口由 `edge-functions/api/enso-stats.js` 提供，访问量和点赞数从启用时开始累计。只提供静态文件的本地预览仍可使用预测查询，统计显示为暂不可用。

## 地图来源

备用地图文件位于 `public/assets/tropical-pacific.webp`。热带太平洋地图基于 [Natural Earth I with Shaded Relief and Water](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-natural-earth-1/50m-natural-earth-i-with-shaded-relief-and-water/) 绘制，以180°经线为中心。Niño3.4区域范围依据 [NOAA PSL](https://psl.noaa.gov/enso/data.html)。
