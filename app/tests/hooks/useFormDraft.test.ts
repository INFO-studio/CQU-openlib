import { describe, expect, it } from 'vite-plus/test';
import { mergeDraft } from '~/hooks/useFormDraft';

describe('mergeDraft', () => {
  const defaults = {
    title: '',
    count: '1',
    books: [] as Array<{ title: string }>,
    enabled: false,
  };

  it('merges valid saved fields and applies non-empty seed', () => {
    const result = mergeDraft(
      defaults,
      { title: '高数', count: '2', books: [{ title: '同济' }], enabled: true },
      { title: '线代' },
    );
    expect(result).toEqual({
      title: '线代',
      count: '2',
      books: [{ title: '同济' }],
      enabled: true,
    });
  });

  it('falls back to defaults when saved fields have corrupted types', () => {
    const result = mergeDraft(defaults, {
      title: 123,
      count: null,
      books: 'not-an-array',
      enabled: 'yes',
    });
    expect(result).toEqual(defaults);
  });

  it('ignores non-object or array saved drafts', () => {
    expect(mergeDraft(defaults, ['bad'])).toEqual(defaults);
    expect(mergeDraft(defaults, null)).toEqual(defaults);
  });
});
