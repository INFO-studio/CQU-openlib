import { apiUrl } from '~/lib/apiBase';

export type StagingFileRef = {
  key: string;
  name: string;
  size: number;
};

export type UploadProgress = {
  phase: 'idle' | 'upload' | 'submit';
  fileIndex: number;
  fileTotal: number;
  /** Current file upload ratio in [0, 1]. */
  fileProgress?: number;
};

type TokenResponse = {
  success?: boolean;
  token?: string;
  key?: string;
  uploadHost?: string;
  message?: string;
};

/** Single source for the per-file cap: guard, error text and question hints. */
export const MAX_UPLOAD_MB = 50;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

export const UPLOAD_HINT = `提交时才会开始上传；单文件不超过 ${MAX_UPLOAD_MB}MB。`;

export const oversizeMessage = (file: File) =>
  `「${file.name}」超过 ${MAX_UPLOAD_MB}MB 上限`;

/** Validator for a required file question: presence, then the size cap. */
export const requireFile =
  (file: File | null, missing: string) => (): string | null => {
    if (!file) return missing;
    if (file.size > MAX_UPLOAD_BYTES) return oversizeMessage(file);
    return null;
  };

export const IDLE_UPLOAD_PROGRESS: UploadProgress = {
  phase: 'idle',
  fileIndex: 0,
  fileTotal: 0,
};

const readErrorMessage = async (res: Response, fallback: string) => {
  try {
    const data = (await res.json()) as { message?: string };
    if (data.message?.trim()) return data.message.trim();
  } catch {
    /* ignore */
  }
  return fallback;
};

const UPLOAD_TIMEOUT_MS = 120_000;
const PROGRESS_THROTTLE_MS = 80;

/** Mint one Qiniu upload token from our API. */
export const mintStagingToken = async (
  filename: string,
  signal?: AbortSignal,
): Promise<{ token: string; key: string; uploadHost: string }> => {
  const res = await fetch(apiUrl('/staging/token'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ filename }),
    signal,
  });
  if (!res.ok) {
    throw new Error(
      await readErrorMessage(res, `签发上传凭证失败（${res.status}）`),
    );
  }
  const data = (await res.json()) as TokenResponse;
  if (!data.token || !data.key || !data.uploadHost) {
    throw new Error(data.message?.trim() || '签发上传凭证失败');
  }
  return { token: data.token, key: data.key, uploadHost: data.uploadHost };
};

/** Upload one file to Qiniu with XHR progress (0–1 for this file). */
export const uploadToQiniu = (
  file: File,
  minted: { token: string; key: string; uploadHost: string },
  onFileProgress?: (ratio: number) => void,
  signal?: AbortSignal,
): Promise<StagingFileRef> =>
  new Promise((resolve, reject) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error(oversizeMessage(file)));
      return;
    }
    if (signal?.aborted) {
      reject(new Error(`上传「${file.name}」已取消`));
      return;
    }

    const body = new FormData();
    body.append('token', minted.token);
    body.append('key', minted.key);
    body.append('file', file);

    const xhr = new XMLHttpRequest();
    const onAbort = () => xhr.abort();
    const cleanup = () => signal?.removeEventListener('abort', onAbort);
    signal?.addEventListener('abort', onAbort, { once: true });

    xhr.open('POST', minted.uploadHost);
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.upload.onprogress = (ev) => {
      if (!ev.lengthComputable || ev.total <= 0) return;
      onFileProgress?.(Math.min(1, ev.loaded / ev.total));
    };
    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        onFileProgress?.(1);
        resolve({ key: minted.key, name: file.name, size: file.size });
        return;
      }
      reject(new Error(`上传「${file.name}」失败（${xhr.status}）`));
    };
    xhr.onerror = () => {
      cleanup();
      reject(new Error(`上传「${file.name}」网络错误`));
    };
    xhr.ontimeout = () => {
      cleanup();
      reject(new Error(`上传「${file.name}」超时，请稍后重试`));
    };
    xhr.onabort = () => {
      cleanup();
      reject(new Error(`上传「${file.name}」已取消`));
    };
    xhr.send(body);
  });

/**
 * Serial upload: mint token → Qiniu for each file, one after another.
 */
export const uploadFilesSerially = async (
  files: File[],
  onProgress?: (progress: UploadProgress) => void,
  signal?: AbortSignal,
): Promise<StagingFileRef[]> => {
  const total = files.length;
  if (total === 0) return [];

  const results: StagingFileRef[] = [];
  for (let i = 0; i < total; i += 1) {
    const file = files[i]!;
    onProgress?.({
      phase: 'upload',
      fileIndex: i + 1,
      fileTotal: total,
      fileProgress: 0,
    });

    const minted = await mintStagingToken(file.name, signal);
    let lastPercent = 0;
    let lastReportAt = 0;
    const ref = await uploadToQiniu(
      file,
      minted,
      (ratio) => {
        const percent = Math.round(ratio * 100);
        const now = Date.now();
        if (
          percent !== 100 &&
          (percent === lastPercent || now - lastReportAt < PROGRESS_THROTTLE_MS)
        ) {
          return;
        }
        lastPercent = percent;
        lastReportAt = now;
        onProgress?.({
          phase: 'upload',
          fileIndex: i + 1,
          fileTotal: total,
          fileProgress: ratio,
        });
      },
      signal,
    );
    results.push(ref);
  }

  return results;
};

export type SubmitFormResult = { id: string };

/** POST /form after optional serial file uploads. */
export const submitForm = async <TPayload>(
  type: string,
  payload: TPayload,
  signal?: AbortSignal,
): Promise<SubmitFormResult> => {
  const res = await fetch(apiUrl('/form'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type, payload }),
    signal,
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `提交失败（${res.status}）`));
  }
  const data = (await res.json()) as {
    success?: boolean;
    id?: string;
    message?: string;
  };
  if (!data.success || !data.id) {
    throw new Error(data.message?.trim() || '提交失败');
  }
  return { id: data.id };
};

/** Upload files (if any), then submit form. */
export const submitFormWithFiles = async <TPayload>(opts: {
  type: string;
  files: File[];
  buildPayload: (uploaded: StagingFileRef[]) => TPayload;
  onProgress?: (progress: UploadProgress) => void;
  signal?: AbortSignal;
}): Promise<SubmitFormResult> => {
  const { type, files, buildPayload, onProgress, signal } = opts;
  const fileTotal = files.length;

  const uploaded =
    fileTotal === 0 ? [] : await uploadFilesSerially(files, onProgress, signal);

  onProgress?.({
    phase: 'submit',
    fileIndex: fileTotal,
    fileTotal,
  });

  return submitForm(type, buildPayload(uploaded), signal);
};
