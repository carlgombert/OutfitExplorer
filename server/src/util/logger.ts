export function logError(endpoint: string, params: Record<string, any>, err: unknown) {
  const errorMsg = err instanceof Error ? err.message : String(err);
  const errorStack = err instanceof Error ? err.stack : "";
  console.error(`[${endpoint}] Error:`, {
    message: errorMsg,
    params,
    stack: errorStack,
    timestamp: new Date().toISOString(),
  });
}
