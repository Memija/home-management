import { DecodedPdfImage, buildPdfFontEncodingDict } from './pdf-encoding';
import { ParsedTrueTypeFont, buildCidWidthsArray, buildToUnicodeCMap } from './pdf-truetype';

export interface PdfImageEntry {
  readonly name: string;
  readonly image: DecodedPdfImage;
}

export interface PdfSerializationInput {
  readonly pageWidthPt: number;
  readonly pageHeightPt: number;
  readonly pages: readonly (readonly string[])[];
  readonly images: readonly PdfImageEntry[];
  readonly regularFont?: ParsedTrueTypeFont;
  readonly boldFont?: ParsedTrueTypeFont;
  readonly usedRegularGlyphs: ReadonlyMap<number, number>;
  readonly usedBoldGlyphs: ReadonlyMap<number, number>;
}

type AddObjectFn = (body: string | Uint8Array) => number;

/**
 * Formats a numeric coordinate or value cleanly for PDF streams.
 */
export function fmtPdfNumber(n: number): string {
  if (Number.isInteger(n)) {
    return String(n);
  }
  const fixed = n.toFixed(2);
  let end = fixed.length;
  while (end > 0 && fixed[end - 1] === '0') {
    end--;
  }
  if (end > 0 && fixed[end - 1] === '.') {
    end--;
  }
  return fixed.slice(0, end);
}

function asciiBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = (str.codePointAt(i) ?? 0) & 0xff;
  }
  return out;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function wrapStream(dictEntries: string, payload: Uint8Array): Uint8Array {
  return concatBytes([
    asciiBytes(`<< ${dictEntries} >>\nstream\n`),
    payload,
    asciiBytes('\nendstream'),
  ]);
}

function emitTrueTypeFontObject(
  addObj: AddObjectFn,
  baseName: string,
  font: ParsedTrueTypeFont,
  usedGlyphs: ReadonlyMap<number, number>,
  stemV: number,
): number {
  const payload = font.compressedBytes ?? font.rawBytes;
  const filterEntry = font.compressedBytes ? ' /Filter /FlateDecode' : '';
  const fontStreamId = addObj(
    wrapStream(`/Length ${payload.length} /Length1 ${font.rawBytes.length}${filterEntry}`, payload),
  );

  const descriptorId = addObj(
    `<< /Type /FontDescriptor /FontName /${baseName} /Flags ${font.flags} /FontBBox [${font.bbox.join(' ')}] /ItalicAngle ${fmtPdfNumber(font.italicAngle)} /Ascent ${font.ascent} /Descent ${font.descent} /CapHeight ${font.capHeight} /StemV ${stemV} /FontFile2 ${fontStreamId} 0 R >>`,
  );

  const cidFontId = addObj(
    `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${baseName} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptorId} 0 R /CIDToGIDMap /Identity /DW 1000 /W ${buildCidWidthsArray(font, usedGlyphs)} >>`,
  );

  const cmapBytes = asciiBytes(buildToUnicodeCMap(usedGlyphs));
  const toUnicodeId = addObj(wrapStream(`/Length ${cmapBytes.length}`, cmapBytes));

  return addObj(
    `<< /Type /Font /Subtype /Type0 /BaseFont /${baseName} /Encoding /Identity-H /DescendantFonts [${cidFontId} 0 R] /ToUnicode ${toUnicodeId} 0 R >>`,
  );
}

function emitFontResources(addObj: AddObjectFn, input: PdfSerializationInput): string[] {
  const { regularFont, boldFont, usedRegularGlyphs, usedBoldGlyphs } = input;
  if (regularFont || boldFont) {
    const entries: string[] = [];
    if (regularFont) {
      const id = emitTrueTypeFontObject(
        addObj,
        'HomeMgmtUnicodeRegular',
        regularFont,
        usedRegularGlyphs,
        80,
      );
      entries.push(`/F1 ${id} 0 R`);
    }
    if (boldFont && (!regularFont || usedBoldGlyphs.size > 0)) {
      const id = emitTrueTypeFontObject(
        addObj,
        'HomeMgmtUnicodeBold',
        boldFont,
        usedBoldGlyphs,
        120,
      );
      entries.push(`/F2 ${id} 0 R`);
    }
    return entries;
  }

  const encodingId = addObj(buildPdfFontEncodingDict());
  const fontRegularId = addObj(
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding ${encodingId} 0 R >>`,
  );
  const fontBoldId = addObj(
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding ${encodingId} 0 R >>`,
  );
  return [`/F1 ${fontRegularId} 0 R`, `/F2 ${fontBoldId} 0 R`];
}

function emitImageXObjects(addObj: AddObjectFn, images: readonly PdfImageEntry[]): string[] {
  const entries: string[] = [];
  for (const { name, image } of images) {
    let smaskRef = '';
    if (image.alpha) {
      const smaskId = addObj(
        wrapStream(
          `/Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Length ${image.alpha.length}`,
          image.alpha,
        ),
      );
      smaskRef = ` /SMask ${smaskId} 0 R`;
    }

    const imgId = addObj(
      wrapStream(
        `/Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8${smaskRef} /Length ${image.rgb.length}`,
        image.rgb,
      ),
    );
    entries.push(`/${name} ${imgId} 0 R`);
  }
  return entries;
}

/**
 * Serializes PDF pages, fonts, and image XObjects into a spec-compliant PDF 1.4 binary buffer
 * with accurate byte-offset xref table and trailer.
 */
export function serializePdfDocument(input: PdfSerializationInput): Uint8Array {
  const objects: Uint8Array[] = [];
  const addObj: AddObjectFn = (body) => {
    objects.push(typeof body === 'string' ? asciiBytes(body) : body);
    return objects.length;
  };

  const catalogId = addObj(''); // 1
  const pagesId = addObj(''); // 2
  const fontEntries = emitFontResources(addObj, input);
  const xObjectEntries = emitImageXObjects(addObj, input.images);

  const xObjectDict =
    xObjectEntries.length > 0 ? ` /XObject << ${xObjectEntries.join(' ')} >>` : '';
  const resources = `<< /Font << ${fontEntries.join(' ')} >>${xObjectDict} >>`;
  const widthPt = fmtPdfNumber(input.pageWidthPt);
  const heightPt = fmtPdfNumber(input.pageHeightPt);

  const pageIds: number[] = [];
  for (const commands of input.pages) {
    const streamBytes = asciiBytes(commands.join('\n'));
    const contentId = addObj(wrapStream(`/Length ${streamBytes.length}`, streamBytes));
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${widthPt} ${heightPt}] /Resources ${resources} /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  const kids = pageIds.map((id) => `${id} 0 R`).join(' ');
  objects[catalogId - 1] = asciiBytes(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  objects[pagesId - 1] = asciiBytes(`<< /Type /Pages /Kids [${kids}] /Count ${pageIds.length} >>`);

  const chunks: Uint8Array[] = [asciiBytes('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')];
  const offsets: number[] = [0];
  let byteOffset = chunks[0].length;

  for (let i = 0; i < objects.length; i++) {
    offsets.push(byteOffset);
    const header = asciiBytes(`${i + 1} 0 obj\n`);
    const footer = asciiBytes('\nendobj\n');
    chunks.push(header, objects[i], footer);
    byteOffset += header.length + objects[i].length + footer.length;
  }

  const xrefOffset = byteOffset;
  const xrefLines = [`xref\n0 ${objects.length + 1}\n`, '0000000000 65535 f \n'];
  for (let i = 1; i < offsets.length; i++) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  xrefLines.push(
    `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );
  chunks.push(asciiBytes(xrefLines.join('')));

  return concatBytes(chunks);
}
