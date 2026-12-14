import { describe, expect, it } from 'vitest';
import { fetchWithTransientRetry } from './transient-fetch.mjs';

const noDelay = { delayMs: 1 };

describe('fetchWithTransientRetry', () => {
  it('returns the first successful response', async () => {
    let calls = 0;
    const result = await fetchWithTransientRetry(async () => {
      calls += 1;
      return 'ok';
    }, noDelay);
    expect(result).toBe('ok');
    expect(calls).toBe(1);
  });

  it('retries a transient fetch failure', async () => {
    let calls = 0;
    const result = await fetchWithTransientRetry(async () => {
      calls += 1;
      if (calls < 3) throw new TypeError('fetch failed');
      return 'recovered';
    }, noDelay);
    expect(result).toBe('recovered');
    expect(calls).toBe(3);
  });

  it('gives up after the configured attempts', async () => {
    let calls = 0;
    await expect(fetchWithTransientRetry(async () => {
      calls += 1;
      throw new TypeError('fetch failed');
    }, { attempts: 3, delayMs: 1 })).rejects.toThrow('fetch failed');
    expect(calls).toBe(3);
  });

  it('does not retry a non-transient error', async () => {
    let calls = 0;
    await expect(fetchWithTransientRetry(async () => {
      calls += 1;
      throw new Error('AI 生成失败 (400)');
    }, noDelay)).rejects.toThrow('400');
    expect(calls).toBe(1);
  });
});