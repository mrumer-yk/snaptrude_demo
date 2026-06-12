import { prisma } from "@/lib/prisma";

const chunkSize = 700;

export function inferDocumentType(filename: string, fallback = "standard") {
  const lower = filename.toLowerCase();

  if (lower.includes("rfp")) {
    return "rfp";
  }

  if (lower.endsWith(".csv") || lower.endsWith(".xls") || lower.endsWith(".xlsx")) {
    return "excel_program";
  }

  if (lower.includes("revit") || lower.includes("bim")) {
    return "bim_standard";
  }

  if (lower.includes("presentation") || lower.includes("template")) {
    return "presentation";
  }

  return fallback;
}

export function tagsForDocument(type: string, text: string) {
  const lower = text.toLowerCase();
  const tags = new Set<string>([type]);

  for (const tag of ["school", "hospital", "office", "housing", "renovation", "mixed-use"]) {
    if (lower.includes(tag)) {
      tags.add(tag);
    }
  }

  for (const tag of ["program", "adjacency", "revit", "rhino", "presentation", "area", "pilot"]) {
    if (lower.includes(tag)) {
      tags.add(tag);
    }
  }

  return Array.from(tags);
}

export function chunkDocument(text: string) {
  const cleaned = text.replace(/\r/g, "").trim();
  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const chunks: string[] = [];

  for (const paragraph of paragraphs.length ? paragraphs : [cleaned]) {
    if (paragraph.length <= chunkSize) {
      chunks.push(paragraph);
      continue;
    }

    for (let index = 0; index < paragraph.length; index += chunkSize) {
      chunks.push(paragraph.slice(index, index + chunkSize).trim());
    }
  }

  return chunks.filter(Boolean);
}

export async function createUploadedDocument(input: {
  firmId: string;
  filename: string;
  type?: string;
  extractedText: string;
}) {
  const type = input.type ?? inferDocumentType(input.filename);
  const tags = tagsForDocument(type, input.extractedText);
  const document = await prisma.uploadedDocument.create({
    data: {
      firmId: input.firmId,
      type,
      filename: input.filename,
      extractedText: input.extractedText,
      parsedMetadata: JSON.stringify({
        type,
        tags,
        parser: "text-fallback",
        note: "V1 parses text/CSV directly and stores other uploaded file text when available."
      })
    }
  });

  const chunks = chunkDocument(input.extractedText);
  await prisma.documentChunk.createMany({
    data: chunks.map((chunk, index) => ({
      firmId: input.firmId,
      uploadedDocumentId: document.id,
      category: type,
      text: chunk,
      tags: JSON.stringify([...tags, `chunk_${index + 1}`])
    }))
  });

  return document;
}
