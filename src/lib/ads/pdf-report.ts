import fs from "fs";
import path from "path";
import zlib from "zlib";

interface PdfLine {
  text: string;
  bold?: boolean;
  size?: number;
}

interface EmbeddedRgbImage {
  width: number;
  height: number;
  compressedRgb: Buffer;
}

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, "-")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function loadPngAsPdfRgb(filePath: string): EmbeddedRgbImage | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const buf = fs.readFileSync(filePath);
    // Check PNG signature
    if (buf.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
      return null;
    }

    let offset = 8;
    let width = 0;
    let height = 0;
    let bitDepth = 8;
    let colorType = 6;
    const idatChunks: Buffer[] = [];

    while (offset + 8 <= buf.length) {
      const length = buf.readUInt32BE(offset);
      const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
      const dataStart = offset + 8;
      const dataEnd = dataStart + length;

      if (type === "IHDR") {
        width = buf.readUInt32BE(dataStart);
        height = buf.readUInt32BE(dataStart + 4);
        bitDepth = buf[dataStart + 8];
        colorType = buf[dataStart + 9];
      } else if (type === "IDAT") {
        idatChunks.push(buf.subarray(dataStart, dataEnd));
      } else if (type === "IEND") {
        break;
      }

      offset = dataEnd + 4; // skip 4-byte CRC
    }

    if (!width || !height || bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) {
      return null;
    }

    const channels = colorType === 6 ? 4 : 3;
    const stride = width * channels;
    const raw = zlib.inflateSync(Buffer.concat(idatChunks));
    const recon = Buffer.alloc(height * stride);

    for (let y = 0; y < height; y++) {
      const filterType = raw[y * (stride + 1)];
      const rowStart = y * (stride + 1) + 1;
      const outStart = y * stride;

      for (let x = 0; x < stride; x++) {
        const rawByte = raw[rowStart + x];
        const a = x >= channels ? recon[outStart + x - channels] : 0;
        const b = y > 0 ? recon[outStart - stride + x] : 0;
        const c = y > 0 && x >= channels ? recon[outStart - stride + x - channels] : 0;

        let val = rawByte;
        if (filterType === 1) val = (rawByte + a) & 0xff;
        else if (filterType === 2) val = (rawByte + b) & 0xff;
        else if (filterType === 3) val = (rawByte + ((a + b) >> 1)) & 0xff;
        else if (filterType === 4) val = (rawByte + paethPredictor(a, b, c)) & 0xff;

        recon[outStart + x] = val;
      }
    }

    const rgb = Buffer.alloc(width * height * 3);
    for (let i = 0; i < width * height; i++) {
      if (channels === 4) {
        const r = recon[i * 4];
        const g = recon[i * 4 + 1];
        const b = recon[i * 4 + 2];
        const a = recon[i * 4 + 3] / 255;
        // Composite onto white background
        rgb[i * 3] = Math.round(r * a + 255 * (1 - a));
        rgb[i * 3 + 1] = Math.round(g * a + 255 * (1 - a));
        rgb[i * 3 + 2] = Math.round(b * a + 255 * (1 - a));
      } else {
        rgb[i * 3] = recon[i * 3];
        rgb[i * 3 + 1] = recon[i * 3 + 1];
        rgb[i * 3 + 2] = recon[i * 3 + 2];
      }
    }

    return {
      width,
      height,
      compressedRgb: zlib.deflateSync(rgb),
    };
  } catch {
    return null;
  }
}

/**
 * Generates a valid multi-page PDF 1.4 document with the Zoopcard full logo
 * embedded on page 1 and zero external dependencies.
 */
