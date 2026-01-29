/**
 * Utility functions for the Phloop Server
 * Add reusable helper functions here as needed
 */

/**
 * Delays execution for the specified number of milliseconds
 * @param ms - Milliseconds to wait
 */
export async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
