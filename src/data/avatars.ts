export const AVATARS = [
  '🦊', '🐼', '🦁', '🐯', '🐸', '🐙', '🦄', '🐲',
  '👾', '🤖', '👻', '🎭', '🃏', '🎲', '👑', '⚡',
  '🔥', '🌙', '🌈', '🪩', '🎧', '🎸', '🚀', '🛸',
];

export const PROFILE_COLORS = [
  '#a855f7', // neon purple
  '#ec4899', // neon pink
  '#38bdf8', // electric blue
  '#22c55e', // neon green
  '#f59e0b', // amber
  '#f43f5e', // rose
  '#06b6d4', // cyan
  '#8b5cf6', // violet
  '#14b8a6', // teal
  '#eab308', // gold
];

export const REACTION_EMOJIS = ['😂', '🔥', '😱', '👏', '💀', '🥂', '💧', '❤️'];

export function createAvatar(index: number): string {
  return AVATARS[index % AVATARS.length];
}

export function createColor(index: number): string {
  return PROFILE_COLORS[index % PROFILE_COLORS.length];
}
