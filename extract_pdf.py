# -*- coding: utf-8 -*-
"""读取十大管理输入输出 PDF，按页提取表格/文本并写入 Markdown。"""
import re
import pymupdf

PDF_PATH = "/Users/lrz/trae_project/gaoxiang-study/doc/02：十大管理输入输出及定义作用（双面彩打不用背）.pdf"
OUT_PATH = "/Users/lrz/trae_project/gaoxiang-study/doc/十大管理输入输出及定义作用.md"


WATERMARK_CHARS = set("软考羽仪老师")


def clean(cell):
    """清理单元格文本：去除水印 token、合并空白、转义竖线。"""
    if cell is None:
        return ""
    text = re.sub(r"\s+", " ", str(cell)).strip()
    # 水印以独立 token 形式混入（如“师 老 1.项目管理计划 仪”），整 token 为水印字符则删除
    kept = [t for t in text.split(" ")
            if not (set(t) <= WATERMARK_CHARS
                    or any(k in t for k in ("微信", "抖音", "老师", "仪羽", "羽仪"))
                    or "yuyilaoshi" in t.lower())]
    text = " ".join(kept)
    return text.replace("|", "\\|")


def table_to_md(rows):
    """将二维数组渲染为 Markdown 表格。"""
    rows = [[clean(c) for c in r] for r in rows]
    rows = [r for r in rows if any(r)]  # 丢弃全空行
    if not rows:
        return ""
    width = max(len(r) for r in rows)
    rows = [r + [""] * (width - len(r)) for r in rows]
    lines = ["| " + " | ".join(rows[0]) + " |",
             "|" + "---|" * width]
    lines += ["| " + " | ".join(r) + " |" for r in rows[1:]]
    return "\n".join(lines)


def main():
    doc = pymupdf.open(PDF_PATH)
    parts = ["# 十大管理输入输出及定义作用", "",
             f"> 来源：{PDF_PATH.split('/')[-1]}（共 {doc.page_count} 页）", ""]
    table_pages = 0
    for i, page in enumerate(doc, 1):
        parts.append(f"\n---\n\n## 第 {i} 页\n")
        tables = page.find_tables()
        if tables.tables:
            table_pages += 1
            for t in tables.tables:
                md = table_to_md(t.extract())
                if md:
                    parts.append(md + "\n")
        else:
            text = page.get_text("blocks")
            for b in text:
                t = re.sub(r"[ \t]+", " ", str(b[4])).strip()
                if t:
                    parts.append(t + "\n")
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(parts))
    print(f"完成：{doc.page_count} 页（其中 {table_pages} 页含表格）已写入 {OUT_PATH}")


if __name__ == "__main__":
    main()
