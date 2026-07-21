import Dexie, { type EntityTable } from 'dexie'
import type {
  ChatMessage,
  LLMSettings,
  PantryItem,
  Profile,
  ShoppingItem,
  WeekPlan,
  WishlistItem,
} from './types'

interface KV {
  key: string
  value: unknown
}

const db = new Dexie('nourish') as Dexie & {
  profile: EntityTable<Profile, 'id'>
  pantry: EntityTable<PantryItem, 'id'>
  plans: EntityTable<WeekPlan, 'id'>
  shopping: EntityTable<ShoppingItem, 'id'>
  wishlist: EntityTable<WishlistItem, 'id'>
  chat: EntityTable<ChatMessage, 'id'>
  kv: EntityTable<KV, 'key'>
}

db.version(1).stores({
  profile: 'id',
  pantry: '++id, name',
  plans: '++id, weekStart',
  shopping: '++id, name, addedAt',
  wishlist: '++id, savedAt',
  chat: '++id, createdAt',
  kv: 'key',
})

export default db

export async function getProfile(): Promise<Profile | undefined> {
  return db.profile.get('me')
}

export async function saveProfile(profile: Profile): Promise<void> {
  await db.profile.put({ ...profile, updatedAt: Date.now() })
}

export const DEFAULT_LLM_SETTINGS: LLMSettings = {
  preset: 'groq',
  baseUrl: 'https://api.groq.com/openai/v1',
  apiKey: '',
  model: 'llama-3.3-70b-versatile',
}

export const LLM_PRESETS: Record<
  string,
  { label: string; baseUrl: string; model: string; needsKey: boolean }
> = {
  groq: {
    label: 'Groq (free tier)',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    needsKey: true,
  },
  openrouter: {
    label: 'OpenRouter (free models)',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    needsKey: true,
  },
  ollama: {
    label: 'Ollama (local)',
    baseUrl: 'http://localhost:11434/v1',
    model: 'llama3.2',
    needsKey: false,
  },
  custom: {
    label: 'Custom (OpenAI-compatible)',
    baseUrl: '',
    model: '',
    needsKey: false,
  },
}

export async function getLLMSettings(): Promise<LLMSettings> {
  const row = await db.kv.get('llmSettings')
  return row ? (row.value as LLMSettings) : DEFAULT_LLM_SETTINGS
}

export async function saveLLMSettings(value: LLMSettings): Promise<void> {
  await db.kv.put({ key: 'llmSettings', value })
}
