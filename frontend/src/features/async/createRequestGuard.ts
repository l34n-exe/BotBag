export interface RequestGuard {
  begin(): number
  isCurrent(requestId: number): boolean
  invalidate(): void
}

export function createRequestGuard(): RequestGuard {
  let currentRequestId = 0

  return {
    begin: () => ++currentRequestId,
    isCurrent: (requestId) => requestId === currentRequestId,
    invalidate: () => {
      currentRequestId += 1
    },
  }
}