export function buildSimplePdf(lines: PdfLine[]): Buffer {
  const pageHeight = 792;
  const pageWidth = 612;
  const marginX = 48;
  const bottomY = 52;

  const logoPath = path.join(process.cwd(), "public", "zoopcard-logo-lockup.png");
  const logo = loadPngAsPdfRgb(logoPath);

  const logoDrawWidth = 112;
  const logoDrawHeight = logo ? Math.round((logo.height / logo.width) * logoDrawWidth) : 0;
  const logoTopY = 744;

  const pages: string[][] = [[]];
  let y = logo ? logoTopY - logoDrawHeight - 20 : 744;

  if (logo) {
    const logoBottomY = logoTopY - logoDrawHeight;
    pages[0].push(
      `q ${logoDrawWidth} 0 0 ${logoDrawHeight} ${marginX} ${logoBottomY} cm /Im1 Do Q`
    );
  }

  for (const line of lines) {
    const size = line.size ?? 10;
    const lineHeight = Math.round(size * 1.45);
    if (y - lineHeight < bottomY) {
      pages.push([]);
      y = 744;
    }
    const font = line.bold ? "/F2" : "/F1";
    const escaped = escapePdfText(line.text);
    pages[pages.length - 1].push(
      `BT ${font} ${size} Tf ${marginX} ${y} Td (${escaped}) Tj ET`
    );
    y -= lineHeight;
  }

  // Objects: 1=Catalog, 2=Pages, 3=FontF1, 4=FontF2, (optional 5=LogoImage), then [Page, Content] pairs
  const objects: Buffer[] = [];
  const pageObjNums: number[] = [];

  objects.push(Buffer.alloc(0)); // 1: Catalog
  objects.push(Buffer.alloc(0)); // 2: Pages
  objects.push(Buffer.from("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", "utf8"));
  objects.push(Buffer.from("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>", "utf8"));

  let nextObjNum = 5;
  let logoObjNum: number | null = null;
  if (logo) {
    logoObjNum = nextObjNum++;
    const imgHeader = Buffer.from(
      `<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${logo.compressedRgb.length} >>\nstream\n`,
      "utf8"
    );
    const imgFooter = Buffer.from("\nendstream", "utf8");
    objects.push(Buffer.concat([imgHeader, logo.compressedRgb, imgFooter]));
  }

  const xObjectDict = logoObjNum ? ` /XObject << /Im1 ${logoObjNum} 0 R >>` : "";

  for (const ops of pages) {
    const pageObjNum = nextObjNum++;
    const contentObjNum = nextObjNum++;
    pageObjNums.push(pageObjNum);

    const streamBody = Buffer.from(ops.join("\n"), "utf8");
    objects.push(
      Buffer.from(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xObjectDict} >> /Contents ${contentObjNum} 0 R >>`,
        "utf8"
      )
    );
    objects.push(
      Buffer.concat([
        Buffer.from(`<< /Length ${streamBody.length} >>\nstream\n`, "utf8"),
        streamBody,
        Buffer.from("\nendstream", "utf8"),
      ])
    );
  }

  objects[0] = Buffer.from("<< /Type /Catalog /Pages 2 0 R >>", "utf8");
  objects[1] = Buffer.from(
    `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pageObjNums.length} >>`,
    "utf8"
  );

  const chunks: Buffer[] = [Buffer.from("%PDF-1.4\n", "utf8")];
  const offsets: number[] = [0];
  let byteOffset = chunks[0].length;

  for (let i = 0; i < objects.length; i++) {
    offsets.push(byteOffset);
    const prefix = Buffer.from(`${i + 1} 0 obj\n`, "utf8");
    const suffix = Buffer.from("\nendobj\n", "utf8");
    const entry = Buffer.concat([prefix, objects[i], suffix]);
    chunks.push(entry);
    byteOffset += entry.length;
  }

  const xrefOffset = byteOffset;
  const xrefLines = [`xref\n0 ${objects.length + 1}\n`, "0000000000 65535 f \n"];
  for (let i = 1; i < offsets.length; i++) {
    xrefLines.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  xrefLines.push(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );
  chunks.push(Buffer.from(xrefLines.join(""), "utf8"));

  return Buffer.concat(chunks);
}

export function formatMoney(minorUnits: number, currency: string): string {
  return `${currency.toUpperCase()} ${(minorUnits / 100).toFixed(2)}`;
}
