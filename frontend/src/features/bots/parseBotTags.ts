export function parseBotTags(value: string): string[] {
  const seen = new Set<string>()
  const tags: string[] = []

  for (const part of value.split(',')) {
    const tag = part.trim()
    const normalizedTag = tag.toLocaleLowerCase('es')
    if (!tag || seen.has(normalizedTag)) continue

    seen.add(normalizedTag)
    tags.push(tag)
  }

  return tags
}
