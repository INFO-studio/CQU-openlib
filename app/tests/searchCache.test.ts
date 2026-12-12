import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { findExactCourseCodes } from '~/queries/search';
import {
  readSearchCache,
  type SearchCache,
  searchCacheFile,
  writeSearchCache,
} from '../../vite/docSearch';

const withTemporaryRoot = <T>(run: (root: string) => T): T => {
  const root = mkdtempSync(join(tmpdir(), 'cqu-openlib-search-'));
  try {
    return run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

describe('search cache', () => {
  it('preserves generated Pagefind files, course code chunks, and zh vocab', () => {
    withTemporaryRoot((root) => {
      const cache: SearchCache = {
        version: 2,
        fingerprint: 'fingerprint',
        recordCount: 2,
        files: [
          {
            path: 'pagefind.js',
            content: Uint8Array.from([1, 2, 3]),
          },
        ],
        courseCodeChunks: [['B', '{"B1":[]}']],
        zhVocab: '户外\n素质',
      };

      writeSearchCache(root, cache);

      expect(readSearchCache(root)).toEqual(cache);
    });
  });

  it('ignores version 1 caches without zhVocab', () => {
    withTemporaryRoot((root) => {
      writeSearchCache(root, {
        version: 1,
        fingerprint: 'fingerprint',
        recordCount: 2,
        files: [],
        courseCodeChunks: [],
      } as unknown as SearchCache);

      expect(readSearchCache(root)).toBeNull();
    });
  });

  it('ignores an unreadable cache', () => {
    withTemporaryRoot((root) => {
      const file = searchCacheFile(root);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, 'not a serialized cache');

      expect(readSearchCache(root)).toBeNull();
    });
  });
});

describe('findExactCourseCodes', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('evicts a rejected chunk promise so a subsequent retry can succeed', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('bad gateway', { status: 502 }))
      .mockResolvedValueOnce(
        Response.json({
          test99999: [{ title: '测试课程', path: '/course/测试课程' }],
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(findExactCourseCodes('TEST99999')).rejects.toThrow(
      'course code chunk 502',
    );
    await expect(findExactCourseCodes('TEST99999')).resolves.toEqual([
      { title: '测试课程', path: '/course/测试课程' },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
