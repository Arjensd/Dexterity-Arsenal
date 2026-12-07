"use client";
// [M4] Member 4 – Md. Abdullah (22299119) · Module 2 – renders Dexter's answers (a small, safe Markdown subset:
// paragraphs, "- " bullets, ### headings, **bold**, `inline code`, ``` code blocks). No raw HTML is ever injected.
import { Fragment, type ReactNode } from "react";
import { CheckCircle2, Lightbulb } from "lucide-react";

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i} className="font-bold text-ink-900">{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={i} className="rounded bg-primary-soft px-1.5 py-0.5 font-mono text-[0.85em] text-primary">{part.slice(1, -1)}</code>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

type Block = { kind: "p" | "ul" | "code" | "takeaways" | "h"; lines: string[]; lang?: string };

function parse(md: string): Block[] {
  const blocks: Block[] = [];
  const lines = md.replace(/\r/g, "").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("```")) {
      const code: string[] = [];
      const lang = line.slice(3).trim();
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) code.push(lines[i]);
      blocks.push({ kind: "code", lines: code, lang });
    } else if (/^#{1,4}\s+key takeaways/i.test(line)) {
      const items: string[] = [];
      while (i + 1 < lines.length && /^\s*[-*]\s+/.test(lines[i + 1])) items.push(lines[++i].replace(/^\s*[-*]\s+/, ""));
      blocks.push({ kind: "takeaways", lines: items });
    } else if (/^#{1,4}\s+/.test(line)) {
      blocks.push({ kind: "h", lines: [line.replace(/^#+\s+/, "")] });
    } else if (/^\s*[-*]\s+/.test(line)) {
      const last = blocks[blocks.length - 1];
      const item = line.replace(/^\s*[-*]\s+/, "");
      if (last?.kind === "ul") last.lines.push(item); else blocks.push({ kind: "ul", lines: [item] });
    } else if (line.trim()) {
      const last = blocks[blocks.length - 1];
      if (last?.kind === "p" && lines[i - 1]?.trim()) last.lines.push(line); else blocks.push({ kind: "p", lines: [line] });
    }
  }
  return blocks;
}

export function ChatMarkdown({ content }: { content: string }) {
  return (
    <div className="space-y-3 text-[14px] leading-relaxed text-ink-700">
      {parse(content).map((b, i) => {
        if (b.kind === "code") return (
          <pre key={i} className="overflow-x-auto rounded-2xl bg-ink-900 p-4 font-mono text-[12.5px] leading-relaxed text-[#e2e8f0]">
            {b.lines.map((l, j) => <div key={j} className={/^\s*(\/\/|#)/.test(l) ? "text-[#94a3b8]" : undefined}>{l || " "}</div>)}
          </pre>
        );
        if (b.kind === "takeaways") return (
          <div key={i} className="rounded-2xl border border-ink-100 bg-white p-3.5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-ink-900"><Lightbulb className="h-4 w-4 text-warning" /> Key takeaways</div>
            {b.lines.map((l, j) => <div key={j} className="flex gap-2 py-0.5 text-[13px]"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 fill-success text-white" />{inline(l)}</div>)}
          </div>
        );
        if (b.kind === "h") return <div key={i} className="font-bold text-ink-900">{inline(b.lines[0])}</div>;
        if (b.kind === "ul") return <ul key={i} className="list-disc space-y-1 pl-5 marker:text-primary">{b.lines.map((l, j) => <li key={j}>{inline(l)}</li>)}</ul>;
        const text = b.lines.join(" ");
        if (/^\*\*rule of thumb:?\*\*/i.test(text)) return <p key={i} className="font-semibold text-primary">{text.replace(/\*\*/g, "")}</p>;
        return <p key={i}>{inline(text)}</p>;
      })}
    </div>
  );
}
