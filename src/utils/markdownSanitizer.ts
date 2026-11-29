const CODE_FENCE_REGEX = /```[a-zA-Z0-9_-]*/g;
const HEADING_LINE_REGEX = /^\s*#{1,6}\s*(.+?)\s*$/;
const HR_LINE_REGEX = /^\s*[-*_]{3,}\s*$/;
const INDENTED_BULLET_REGEX = /^(\s{2,}|\t)[*+-]\s+(.*)$/;
const TOP_BULLET_REGEX = /^\s*[*+]\s+(.*)$/;
const DASH_BULLET_REGEX = /^\s*-\s+(.*)$/;

function stripInlineMarkers(text: string): string {
  return text
    .replace(/\*\*\*/g, "")
    .replace(/\*\*/g, "")
    .replace(/__/g, "")
    .replace(/\*/g, "")
    .replace(/#/g, "")
    .trimEnd();
}

function stripUnclosedInlineMarkers(line: string): string {
  const noHashes = line.replace(/#/g, "").replace(/\*\*\*/g, "").replace(/__/g, "");
  let out = "";
  let i = 0;
  while (i < noHashes.length) {
    if (noHashes.startsWith("**", i)) {
      const close = noHashes.indexOf("**", i + 2);
      if (close !== -1) {
        const inner = noHashes.slice(i + 2, close).replace(/\*/g, "");
        out += `**${inner}**`;
        i = close + 2;
      } else {
        i += 2;
      }
    } else if (noHashes[i] === "*") {
      const close = noHashes.indexOf("*", i + 1);
      if (close !== -1 && !noHashes.startsWith("**", close)) {
        const inner = noHashes.slice(i + 1, close);
        out += inner;
        i = close + 1;
      } else {
        i += 1;
      }
    } else {
      out += noHashes[i];
      i += 1;
    }
  }
  return out;
}

export const MarkdownSanitizer = {
  sanitizeToReadableText(raw: string): string {
    if (!raw) return "";
    const withoutFences = raw.replace(CODE_FENCE_REGEX, "").replace(/`/g, "");
    const cleanedLines = withoutFences.split(/\r?\n/).map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return "";
      if (HR_LINE_REGEX.test(trimmed)) return "";
      if (trimmed.startsWith("#")) {
        const m = HEADING_LINE_REGEX.exec(line);
        const title = m?.[1] ?? trimmed.replace(/^#+/, "").trim();
        return stripInlineMarkers(title);
      }
      const indentMatch = INDENTED_BULLET_REGEX.exec(line);
      if (indentMatch) {
        return `  ◦ ${stripInlineMarkers(indentMatch[2])}`;
      }
      const topMatch = TOP_BULLET_REGEX.exec(line);
      if (topMatch) {
        return `• ${stripInlineMarkers(topMatch[1])}`;
      }
      const dashMatch = DASH_BULLET_REGEX.exec(line);
      if (dashMatch) {
        return `• ${stripInlineMarkers(dashMatch[1])}`;
      }
      return stripInlineMarkers(line);
    });

    const output: string[] = [];
    let consecutiveBlank = 0;
    for (const l of cleanedLines) {
      if (!l.trim()) {
        consecutiveBlank += 1;
        if (consecutiveBlank <= 1 && output.length > 0) {
          output.push("");
        }
      } else {
        consecutiveBlank = 0;
        output.push(l);
      }
    }
    return output.join("\n").trim();
  },

  sanitizeStreamForRichDisplay(raw: string): string {
    if (!raw) return "";
    const withoutFences = raw.replace(CODE_FENCE_REGEX, "").replace(/`/g, "");
    return withoutFences
      .split(/\r?\n/)
      .map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return "";
        if (HR_LINE_REGEX.test(trimmed)) return "---";
        if (trimmed.startsWith("#")) {
          const heading = trimmed.replace(/^#+/, "").trim();
          return heading ? `### ${stripUnclosedInlineMarkers(heading)}` : "";
        }
        const indentMatch = INDENTED_BULLET_REGEX.exec(line);
        if (indentMatch) {
          return `  • ${stripUnclosedInlineMarkers(indentMatch[2])}`;
        }
        const topMatch = TOP_BULLET_REGEX.exec(line);
        if (topMatch) {
          return `• ${stripUnclosedInlineMarkers(topMatch[1])}`;
        }
        const dashMatch = DASH_BULLET_REGEX.exec(line);
        if (dashMatch) {
          return `• ${stripUnclosedInlineMarkers(dashMatch[1])}`;
        }
        return stripUnclosedInlineMarkers(line);
      })
      .join("\n");
  },
};
