export function getBotSaveErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    if ('code' in error && error.code === '23505') {
      return 'Bot ya registrado'
    }

    if ('message' in error && typeof error.message === 'string') {
      return `No se pudo guardar el bot: ${error.message}`
    }
  }

  return 'No se pudo guardar el bot. Inténtalo de nuevo.'
}
