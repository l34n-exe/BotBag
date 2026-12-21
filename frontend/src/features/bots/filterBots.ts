import type { BotRecord } from '../../types/database'

export function filterBots(
  bots: readonly BotRecord[],
  query: string,
  category: string,
): BotRecord[] {
  const normalizedQuery = query.trim().toLocaleLowerCase('es')

  return bots.filter((bot) => {
    const botCategory = bot.category || 'Sin categoría'
    const matchesCategory = category === 'Todas' || botCategory === category
    if (!matchesCategory) return false
    if (!normalizedQuery) return true

    return [bot.name, bot.description ?? '', bot.notes, botCategory]
      .some((value) => value.toLocaleLowerCase('es').includes(normalizedQuery))
  })
}
