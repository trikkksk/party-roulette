import { IntensityLevel, PlayableCategoryId } from '../types/game';

export interface GeneratedCardDraft {
  sk: string;
  en: string;
  category: PlayableCategoryId;
  intensity: IntensityLevel;
}

export async function generateAICards(params: {
  theme: string;
  category: PlayableCategoryId;
  intensity: IntensityLevel;
  count?: number;
}): Promise<GeneratedCardDraft[]> {
  const res = await fetch('/api/cards/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to generate AI cards.');
  }
  return Array.isArray(data?.cards) ? data.cards : [];
}

export async function translateCardText(
  text: string,
  targetLang: 'sk' | 'en'
): Promise<string> {
  const res = await fetch('/api/cards/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, targetLang }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to translate text.');
  }
  return String(data?.translated || '');
}
