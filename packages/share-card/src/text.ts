const getSegments = (text: string): string[] => {
  if (typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(undefined, {
      granularity: "grapheme",
    });
    return Array.from(segmenter.segment(text), (entry) => entry.segment);
  }

  return Array.from(text);
};

export interface WrappedText {
  lines: string[];
  truncated: boolean;
}

export const wrapText = (
  context: Pick<CanvasRenderingContext2D, "measureText">,
  text: string,
  maximumWidth: number,
  maximumLines: number,
): WrappedText => {
  const normalized = text.replace(/\r\n?/g, "\n").trim();

  if (!normalized || maximumLines <= 0 || maximumWidth <= 0) {
    return { lines: [], truncated: false };
  }

  const paragraphs = normalized.split("\n");
  const lines: string[] = [];
  let truncated = false;

  const pushEllipsis = (line: string): string => {
    let result = line;

    while (
      result.length > 0 &&
      context.measureText(`${result}…`).width > maximumWidth
    ) {
      result = getSegments(result).slice(0, -1).join("");
    }

    return `${result}…`;
  };

  for (const paragraph of paragraphs) {
    let currentLine = "";

    for (const segment of getSegments(paragraph)) {
      const candidate = `${currentLine}${segment}`;

      if (
        currentLine.length > 0 &&
        context.measureText(candidate).width > maximumWidth
      ) {
        lines.push(currentLine.trimEnd());
        currentLine = segment.trimStart();
      } else {
        currentLine = candidate;
      }

      if (lines.length >= maximumLines) {
        truncated = true;
        break;
      }
    }

    if (truncated) {
      break;
    }

    if (currentLine.length > 0 || paragraph.length === 0) {
      lines.push(currentLine.trimEnd());
    }

    if (lines.length > maximumLines) {
      truncated = true;
      break;
    }
  }

  if (lines.length > maximumLines) {
    lines.length = maximumLines;
    truncated = true;
  }

  const wasTooWide = lines.some(
    (line) => context.measureText(line).width > maximumWidth,
  );
  if (truncated || wasTooWide) {
    const lastIndex = maximumLines - 1;
    const lastLine = lines[lastIndex] ?? "";
    lines[lastIndex] = pushEllipsis(lastLine);
    truncated = true;
  }

  return { lines, truncated };
};
