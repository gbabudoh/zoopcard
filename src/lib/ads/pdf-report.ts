interface PdfLine {
  text: string;
  bold?: boolean;
  size?: number;
}

function escapePdfText(input: string): string {
  // Replace non-ASCII characters with safe ASCII equivalents and escape PDF parens/backslashes
  return input
    .replace(/[^\x20-\x7E]/g, "-")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/**
 * Generates a valid multi-page PDF 1.4 document from structured text lines
 * with zero external dependencies.
 */
export function buildSimplePdf(lines: PdfLine[]): Buffer {
  const pageHeight = 792;
  const pageWidth = 612;
  const marginX = 48;
  const topY = 744;
  const bottomY = 52;

  const pages: string[][] = [[]];
  let y = topY;

  for (const line of lines) {
    const size = line.size ?? 10;
    const lineHeight = Math.round(size * 1.45);
    if (y - lineHeight < bottomY) {
      pages.push([]);
      y = topY;
    }
    const font = line.bold ? "/F2" : "/F1";
    const escaped = escapePdfText(line.text);
    pages[pages.length - 1].push(
      `BT ${font} ${size} Tf ${marginX} ${y} Td (${escaped}) Tj ET`
    );
    y -= lineHeight;
  }

  // PDF objects: 1=Catalog, 2=Pages, 3=FontF1(Helvetica), 4=FontF2(Helvetica-Bold), then [Page, Content] pairs
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  objects.push(""); // placeholder 1: Catalog
  objects.push(""); // placeholder 2: Pages
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  let nextObjNum = 5;
  for (const ops of pages) {
    const pageObjNum = nextObjNum++;
    const contentObjNum = nextObjNum++;
    pageObjNums.push(pageObjNum);

    const streamBody = ops.join("\n");
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>`
    );
    objects.push(
      `<< /Length ${Buffer.byteLength(streamBody, "utf8")} >>\nstream\n${streamBody}\nendstream`
    );
  }

  objects[0] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[1] = `<< /Type /Pages /Kids [${pageObjNums
    .map((n) => `${n} 0 R`)
    .join(" ")}] /Count ${pageObjNums.length} >>`;

  const chunks: string[] = ["%PDF-1.4\n"];
  const offsets: number[] = [0];
  let byteOffset = Buffer.byteLength(chunks[0], "utf8");

  for (let i = 0; i < objects.length; i++) {
    offsets.push(byteOffset);
    const entry = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    chunks.push(entry);
    byteOffset += Buffer.byteLength(entry, "utf8");
  }

  const xrefOffset = byteOffset;
  chunks.push(`xref\n0 ${objects.length + 1}\n`);
  chunks.push("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) {
    chunks.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  chunks.push(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );

  return Buffer.from(chunks.join(""), "utf8");
}

export function formatMoney(minorUnits: number, currency: string): string {
  return `${currency.toUpperCase()} ${(minorUnits / 100).toFixed(2)}`;
}
