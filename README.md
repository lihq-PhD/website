# 李昊谦 · 科研个人主页

主页包含个人简介、教育经历、研究方向、发表论文、科研项目和FGOALS-g3-CFS1.0简介。

## 预览和编辑

解压源码包后，用浏览器打开 `public/index.html`。保持 `public/assets/` 与该文件的相对位置。正文和栏目在 `public/index.html`，布局和配色在 `public/assets/styles.css`。

`academic-homepage-preview.html` 是另附的独立离线预览文件，内嵌样式，可直接在浏览器打开。

论文按正式卷期年份倒序排列，采用APA第7版期刊论文格式。

## 部署到 EdgeOne Pages

将 `public/` 和 `edgeone.json` 提交到 GitHub 仓库根目录。EdgeOne Pages 导入仓库时，根目录使用 `./`，选择无框架或通用预设。项目配置指定 `./public` 为输出目录，安装和构建命令均为 `true`，网页无需构建。

## 地图来源

备用地图文件位于 `public/assets/tropical-pacific.webp`。热带太平洋地图基于 [Natural Earth I with Shaded Relief and Water](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-natural-earth-1/50m-natural-earth-i-with-shaded-relief-and-water/) 绘制，以180°经线为中心。Niño3.4区域范围依据 [NOAA PSL](https://psl.noaa.gov/enso/data.html)。
