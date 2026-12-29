# exam_render — 重庆大学标准试卷纯矢量 PDF 渲染工具

将拍照/低清/带水印的试卷转录为纯黑白矢量 PDF：采用国标标准字体（宋体正文 + Times New Roman 西文数字 + 黑体标题 + 楷体考试提示 + Courier New 代码）与本地离线 KaTeX 数学公式渲染，自动剥离 PDF 元数据/XMP 并支持逐页 PNG 预览验收。

## 依赖

- Chromium / Chrome / Playwright `chromium_headless_shell`（自动发现，或通过 `CHROME_BIN` 指定）
- Python 3 + PyMuPDF（默认复用 `tools/pdf_optimize/.venv/bin/python`，用于清元数据与导预览图）
- 离线 KaTeX（首次运行自动下载至 `.vendor/katex/`，也可手动执行 `./render.sh init-katex`）

## 用法

```bash
cd tools/exam_render

# 1. 初始化离线 KaTeX（如未下载）
./render.sh init-katex

# 2. 渲染试卷 HTML 片段（默认重庆大学 2014 版 B4 横排双栏）
./render.sh my-exam.html --out out/期末试卷-COURSE-2026秋-A-试卷.pdf --preview-dir preview

# 3. 如需 A4 竖排单栏（例如解答稿或单栏小卷）
./render.sh my-exam.html --a4 --out out/exam-a4.pdf --preview-dir preview
```

详细转录规范、脱敏红线、CSS 组件和公式写法见 `.agents/skills/exam-render/SKILL.md`。
