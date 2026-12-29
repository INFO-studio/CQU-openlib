---
name: exam-render
description: Transcribe photographed, watermarked, skewed, or low-quality exam papers into clean pure-vector black-and-white CQU 2014 standard PDFs using GB/T standard Chinese fonts (SimSun/SimHei/KaiTi/Times New Roman) and offline KaTeX math rendering via tools/exam_render/render.sh. Use when re-typesetting exam photos or generating clean vector exam PDFs for CQU-openlib.
---

# exam-render — 试卷转录与国标纯矢量 PDF 渲染

工具位于 `tools/exam_render/`，CLI 入口 `./render.sh`，把拍照歪斜、带手机水印、光线发灰或笔迹杂乱的试卷原图，转录重排为与重庆大学 2014 版官方电子卷一致的纯黑白矢量 PDF。

## 何时用 `exam-render` vs `pdf-optimize`

- **优先用 `exam-render`（转录重排）**：手机翻拍多张照片、纸面褶皱/阴影重、带手机型号/时间水印或手写笔记干扰、且版面以文字/公式/表格/简单框图为主（重排后仅 ~200–400 KB 纯矢量、可搜可复制、无失真）
- **优先用 `pdf-optimize`（原图优化）**：原本就是高清无损电子矢量 PDF（直接脱敏原文件即可），或整卷包含大量复杂手绘图/实拍照片/扫描教材

## 硬性审美与脱敏规范

1. **纯黑白国标字体，严禁现代无衬线 / AI 模板感**：
   - 正文、选项、页眉页脚、右侧边栏：**宋体**（`SimSun` / `SimSong` / `STSong`）+ 西文与数字 **Times New Roman**
   - 试卷标题、学期、题号表、大题标题、密封线：**黑体**（`SimHei` / `Hei`）
   - 考试提示正文：**楷体**（`KaiTi` / `STKaiti`）
   - 代码块 / 类定义框：**Courier New** + 宋体
   - 数学公式：**离线 KaTeX**（`$...$` 行内、`$$...$$` 独立公式）
   - 严禁彩色背景、蓝灰竖线卡片、阴影、圆角标签、PingFang/Noto Sans/Google 现代无衬线味
2. **脱敏红线（录入前必须处理干净）**：
   - 右侧竖排边栏只保留 `命题人：`、`组题人：`、`审题人：` 空白标签与 `命题时间`、`教务处制`，**绝不写入命题/组题/审题老师姓名**
   - 去除拍照手机水印（如左下角机型/日期时间）、去除考生手写姓名学号与草稿痕迹
   - 渲染脚本默认自动清空 PDF DocInfo 与 XMP 元数据（勿传 `--no-clean-meta`）
3. **100% 忠实原卷**：
   - 逐字核对题号、分值（核验各题分值之和 = 100 分）、选项、标点、代码缩进与公式上下标，不擅自改题干或补答
   - 原卷若因附带空白答题纸标了「共 6 页」但只有前 3 页试题，页眉按实际渲染页数标 `第N页 共3页`，题干中「见答题纸」等原话如实保留

## 快捷工作流

### 1. 编写轻量 HTML 片段

无需手写 `<head>` 和 CSS，直接写 `<section class="page">...</section>` 片段即可，`render.sh` 会自动套入 `template.html`、`exam-render.css` 和本地离线 KaTeX：

