#!/usr/bin/env python3
"""Render CQU exam HTML (with GB/T typography + offline KaTeX math) to clean vector PDF."""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

TOOL_DIR = Path(__file__).resolve().parent
VENDOR_KATEX_DIR = TOOL_DIR / ".vendor" / "katex"
TEMPLATE_PATH = TOOL_DIR / "template.html"
CSS_PATH = TOOL_DIR / "exam-render.css"

KATEX_VERSION = "0.16.21"
KATEX_URLS = [
    f"https://registry.npmmirror.com/katex/-/katex-{KATEX_VERSION}.tgz",
    f"https://registry.npmjs.org/katex/-/katex-{KATEX_VERSION}.tgz",
]


def find_chrome() -> str:
    env_bin = os.environ.get("CHROME_BIN")
    if env_bin and Path(env_bin).is_file():
        return env_bin

    candidates: list[Path] = []
    home = Path.home()
    for base in (
        home / "Library/Caches/ms-playwright",
        home / ".cache/ms-playwright",
        Path("/Users/infoc/Library/Caches/ms-playwright"),
    ):
        if base.is_dir():
            for pattern in (
                "chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell",
                "chromium-*/chrome-mac*/Chromium.app/Contents/MacOS/Chromium",
                "chromium-*/chrome-linux/chrome",
            ):
                candidates.extend(sorted(base.glob(pattern), reverse=True))

    candidates.extend(
        [
            Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
            Path("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
            Path("/Applications/Chromium.app/Contents/MacOS/Chromium"),
        ]
    )

    for c in candidates:
        if c.is_file() and os.access(c, os.X_OK):
            return str(c)

    for name in ("google-chrome", "chromium", "chromium-browser", "chrome"):
        found = shutil.which(name)
        if found:
            return found

    raise RuntimeError(
        "未找到 Chromium/Chrome 可执行文件；请设置 CHROME_BIN 或安装 Playwright chromium_headless_shell"
    )


def init_katex(dest: Path = VENDOR_KATEX_DIR) -> Path:
    if (dest / "katex.min.js").is_file() and (dest / "katex.min.css").is_file():
        print(f"KaTeX 已就绪: {dest}")
        return dest

    dest.parent.mkdir(parents=True, exist_ok=True)
    last_err: Exception | None = None
    for url in KATEX_URLS:
        try:
            print(f"正在下载 KaTeX {KATEX_VERSION}: {url}")
            with tempfile.TemporaryDirectory() as td:
                tgz = Path(td) / "katex.tgz"
                # Prefer direct connection for domestic npmmirror
                opener = (
                    urllib.request.build_opener(urllib.request.ProxyHandler({}))
                    if "npmmirror" in url
                    else urllib.request.build_opener()
                )
                with opener.open(url, timeout=30) as resp, open(tgz, "wb") as f:
                    shutil.copyfileobj(resp, f)
                with tarfile.open(tgz, "r:gz") as tf:
                    tf.extractall(td, filter="data")
                dist = Path(td) / "package" / "dist"
                if not (dist / "katex.min.js").is_file():
                    raise RuntimeError("tarball missing package/dist/katex.min.js")
                if dest.exists():
                    shutil.rmtree(dest)
                shutil.copytree(dist, dest)
            print(f"KaTeX 已安装到: {dest}")
            return dest
        except Exception as exc:
            last_err = exc
            print(f"下载失败 ({url}): {exc}", file=sys.stderr)

    raise RuntimeError(f"无法下载 KaTeX: {last_err}")


def build_katex_snippets(katex_dir: Path | None) -> tuple[str, str]:
    if not katex_dir or not (katex_dir / "katex.min.css").is_file():
        return "", ""
    css_uri = (katex_dir / "katex.min.css").resolve().as_uri()
    js_uri = (katex_dir / "katex.min.js").resolve().as_uri()
    ar_uri = (katex_dir / "contrib" / "auto-render.min.js").resolve().as_uri()
    head = (
        f'<link rel="stylesheet" href="{css_uri}">\n'
        f'<script src="{js_uri}"></script>\n'
        f'<script src="{ar_uri}"></script>'
    )
    script = """<script>
document.addEventListener("DOMContentLoaded", function () {
  if (typeof renderMathInElement === "function") {
    renderMathInElement(document.body, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "\\\\[", right: "\\\\]", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\\\(", right: "\\\\)", display: false }
      ],
      throwOnError: false,
      strict: "ignore"
    });
  }
});
</script>"""
    return head, script


def prepare_html(
    input_path: Path,
    *,
    title: str,
    a4: bool,
    katex_dir: Path | None,
) -> str:
    raw = input_path.read_text(encoding="utf-8")
    katex_head, katex_script = build_katex_snippets(katex_dir)
    css_uri = CSS_PATH.resolve().as_uri()
    a4_style = "<style>@page { size: 210mm 297mm; margin: 0; }</style>" if a4 else ""

    # Full standalone HTML mode (supports optional placeholders)
    if "<html" in raw.lower():
        out = raw
        out = out.replace("{{EXAM_CSS}}", css_uri)
        out = out.replace("{{KATEX_HEAD}}", katex_head)
        out = out.replace("{{KATEX_SCRIPT}}", katex_script)
        return out

    # Fragment shell mode: wrap inside template.html
    tpl = TEMPLATE_PATH.read_text(encoding="utf-8")
    return (
        tpl.replace("{{TITLE}}", title)
        .replace("{{EXAM_CSS}}", css_uri)
        .replace("{{A4_PAGE_STYLE}}", a4_style)
        .replace("{{KATEX_HEAD}}", katex_head)
        .replace("{{EXTRA_HEAD}}", "")
        .replace("{{BODY_CLASS}}", "layout-a4" if a4 else "")
        .replace("{{BODY}}", raw)
        .replace("{{KATEX_SCRIPT}}", katex_script)
    )


def strip_metadata_and_preview(
    pdf_path: Path,
    *,
    clean_meta: bool,
    preview_dir: Path | None,
    dpi: int,
) -> tuple[int, int]:
    try:
        import pymupdf as fitz  # type: ignore
    except ImportError:
        if preview_dir:
            print("警告: 当前 Python 环境未安装 pymupdf，跳过元数据清理与 PNG 预览", file=sys.stderr)
        return -1, pdf_path.stat().st_size

    if clean_meta:
        doc = fitz.open(str(pdf_path))
        doc.set_metadata({})
        try:
            doc.del_xml_metadata()
        except Exception:
            pass
        tmp = pdf_path.with_suffix(".clean.pdf")
        doc.save(str(tmp), garbage=4, deflate=True, clean=True)
        doc.close()
        os.replace(tmp, pdf_path)

    doc = fitz.open(str(pdf_path))
    pages = len(doc)
    nonempty = {k: v for k, v in doc.metadata.items() if k != "format" and v}
    if clean_meta and (nonempty or doc.get_xml_metadata()):
        print(f"警告: 元数据未完全清空: {nonempty}", file=sys.stderr)

    if preview_dir:
        preview_dir.mkdir(parents=True, exist_ok=True)
        for idx, page in enumerate(doc, start=1):
            out_png = preview_dir / f"p{idx}.png"
            page.get_pixmap(dpi=dpi).save(str(out_png))
        print(f"已导出 {pages} 页预览图到: {preview_dir}")

    doc.close()
    return pages, pdf_path.stat().st_size


def cmd_render(args: argparse.Namespace) -> int:
    input_path = Path(args.input).resolve()
    if not input_path.is_file():
        print(f"找不到输入文件: {input_path}", file=sys.stderr)
        return 1

    out_path = Path(args.out).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    katex_dir: Path | None = None
    if not args.no_katex:
        candidate = Path(args.katex_dir).resolve() if args.katex_dir else VENDOR_KATEX_DIR
        if not (candidate / "katex.min.js").is_file():
            candidate = init_katex(candidate)
        katex_dir = candidate

    html_content = prepare_html(
        input_path,
        title=args.title or input_path.stem,
        a4=args.a4,
        katex_dir=katex_dir,
    )

    chrome = find_chrome()
    with tempfile.TemporaryDirectory() as td:
        work_html = Path(td) / "exam.html"
        work_html.write_text(html_content, encoding="utf-8")

        cmd = [
            chrome,
            "--headless",
            "--no-sandbox",
            "--disable-gpu",
            "--allow-file-access-from-files",
            "--virtual-time-budget=5000",
            "--print-to-pdf-no-header",
            f"--print-to-pdf={out_path}",
            work_html.resolve().as_uri(),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0 or not out_path.is_file():
            print(res.stderr or res.stdout, file=sys.stderr)
            return res.returncode or 1

    preview_dir = Path(args.preview_dir).resolve() if args.preview_dir else None
    pages, size_bytes = strip_metadata_and_preview(
        out_path,
        clean_meta=not args.no_clean_meta,
        preview_dir=preview_dir,
        dpi=args.dpi,
    )
    print(f"OK: {out_path} ({pages} pages, {size_bytes / 1024:.1f} KB)")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        prog="render.sh",
        description="CQU 2014 标准试卷矢量 PDF 渲染工具（国标字体 + 离线 KaTeX）",
    )
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_init = sub.add_parser("init-katex", help="下载本地离线 KaTeX 资源包到 .vendor/katex")
    p_init.add_argument("--dest", default=str(VENDOR_KATEX_DIR))

    p_render = sub.add_parser("render", help="将 HTML（整页或片段）渲染为脱敏纯矢量 PDF")
    p_render.add_argument("input", help="输入 HTML 文件路径（支持完整 HTML 或 <section class='page'> 片段）")
    p_render.add_argument("-o", "--out", required=True, help="输出 PDF 路径")
    p_render.add_argument("--title", default="", help="文档标题（片段模式使用）")
    p_render.add_argument("--a4", action="store_true", help="使用 A4 竖排单栏模式（默认 B4 横排双栏）")
    p_render.add_argument("--no-katex", action="store_true", help="禁用 KaTeX 数学公式渲染")
    p_render.add_argument("--katex-dir", default="", help="自定义本地 KaTeX dist 目录")
    p_render.add_argument("--no-clean-meta", action="store_true", help="跳过清理 PDF 元数据/XMP")
    p_render.add_argument("--preview-dir", default="", help="同步导出逐页 PNG 预览图用于肉眼验收")
    p_render.add_argument("--dpi", type=int, default=150, help="预览图 DPI（默认 150）")

    args = parser.parse_args()
    if args.cmd == "init-katex":
        init_katex(Path(args.dest).resolve())
        return 0
    return cmd_render(args)


if __name__ == "__main__":
    raise SystemExit(main())
