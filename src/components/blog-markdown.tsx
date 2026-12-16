import type { ReactNode } from "react";

function isSafeHref(url: string): boolean {
  const t = url.trim();
  return /^https?:\/\//i.test(t) || t.startsWith("/");
}

/** 解析行內粗體 **text**、螢光重點 ==text==、斜體 *text* 與連結 [label](url)，絕不使用 dangerouslySetInnerHTML。 */
function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|==[^=]+==|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className="font-extrabold text-[var(--ink)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("==") && token.endsWith("==")) {
      nodes.push(
        <mark
          key={`m-${keyIdx++}`}
          className="rounded bg-[#fef3c7] px-1 py-0.5 font-bold text-[var(--ink)]"
        >
          {token.slice(2, -2)}
        </mark>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={`em-${keyIdx++}`} className="italic text-[var(--ink)]">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith("[")) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m && isSafeHref(m[2])) {
        const external = /^https?:\/\//i.test(m[2].trim());
        nodes.push(
          <a
            key={`a-${keyIdx++}`}
            href={m[2].trim()}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            className="font-bold text-[var(--accent-strong)] underline decoration-[var(--accent)]/40 underline-offset-2 hover:text-[var(--accent)]"
          >
            {m[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

/** 作家級安全 Markdown 區塊渲染器（支援標題、條列、引言、提示框、避雷框、文中商品卡與圖片）。 */
export function BlogMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    // 文中商品導購卡片：:::card 標題 | 說明 | 標籤或價格 | 網址
    if (line.startsWith(":::card")) {
      const rest = line.slice(7).trim();
      const parts = rest.split("|").map((s) => s.trim());
      const [title = "精選推薦好物", desc = "", badge = "", rawUrl = ""] = parts;
      const validUrl = rawUrl && isSafeHref(rawUrl) ? rawUrl : "";
      blocks.push(
        <div
          key={`card-${i}`}
          className="my-5 flex flex-col gap-3 rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/45 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 space-y-1">
            {badge ? (
              <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-extrabold text-[var(--accent-strong)]">
                {badge}
              </span>
            ) : null}
            <p className="text-[15px] font-black text-[var(--ink)]">{title}</p>
            {desc ? <p className="text-xs leading-5 text-[var(--ink-soft)]">{desc}</p> : null}
          </div>
          {validUrl ? (
            <a
              href={validUrl}
              target={/^https?:\/\//i.test(validUrl) ? "_blank" : undefined}
              rel={/^https?:\/\//i.test(validUrl) ? "noopener noreferrer" : undefined}
              className="wire-btn wire-btn-primary shrink-0 !min-h-9 !px-4 !text-xs"
            >
              前往查看 ↗
            </a>
          ) : null}
        </div>,
      );
      i += 1;
      continue;
    }

    // 提示框 :::tip 或 避雷提醒框 :::warn
    if (line === ":::tip" || line === ":::warn") {
      const isWarn = line === ":::warn";
      const boxLines: string[] = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== ":::") {
        boxLines.push(lines[i].trim());
        i += 1;
      }
      if (i < lines.length && lines[i].trim() === ":::") i += 1;
      blocks.push(
        <div
          key={`box-${i}`}
          className={`my-5 rounded-2xl border px-4 py-3.5 text-sm leading-7 ${
            isWarn
              ? "border-[var(--warn)]/35 bg-[var(--warn-soft)] text-[var(--ink)]"
              : "border-[var(--accent)]/30 bg-[var(--accent-soft)]/50 text-[var(--ink)]"
          }`}
        >
          <p
            className={`mb-1 text-xs font-black tracking-wide ${
              isWarn ? "text-[var(--warn)]" : "text-[var(--accent-strong)]"
            }`}
          >
            {isWarn ? "行前避雷提醒" : "實用小秘訣"}
          </p>
          {boxLines.filter(Boolean).map((bl, idx) => (
            <p key={idx} className="text-[var(--ink-soft)]">
              {renderInline(bl)}
            </p>
          ))}
        </div>,
      );
      continue;
    }

    // 標題
    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={`h3-${i}`} className="mt-6 text-base font-black text-[var(--ink)]">
          {renderInline(line.slice(4))}
        </h3>,
      );
      i += 1;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push(
        <h2
          key={`h2-${i}`}
          className="mt-8 border-b border-[var(--line-soft)] pb-2 text-lg font-black tracking-tight text-[var(--ink)]"
        >
          {renderInline(line.slice(3))}
        </h2>,
      );
      i += 1;
      continue;
    }
    if (line.startsWith("# ")) {
      blocks.push(
        <h2 key={`h1-${i}`} className="mt-8 text-xl font-black tracking-tight text-[var(--ink)]">
          {renderInline(line.slice(2))}
        </h2>,
      );
      i += 1;
      continue;
    }

    // 圖片 ![alt](url)
    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch && isSafeHref(imgMatch[2])) {
      blocks.push(
        <figure
          key={`img-${i}`}
          className="my-5 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imgMatch[2].trim()}
            alt={imgMatch[1] || "文章配圖"}
            className="max-h-[460px] w-full object-cover"
            loading="lazy"
          />
          {imgMatch[1] ? (
            <figcaption className="px-3.5 py-2 text-center text-xs font-medium text-[var(--ink-muted)]">
              {imgMatch[1]}
            </figcaption>
          ) : null}
        </figure>,
      );
      i += 1;
      continue;
    }

    // 引用 >
    if (line.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`q-${i}`}
          className="my-5 rounded-r-2xl border-l-4 border-[var(--accent)] bg-[var(--paper)] px-4 py-3 text-[15px] italic leading-8 text-[var(--ink-soft)]"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx}>{renderInline(ql)}</p>
          ))}
        </blockquote>,
      );
      continue;
    }

    // 無序清單 - 或 *
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul
          key={`ul-${i}`}
          className="my-3.5 list-disc space-y-1.5 pl-5 text-[15.5px] leading-8 text-[var(--ink-soft)]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // 有序清單 1.
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="my-3.5 list-decimal space-y-1.5 pl-5 text-[15.5px] leading-8 text-[var(--ink-soft)]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // 分隔線
    if (/^---+$/.test(line)) {
      blocks.push(<hr key={`hr-${i}`} className="my-7 border-[var(--line-soft)]" />);
      i += 1;
      continue;
    }

    // 一般段落
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,3}\s|> |[-*]\s|\d+\.\s|---+$|!\[|:::)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p key={`p-${i}`} className="my-3.5 text-[15.5px] leading-[1.9] text-[var(--ink-soft)]">
        {renderInline(paraLines.join(" "))}
      </p>,
    );
  }

  return <div className="break-words">{blocks}</div>;
}