```html
<!-- 第 1 页（带左侧密封线与右侧脱敏边栏） -->
<section class="page">
  <div class="page-header">
    <span>重庆大学《课程名》课程试卷</span>
    <span>第1页 共3页</span>
  </div>

  <div class="seal-zone">
    <div class="seal-fields">
      <div class="seal-fields-inner">
        <span class="seal-field">学院<span class="line"></span></span>
        <span class="seal-field">专业、班<span class="line"></span></span>
        <span class="seal-field">年级<span class="line"></span></span>
        <span class="seal-field">学号<span class="line"></span></span>
        <span class="seal-field">姓名<span class="line"></span></span>
        <span class="seal-field">考试教室<span class="line"></span></span>
      </div>
    </div>
    <div class="seal-motto">
      <div class="seal-motto-inner">公平竞争、诚实守信、严肃考纪、拒绝作弊</div>
    </div>
    <div class="seal-divider"><span>密</span><span>封</span><span>线</span></div>
  </div>

  <div class="right-margin">
    <span>命题人：</span>
    <span>组题人：</span>
    <span>审题人：</span>
    <span>命题时间：YYYY-MM-DD</span>
    <span>教务处制</span>
  </div>

  <div class="content">
    <div class="col">
      <div class="exam-title">重庆大学《课程名》课程试卷（A卷）</div>
      <div class="exam-term">2026 — 2027 学年　第 1 学期</div>
      <div class="meta-row">
        <span>开课学院：<span class="meta-val">学院名</span></span>
        <span>课程号：<span class="meta-val">COURSE001</span></span>
        <span>考试日期：<span class="meta-val">2026-12-28</span></span>
      </div>
      <div class="meta-row">
        <span>考试方式：<span class="meta-val">闭卷</span></span>
        <span>考试时间：<span class="meta-val" style="min-width:13mm;">120</span> 分钟</span>
      </div>
      <table class="score-table">
        <tr><th>题 号</th><th>一</th><th>二</th><th>三</th><th>总 分</th></tr>
        <tr><td>得 分</td><td></td><td></td><td></td><td></td></tr>
      </table>
      <div class="tips-box">
        <div class="tips-title">考试提示</div>
        <p>1.严禁随身携带通讯工具等电子设备参加考试；</p>
        <p>2.考试作弊，留校察看，毕业当年不授学位；请人代考、替他人考试、两次及以上作弊等，属严重作弊，开除学籍。</p>
      </div>
      <div class="sec-title">一、单项选择题（每题2分，共20分）</div>
      <div class="q">
        <div class="q-stem">1. 设矩阵 $A \in \mathbb{R}^{n \times n}$，则下列结论正确的是（　　）</div>
        <div class="opts-2">
          <div>A. $\det(A^T) = \det(A)$</div>
          <div>B. $\operatorname{rank}(AB) = \operatorname{rank}(A)$</div>
          <div>C. $(A+B)^{-1} = A^{-1}+B^{-1}$</div>
          <div>D. $\lambda = 0$ 时 $A$ 可逆</div>
        </div>
      </div>
    </div>
    <div class="col col-right">
      <!-- 右栏题目 -->
    </div>
  </div>

  <div class="page-footer">重庆大学 2014 版试卷标准格式</div>
</section>

<!-- 后续页加 page-no-seal，无密封线和右侧边栏 -->
<section class="page page-no-seal">
  ...
</section>
```

### 2. 常用组件类名速查（见 `exam-render.css`）

- 选项排版：`.opts-1`（每行 1 项，含 `.opt` 悬挂缩进）、`.opts-2`（2 列网格）、`.opts-4`（4 列单行）
- 题干缩进：`.q-stem`（1–9 题）、`.q-stem.wide-num`（10 题及以上）
- 子问题与填空：`.sub-label`、`.sub-q`、`.sub-q-indent`、`<span class="blank"></span>`、`.req-p`
- 代码与类框：`.code-rule` + `.code-block`、`.class-grid` + `.class-box` / `.class-box-wide`
- 表格与矢量图：`.data-table`、`.figure`（内联纯黑白 SVG，线宽 `1`–`1.4px`，标注用 `var(--font-song)`）+ `.figure-caption`
- 数学公式：直接写 LaTeX `$ ... $`（行内）或 `$$ ... $$`（独立公式），无需转义 HTML 之外的字符（`<` / `>` 在公式或代码中写 `&lt;` / `&gt;` 避免被 HTML 解析为标签）

### 3. 渲染与强制肉眼验收

```bash
cd tools/exam_render
./render.sh /tmp/work/exam.html \
  --out /tmp/work/期末试卷-COURSE-2026秋-A-试卷.pdf \
  --preview-dir /tmp/work/preview
```

**交付前必须逐页打开 `preview/p*.png` 肉眼检查**：
- 无文字溢出/裁切（`.col` 为固定高度，内容超栏会截断，需适当调整换页位置）
- 所有 KaTeX 数学公式正常渲染，无原始 `$...$` 源码残留、无红色报错字样
- 中文字体为纯正国标宋体/黑体/楷体，无乱码缺字形
- 左侧密封线方向正确（逆时针 90° 竖排）、右侧命题/审题人姓名已清空

### 4. 上传与站内收录

验收通过后，结合 `lanzou` skill 上传到对应课程目录（无密码并测通 File API 302），再按 `cqu-openlib-docs` skill 更新课程页、当天 `updated` 与三处更新日志。
