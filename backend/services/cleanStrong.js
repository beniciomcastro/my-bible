export function cleanStrongText(text = "") {
  return String(text)
    .replace(/<ref[^>]*>.*?<\/ref>/gis, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?b>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanTranslatedEntry(entry) {
  return {
    codigo: entry.codigo || "",
    idioma: entry.idioma || "",
    original: entry.original || "",
    transliteracao: entry.transliteracao || "",
    glossario: cleanStrongText(entry.glossario || ""),
    definicao_curta: cleanStrongText(entry.definicao_curta || ""),
    sentidos: Array.isArray(entry.sentidos)
      ? entry.sentidos.map(cleanStrongText)
      : [],
    uso_biblico: cleanStrongText(entry.uso_biblico || ""),
  };
}
