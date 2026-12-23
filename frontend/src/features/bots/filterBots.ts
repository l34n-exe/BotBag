import type { BotRecord } from '../../types/database'

export function filterBots(
  bots: readonly BotRecord[],
  query: string,
  category: string,
  packBotIds?: readonly string[],
): BotRecord[] {
  const normalizedQuery = query.trim().toLocaleLowerCase('es')
  const packBotIdSet = packBotIds === undefined ? null : new Set(packBotIds)

  return bots.filter((bot) => {
    const botCategory = bot.category || 'Sin categoría'
    const matchesCategory = category === 'Todas' || botCategory === category
    const matchesPack = packBotIdSet === null || packBotIdSet.has(bot.id)
    if (!matchesCategory || !matchesPack) return false
    if (!normalizedQuery) return true

    return [bot.name, bot.description ?? '', bot.notes, botCategory, ...bot.tags].some((value) =>
      value.toLocaleLowerCase('es').includes(normalizedQuery),
    )
  })
}
