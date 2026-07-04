import { RetryPolicy } from '@prisma/client';

// Calculate retry delay timing based on the strategy settings
export function calculateNextRun(policy: RetryPolicy, attempt: number): Date {
  let delay = policy.baseDelayMs;

  if (policy.strategy === 'LINEAR') {
    // Increase delay time proportionally with the attempt number
    delay = policy.baseDelayMs * attempt;
  } else if (policy.strategy === 'EXPONENTIAL') {
    // Scale delay exponentially to reduce database write pressures
    delay = policy.baseDelayMs * Math.pow(policy.factor, attempt - 1);
  }

  // Cap retry delays to avoid excessively long scheduling windows
  if (delay > policy.maxDelayMs) {
    delay = policy.maxDelayMs;
  }

  return new Date(Date.now() + delay);
}
