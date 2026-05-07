const CORS_HINT =
  "Upload was blocked by R2 CORS (browser sends OPTIONS then PUT). In Cloudflare: R2 → bucket → Settings → CORS — paste document-be/infrastructure/r2-cors-policy.json (includes localhost:3000/3001 + OPTIONS). Re-save after edits.";

export type PresignedPutLike = {
  url: string;
  method: string;
  headers: Record<string, string>;
};

/**
 * PUT file bytes to a presigned S3/R2 URL (browser uploads).
 */
export function putToPresignedUrl(options: {
  presigned: PresignedPutLike;
  file: File;
  onProgress: (pct: number) => void;
  attachXhr: (xhr: XMLHttpRequest) => void;
}): Promise<void> {
  const { presigned, file, onProgress, attachXhr } = options;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    attachXhr(xhr);
    xhr.open(presigned.method, presigned.url, true);
    for (const [key, value] of Object.entries(presigned.headers)) {
      try {
        xhr.setRequestHeader(key, value);
      } catch {
        /* forbidden header names */
      }
    }

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress(Math.round((event.loaded / event.total) * 100));
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      if (xhr.status === 0) {
        reject(new Error(CORS_HINT));
        return;
      }
      reject(new Error(`Storage rejected the upload (HTTP ${xhr.status}). Please try again.`));
    };
    xhr.onerror = () => {
      if (xhr.status === 0) {
        reject(new Error(CORS_HINT));
        return;
      }
      reject(new Error("Network error uploading file."));
    };
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.send(file);
  });
}
