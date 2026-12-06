import type { NeedDraft } from './memory/store'
import type { Urgency } from './memory/types'

const ITEMS: { re: RegExp; item: string; category: string }[] = [
  { re: /\b(diapers?|pañales|panales|pañal|panal)\b/i, item: 'diapers', category: 'diapers' },
  { re: /\b(wipes?|toallitas)\b/i, item: 'wipes', category: 'diapers' },
  { re: /\b(f[oó]rmula|formula)\b/i, item: 'formula', category: 'groceries' },
  { re: /\b(milk|leche)\b/i, item: 'milk', category: 'groceries' },
  { re: /\b(dinner|cena|tacos?)\b/i, item: 'dinner', category: 'dinner' },
  { re: /\b(groceries|despensa|mandado)\b/i, item: 'groceries', category: 'groceries' },
]

const STRONG_NEED = /\b(need|needs|necesit\w*|out of|se acab\w*|falta\w*|restock|urgent\w*|ya no hay|no queda|sin|hay que comprar|queremos comprar)\b/i
const NEED_HINT = /\b(need|needs|necesit\w*|out of|se acab\w*|falta\w*|buy|restock|urgent\w*|ya no hay|no queda|sin|hay que comprar|queremos comprar)\b/i
const PAST_QUESTION = /\b(when did|last time|cu[aá]ndo compr|última vez|ultima vez|last buy|last purchase)\b/i
const URGENT = /\b(urgent\w*|hoy|today|asap|ahora mismo|right now)\b/i

/**
 * Deterministic notes from group chatter. Listen mode records these even if the model calls no tool.
 * A question about the past, with no stated need, is not a need.
 */
export function extractNeedsFromChatter(text: string, who?: string): NeedDraft[] {
  if (PAST_QUESTION.test(text) && !STRONG_NEED.test(text)) return []
  if (!NEED_HINT.test(text)) return []
  const urgency: Urgency = URGENT.test(text) ? 'high' : 'normal'
  const named = text.match(/\b(?:for|para)\s+([A-Za-zÁÉÍÓÚáéíóúÑñ][\wÁÉÍÓÚáéíóúÑñ]{1,24})/)
  const person = named?.[1] || who || ''
  const drafts: NeedDraft[] = []
  for (const row of ITEMS) {
    if (!row.re.test(text)) continue
    if (row.item === 'milk' && /\b(f[oó]rmula|formula)\b/i.test(text)) continue
    drafts.push({
      item: row.item,
      category: row.category,
      who: person,
      urgency,
      source: text.slice(0, 280),
    })
  }
  return drafts
}
