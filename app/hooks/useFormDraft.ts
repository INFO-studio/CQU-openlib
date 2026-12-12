import {
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  clearFormDraft,
  readFormDraft,
  writeFormDraft,
} from '~/lib/formDrafts';
import type { FormSlug } from '~/lib/formTypes';

type Options<T extends object> = {
  slug: FormSlug;
  defaults: T;
  /** Non-empty navigation context takes precedence over saved drafts. */
  seed?: Partial<T>;
};

const applySeed = <T extends object>(base: T, seed?: Partial<T>): T => {
  const changes = Object.entries(seed ?? {}).filter(
    ([key, value]) =>
      value != null && value !== '' && base[key as keyof T] !== value,
  );
  return changes.length ? { ...base, ...Object.fromEntries(changes) } : base;
};

const matchesDefaultShape = (
  fallback: unknown,
  candidate: unknown,
): boolean => {
  if (candidate === undefined) return false;
  if (Array.isArray(fallback)) return Array.isArray(candidate);
  if (typeof fallback === 'string') return typeof candidate === 'string';
  if (typeof fallback === 'boolean') return typeof candidate === 'boolean';
  if (typeof fallback === 'number') {
    return typeof candidate === 'number' && Number.isFinite(candidate);
  }
  return true;
};

export const mergeDraft = <T extends object>(
  defaults: T,
  saved: unknown,
  seed?: Partial<T>,
): T => {
  const record =
    saved && typeof saved === 'object' && !Array.isArray(saved)
      ? (saved as Record<string, unknown>)
      : null;
  const sanitized = record
    ? (Object.fromEntries(
        Object.entries(defaults).map(([key, fallback]) => [
          key,
          matchesDefaultShape(fallback, record[key]) ? record[key] : fallback,
        ]),
      ) as T)
    : { ...defaults };
  return applySeed(sanitized, seed);
};

export const useFormDraft = <T extends object>({
  slug,
  defaults,
  seed,
}: Options<T>) => {
  const [values, setRawValues] = useState<T>(() =>
    mergeDraft(defaults, readFormDraft<T>(slug), seed),
  );

  // Only persist after an explicit user edit; survives StrictMode double-effects
  // and keeps opening an empty form from writing blank defaults to storage.
  const dirty = useRef(false);
  const seedKey = seed ? JSON.stringify(seed) : '';

  // SPA search-only navigations don't remount — re-apply seed when it changes.
  useEffect(() => {
    if (!seedKey) return;
    const parsed = JSON.parse(seedKey) as Partial<T>;
    setRawValues((prev) => applySeed(prev, parsed));
  }, [seedKey]);

  useEffect(() => {
    if (!dirty.current) return;
    const id = window.setTimeout(() => {
      writeFormDraft(slug, values);
    }, 200);
    return () => window.clearTimeout(id);
  }, [slug, values]);

  const setValues = useCallback((next: SetStateAction<T>) => {
    dirty.current = true;
    setRawValues(next);
  }, []);

  const setField = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    dirty.current = true;
    setRawValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const clear = useCallback(() => {
    dirty.current = false;
    clearFormDraft(slug);
    setRawValues(applySeed({ ...defaults }, seed));
  }, [defaults, seed, slug]);

  return { values, setField, setValues, clear };
};
