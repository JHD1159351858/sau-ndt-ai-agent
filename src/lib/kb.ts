import kbRaw from '@/data/kbIndex.json';
import type { KbOverview, KbSearchResult } from './types';

interface IndexedDoc {
  filename: string;
  category: string;
  is_exercise: boolean;
  char_count: number;
  text: string;
}

interface CatalogFile {
  filename: string;
  category: string;
  ext: string;
  size: number;
  indexed: boolean;
}

const kbData = kbRaw as { docs: IndexedDoc[]; all_files: CatalogFile[] };

function extractSnippet(text: string, keywords: string[], windowSize = 200): string {
  for (const kw of keywords) {
    const idx = text.indexOf(kw);
    if (idx >= 0) {
      const start = Math.max(0, idx - Math.floor(windowSize / 2));
      const end = Math.min(text.length, idx + Math.floor(windowSize / 2));
      const snippet = text.slice(start, end).replace(/\s+/g, ' ').trim();
      return `${start > 0 ? '...' : ''}${snippet}${end < text.length ? '...' : ''}`;
    }
  }
  return text.slice(0, windowSize).replace(/\s+/g, ' ').trim();
}

export function getKbOverview(): KbOverview {
  const by_category: Record<string, number> = {};
  for (const d of kbData.docs) {
    by_category[d.category] = (by_category[d.category] || 0) + 1;
  }

  return {
    loaded: true,
    total: kbData.docs.length,
    by_category,
    docs: kbData.docs.map((d) => ({
      filename: d.filename,
      category: d.category,
      is_exercise: d.is_exercise,
      char_count: d.char_count,
      preview: d.text.slice(0, 180).replace(/\s+/g, ' ').trim(),
    })),
    all_files: kbData.all_files,
  };
}

export function searchKb(keywords: string[], topK = 5): KbSearchResult[] {
  const cleanKws = keywords.map((k) => k.trim()).filter(Boolean);
  if (!cleanKws.length || !kbData.docs.length) return [];

  const scored: KbSearchResult[] = [];
  for (const doc of kbData.docs) {
    let score = 0;
    for (const kw of cleanKws) {
      if (doc.filename.includes(kw)) score += 5;
      if (doc.category.includes(kw)) score += 2;
      let pos = 0;
      let hits = 0;
      while (hits < 50) {
        const idx = doc.text.indexOf(kw, pos);
        if (idx === -1) break;
        hits += 1;
        pos = idx + kw.length;
      }
      score += hits;
    }
    if (score > 0) {
      scored.push({
        filename: doc.filename,
        category: doc.category,
        snippet: extractSnippet(doc.text, cleanKws),
        score,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
