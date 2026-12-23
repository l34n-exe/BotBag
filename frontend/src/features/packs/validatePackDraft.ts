export interface ValidPackDraft {
  name: string
  botIds: string[]
}

export function validatePackDraft(name: string, botIds: readonly string[]): ValidPackDraft {
  const normalizedName = name.trim()
  if (!normalizedName) throw new Error('Escribe un nombre para el pack.')
  if (normalizedName.length > 80)
    throw new Error('El nombre del pack no puede superar 80 caracteres.')
  if (botIds.length < 2) throw new Error('Selecciona al menos dos bots.')
  if (new Set(botIds).size !== botIds.length) {
    throw new Error('Cada bot solo puede incluirse una vez en el pack.')
  }

  return { name: normalizedName, botIds: [...botIds] }
}
