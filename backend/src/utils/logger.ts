export const logger = {
  // Trace debug events in non-production diagnostics
  debug: (message: string, ...args: unknown[]) => {
    if (process.env.NODE_ENV !== 'production') {
      console.debug(`[DEBUG] [${new Date().toISOString()}] ${message}`, ...args);
    }
  },

  // Log system operational metrics and request logs
  info: (message: string, ...args: unknown[]) => {
    console.log(`[INFO]  [${new Date().toISOString()}] ${message}`, ...args);
  },

  // Highlight handled errors or potential service degradation
  warn: (message: string, ...args: unknown[]) => {
    console.warn(`[WARN]  [${new Date().toISOString()}] ${message}`, ...args);
  },

  // Document system crashes or failed operations
  error: (message: string, error?: unknown, ...args: unknown[]) => {
    console.error(`[ERROR] [${new Date().toISOString()}] ${message}`, error || '', ...args);
  },
};
