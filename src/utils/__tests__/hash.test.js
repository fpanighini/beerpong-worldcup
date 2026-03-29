import { describe, it, expect } from 'vitest';
import { sha256 } from '../hash';

describe('sha256', () => {
  it('hashes admin123 correctly', async () => {
    const hash = await sha256('admin123');
    expect(hash).toBe('240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9');
  });

  it('hashes empty string', async () => {
    const hash = await sha256('');
    expect(hash).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('produces consistent output', async () => {
    const h1 = await sha256('test');
    const h2 = await sha256('test');
    expect(h1).toBe(h2);
  });

  it('returns 64-char hex string', async () => {
    const hash = await sha256('anything');
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]+$/);
  });
});
