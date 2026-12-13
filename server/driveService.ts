import type { Response } from 'express';
import {
  isValidPdfMagicHeader,
  MAX_NOTE_PDF_BYTES,
  sanitizeDriveFileName,
} from '../src/shared/notesTypes';
import { HttpRequestError } from './mcqUploadService';

export interface DriveAboutUser {
  emailAddress: string;
  displayName: string;
}

export interface DriveFileMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  trashed: boolean;
}

export interface DriveClient {
  hasServerRefreshConfig(): boolean;
  hasActiveSessionToken(): boolean;
  setSessionToken(token: string, email?: string, expiresInSeconds?: number): void;
  clearSessionToken(revokeExplicitToken?: string): Promise<void>;
  resolveAccessToken(explicitAdminToken?: string): Promise<{
    accessToken: string;
    mode: 'oauth_popup' | 'server_refresh_token';
  }>;
  getAboutUser(accessToken: string): Promise<DriveAboutUser>;
  findOrCreateFolder(
    accessToken: string,
    folderName: string,
    parentId?: string,
  ): Promise<{ id: string; name: string; created: boolean }>;
  uploadPdfResumable(params: {
    accessToken: string;
    folderId: string;
    fileName: string;
    buffer: Buffer;
  }): Promise<{ driveFileId: string; driveFileName: string; fileSize: number; mimeType: 'application/pdf' }>;
  getFileMetadata(accessToken: string, driveFileId: string): Promise<DriveFileMeta>;
  streamFileToResponse(params: {
    accessToken: string;
    driveFileId: string;
    rangeHeader?: string;
    mode: 'preview' | 'download';
    downloadFileName: string;
    res: Response;
  }): Promise<void>;
  streamSharedDrivePdf(params: {
    driveFileId: string;
    rangeHeader?: string;
    mode: 'preview' | 'download';
    downloadFileName: string;
    res: Response;
  }): Promise<void>;
}

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const DRIVE_ABOUT_URL = 'https://www.googleapis.com/drive/v3/about';
const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const OAUTH_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';

let sessionTokenCache: {
  token: string;
  email: string;
  expiresAtMs: number;
} | null = null;

let refreshTokenCache: {
  token: string;
  expiresAtMs: number;
} | null = null;

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function getServerRefreshEnv(): {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
} | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || '';
  const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim() || '';
  if (!clientId || !clientSecret || !refreshToken) {
    return null;
  }
  return { clientId, clientSecret, refreshToken };
}

async function mintAccessTokenFromRefreshEnv(): Promise<string> {
  if (refreshTokenCache && refreshTokenCache.expiresAtMs > Date.now() + 60_000) {
    return refreshTokenCache.token;
  }
  const env = getServerRefreshEnv();
  if (!env) {
    throw new HttpRequestError(409, 'Server refresh token credentials are not configured.');
  }

  const body = new URLSearchParams({
    client_id: env.clientId,
    client_secret: env.clientSecret,
    refresh_token: env.refreshToken,
    grant_type: 'refresh_token',
  });

  const res = await fetch(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    refreshTokenCache = null;
    throw new HttpRequestError(
      502,
      `Google OAuth refresh failed (${res.status}). Check GOOGLE_DRIVE_REFRESH_TOKEN in Secrets. ${errText.slice(0, 200)}`,
    );
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new HttpRequestError(502, 'Google OAuth token response missing access_token.');
  }
  const ttlMs = Math.max(120, Number(data.expires_in || 3500) - 90) * 1000;
  refreshTokenCache = {
    token: data.access_token,
    expiresAtMs: Date.now() + ttlMs,
  };
  return data.access_token;
}

async function parseDriveErrorMessage(res: globalThis.Response): Promise<string> {
  const text = await res.text().catch(() => '');
  try {
    const parsed = JSON.parse(text) as { error?: { message?: string } };
    if (parsed?.error?.message) return parsed.error.message;
  } catch {
    // ignore
  }
  return text.slice(0, 250) || res.statusText || `HTTP ${res.status}`;
}

export const googleDriveClient: DriveClient = {
  hasServerRefreshConfig(): boolean {
    return getServerRefreshEnv() !== null;
  },

  hasActiveSessionToken(): boolean {
    return Boolean(sessionTokenCache && sessionTokenCache.expiresAtMs > Date.now() + 15_000);
  },

  setSessionToken(token: string, email = '', expiresInSeconds = 3300): void {
    const clean = token.trim();
    if (!clean) return;
    sessionTokenCache = {
      token: clean,
      email,
      expiresAtMs: Date.now() + Math.max(120, expiresInSeconds) * 1000,
    };
  },

  async clearSessionToken(revokeExplicitToken?: string): Promise<void> {
    const tokenToRevoke = revokeExplicitToken?.trim() || sessionTokenCache?.token || '';
    sessionTokenCache = null;
    refreshTokenCache = null;
    if (tokenToRevoke) {
      await fetch(`${OAUTH_REVOKE_URL}?token=${encodeURIComponent(tokenToRevoke)}`, {
        method: 'POST',
      }).catch(() => undefined);
    }
  },

  async resolveAccessToken(explicitAdminToken?: string) {
    const cleanedExplicit = explicitAdminToken?.trim();
    if (cleanedExplicit) {
      this.setSessionToken(cleanedExplicit);
      return { accessToken: cleanedExplicit, mode: 'oauth_popup' as const };
    }
    if (getServerRefreshEnv()) {
      const token = await mintAccessTokenFromRefreshEnv();
      return { accessToken: token, mode: 'server_refresh_token' as const };
    }
    if (sessionTokenCache && sessionTokenCache.expiresAtMs > Date.now() + 15_000) {
      return { accessToken: sessionTokenCache.token, mode: 'oauth_popup' as const };
    }
    throw new HttpRequestError(
      409,
      'Google Drive is not connected yet. Sign in with Google in Admin -> Notes Manager, or configure GOOGLE_DRIVE_REFRESH_TOKEN in AI Studio Secrets for 24/7 offline access.',
    );
  },

  async getAboutUser(accessToken: string): Promise<DriveAboutUser> {
    const res = await fetch(`${DRIVE_ABOUT_URL}?fields=user(emailAddress,displayName)`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.status === 401 || res.status === 403) {
      sessionTokenCache = null;
      throw new HttpRequestError(
        401,
        'Google Drive token was rejected or expired. Please reconnect Google Drive.',
      );
    }
    if (!res.ok) {
      const msg = await parseDriveErrorMessage(res);
      throw new HttpRequestError(502, `Google Drive verification failed: ${msg}`);
    }
    const json = (await res.json()) as {
      user?: { emailAddress?: string; displayName?: string };
    };
    return {
      emailAddress: json.user?.emailAddress || '',
      displayName: json.user?.displayName || '',
    };
  },

  async findOrCreateFolder(
    accessToken: string,
    folderName: string,
    parentId?: string,
  ): Promise<{ id: string; name: string; created: boolean }> {
    const escapedName = escapeDriveQueryValue(folderName.trim());
    const parentClause = parentId
      ? `'${escapeDriveQueryValue(parentId)}' in parents`
      : `'root' in parents`;
    const query = `mimeType = 'application/vnd.google-apps.folder' and trashed = false and name = '${escapedName}' and ${parentClause}`;

    const searchParams = new URLSearchParams({
      q: query,
      fields: 'files(id,name)',
      pageSize: '5',
      spaces: 'drive',
    });

    const searchRes = await fetch(`${DRIVE_FILES_URL}?${searchParams.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (searchRes.status === 401 || searchRes.status === 403) {
      sessionTokenCache = null;
      throw new HttpRequestError(401, 'Google Drive authorization expired. Please reconnect Google Drive.');
    }
    if (!searchRes.ok) {
      const msg = await parseDriveErrorMessage(searchRes);
      throw new HttpRequestError(502, `Google Drive folder lookup failed for "${folderName}": ${msg}`);
    }

    const searchData = (await searchRes.json()) as {
      files?: Array<{ id?: string; name?: string }>;
    };
    const existing = searchData.files?.find((f) => Boolean(f.id));
    if (existing?.id) {
      return {
        id: existing.id,
        name: existing.name || folderName,
        created: false,
      };
    }

    const createRes = await fetch(`${DRIVE_FILES_URL}?fields=id,name`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: folderName.trim(),
        mimeType: 'application/vnd.google-apps.folder',
        ...(parentId ? { parents: [parentId] } : {}),
      }),
    });

    if (!createRes.ok) {
      const msg = await parseDriveErrorMessage(createRes);
      throw new HttpRequestError(502, `Google Drive folder creation failed for "${folderName}": ${msg}`);
    }

    const createdData = (await createRes.json()) as { id?: string; name?: string };
    if (!createdData.id) {
      throw new HttpRequestError(502, `Google Drive did not return a folder ID for "${folderName}".`);
    }

    return {
      id: createdData.id,
      name: createdData.name || folderName,
      created: true,
    };
  },

  async uploadPdfResumable({ accessToken, folderId, fileName, buffer }) {
    if (!buffer || buffer.length === 0) {
      throw new HttpRequestError(400, 'Uploaded PDF file is empty.');
    }
    if (buffer.length > MAX_NOTE_PDF_BYTES) {
      throw new HttpRequestError(
        413,
        `PDF exceeds the ${Math.round(MAX_NOTE_PDF_BYTES / (1024 * 1024))} MB upload limit.`,
      );
    }
    if (!isValidPdfMagicHeader(buffer)) {
      throw new HttpRequestError(400, 'Invalid file signature. Only genuine PDF (%PDF-) files are allowed.');
    }

    const safeFileName = sanitizeDriveFileName(fileName);

    const initRes = await fetch(
      `${DRIVE_UPLOAD_URL}?uploadType=resumable&fields=id,name,mimeType,size`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': 'application/pdf',
          'X-Upload-Content-Length': String(buffer.length),
        },
        body: JSON.stringify({
          name: safeFileName,
          mimeType: 'application/pdf',
          parents: [folderId],
        }),
      },
    );

    if (initRes.status === 401 || initRes.status === 403) {
      sessionTokenCache = null;
      throw new HttpRequestError(401, 'Google Drive authorization expired. Please reconnect Google Drive.');
    }
    if (!initRes.ok) {
      const msg = await parseDriveErrorMessage(initRes);
      throw new HttpRequestError(502, `Google Drive resumable upload initiation failed: ${msg}`);
    }

    const sessionUri = initRes.headers.get('location');
    if (!sessionUri) {
      throw new HttpRequestError(502, 'Google Drive did not return a resumable upload session URI.');
    }

    const putRes = await fetch(sessionUri, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(buffer.length),
      },
      body: new Uint8Array(buffer),
    });

    if (!putRes.ok) {
      const msg = await parseDriveErrorMessage(putRes);
      throw new HttpRequestError(502, `Google Drive PDF upload failed: ${msg}`);
    }

    const uploaded = (await putRes.json()) as {
      id?: string;
      name?: string;
      mimeType?: string;
      size?: string | number;
    };

    if (!uploaded.id) {
      throw new HttpRequestError(502, 'Google Drive upload succeeded without returning a file ID.');
    }

    return {
      driveFileId: uploaded.id,
      driveFileName: uploaded.name || safeFileName,
      fileSize: Number(uploaded.size) || buffer.length,
      mimeType: 'application/pdf',
    };
  },

  async getFileMetadata(accessToken: string, driveFileId: string): Promise<DriveFileMeta> {
    const res = await fetch(
      `${DRIVE_FILES_URL}/${encodeURIComponent(driveFileId)}?fields=id,name,mimeType,size,trashed`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    if (res.status === 404) {
      throw new HttpRequestError(404, 'The PDF file no longer exists in Google Drive.');
    }
    if (res.status === 401 || res.status === 403) {
      throw new HttpRequestError(401, 'Google Drive authorization expired or lacks access to this file.');
    }
    if (!res.ok) {
      const msg = await parseDriveErrorMessage(res);
      throw new HttpRequestError(502, `Unable to fetch Drive file metadata: ${msg}`);
    }
    const data = (await res.json()) as {
      id?: string;
      name?: string;
      mimeType?: string;
      size?: string | number;
      trashed?: boolean;
    };
    return {
      id: data.id || driveFileId,
      name: data.name || 'study-note.pdf',
      mimeType: data.mimeType || 'application/pdf',
      size: Number(data.size || 0),
      trashed: Boolean(data.trashed),
    };
  },

  async streamFileToResponse({
    accessToken,
    driveFileId,
    rangeHeader,
    mode,
    downloadFileName,
    res,
  }) {
    const controller = new AbortController();
    const onClose = () => controller.abort();
    res.on('close', onClose);

    try {
      const upstreamHeaders: Record<string, string> = {
        Authorization: `Bearer ${accessToken}`,
      };
      if (rangeHeader && /^bytes=\d*-\d*$/i.test(rangeHeader.trim())) {
        upstreamHeaders.Range = rangeHeader.trim();
      }

      const driveRes = await fetch(
        `${DRIVE_FILES_URL}/${encodeURIComponent(driveFileId)}?alt=media`,
        {
          method: 'GET',
          headers: upstreamHeaders,
          signal: controller.signal,
        },
      );

      if (driveRes.status === 404) {
        throw new HttpRequestError(404, 'Study material file was not found in Google Drive.');
      }
      if (driveRes.status === 401 || driveRes.status === 403) {
        throw new HttpRequestError(
          503,
          'Study material streaming is temporarily unavailable because Google Drive access needs reconnection by the administrator.',
        );
      }
      if (!driveRes.ok && driveRes.status !== 206) {
        const msg = await parseDriveErrorMessage(driveRes);
        throw new HttpRequestError(502, `Unable to stream PDF from Google Drive: ${msg}`);
      }

      const safeFileName = sanitizeDriveFileName(downloadFileName).replace(/"/g, '');
      res.status(driveRes.status);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${mode === 'download' ? 'attachment' : 'inline'}; filename="${safeFileName}"`,
      );
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');

      const contentLength = driveRes.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      const contentRange = driveRes.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);

      if (!driveRes.body) {
        const buf = Buffer.from(await driveRes.arrayBuffer());
        res.end(buf);
        return;
      }

      const reader = driveRes.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (res.writableEnded || res.destroyed) {
          await reader.cancel().catch(() => undefined);
          break;
        }
        if (value && value.length > 0) {
          const canContinue = res.write(Buffer.from(value));
          if (!canContinue) {
            await new Promise<void>((resolve) => res.once('drain', resolve));
          }
        }
      }
      if (!res.writableEnded) {
        res.end();
      }
    } finally {
      res.off('close', onClose);
    }
  },

  async streamSharedDrivePdf({
    driveFileId,
    rangeHeader,
    mode,
    downloadFileName,
    res,
  }) {
    if (!/^[a-zA-Z0-9_-]{10,120}$/.test(driveFileId)) {
      throw new HttpRequestError(400, 'Invalid Google Drive file identifier.');
    }

    const controller = new AbortController();
    const onClose = () => controller.abort();
    res.on('close', onClose);

    try {
      const cleanRange =
        rangeHeader && /^bytes=\d*-\d*$/i.test(rangeHeader.trim())
          ? rangeHeader.trim()
          : '';
      const baseHeaders: Record<string, string> = {
        'User-Agent': 'SAU-Tayari-Library/1.0',
      };
      if (cleanRange) {
        baseHeaders.Range = cleanRange;
      }

      const initialUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveFileId)}`;
      let driveRes = await fetch(initialUrl, {
        method: 'GET',
        headers: baseHeaders,
        redirect: 'follow',
        signal: controller.signal,
      });

      if (driveRes.status === 404) {
        throw new HttpRequestError(
          404,
          'This Google Drive PDF could not be found. It may have been removed or moved to Trash.',
        );
      }

      const contentType = (driveRes.headers.get('content-type') || '').toLowerCase();
      if (driveRes.url.includes('accounts.google.com')) {
        throw new HttpRequestError(
          403,
          'This Google Drive PDF is private. Please set Drive link sharing to "Anyone with the link" or connect Google Drive in Admin.',
        );
      }

      // Handle Google Drive virus-scan confirmation HTML page for larger shared PDFs
      if (contentType.includes('text/html')) {
        const html = await driveRes.text();
        if (/file you have requested does not exist|error 404/i.test(html)) {
          throw new HttpRequestError(
            404,
            'This Google Drive PDF does not exist or has been deleted.',
          );
        }

        const actionMatch = html.match(/<form[^>]*id=["']download-form["'][^>]*action=["']([^"']+)["']/i);
        const hiddenInputs = Array.from(
          html.matchAll(/<input[^>]*type=["']hidden["'][^>]*name=["']([^"']+)["'][^>]*value=["']([^"']*)["'][^>]*>/gi),
        );

        let confirmUrl = '';
        if (actionMatch?.[1] && hiddenInputs.length > 0) {
          const params = new URLSearchParams();
          for (const [, name, val] of hiddenInputs) {
            params.set(name, val);
          }
          confirmUrl = `${actionMatch[1]}?${params.toString()}`;
        } else {
          const confirmMatch = html.match(/confirm=([0-9A-Za-z_-]+)/);
          const uuidMatch = html.match(/uuid=([0-9A-Za-z_-]+)/);
          if (confirmMatch?.[1]) {
            const params = new URLSearchParams({
              id: driveFileId,
              export: 'download',
              confirm: confirmMatch[1],
            });
            if (uuidMatch?.[1]) params.set('uuid', uuidMatch[1]);
            confirmUrl = `https://drive.usercontent.google.com/download?${params.toString()}`;
          }
        }

        if (!confirmUrl) {
          throw new HttpRequestError(
            403,
            'This Google Drive PDF is private or requires sign-in. Share it as "Anyone with the link" to enable reading inside SAU Tayari.',
          );
        }

        const cookieHeader = driveRes.headers.get('set-cookie');
        const retryHeaders: Record<string, string> = { ...baseHeaders };
        if (cookieHeader) {
          retryHeaders.Cookie = cookieHeader.split(';')[0];
        }

        driveRes = await fetch(confirmUrl, {
          method: 'GET',
          headers: retryHeaders,
          redirect: 'follow',
          signal: controller.signal,
        });
      }

      if (driveRes.status === 404) {
        throw new HttpRequestError(404, 'The linked Google Drive PDF was not found.');
      }
      if (driveRes.status === 401 || driveRes.status === 403) {
        throw new HttpRequestError(
          403,
          'Access to this Google Drive PDF was denied. Ensure the file is shared as "Anyone with the link" or reconnect Google Drive.',
        );
      }
      if (!driveRes.ok && driveRes.status !== 206) {
        throw new HttpRequestError(502, `Unable to load Google Drive PDF (HTTP ${driveRes.status}).`);
      }

      const finalType = (driveRes.headers.get('content-type') || '').toLowerCase();
      if (finalType.includes('text/html') || driveRes.url.includes('accounts.google.com')) {
        throw new HttpRequestError(
          403,
          'This Google Drive link returned an access prompt instead of a PDF. Set sharing to "Anyone with the link".',
        );
      }

      const reader = driveRes.body?.getReader();
      let firstChunk: Uint8Array | null = null;
      if (reader) {
        const first = await reader.read();
        if (!first.done && first.value) {
          firstChunk = first.value;
        }
      } else {
        const arr = new Uint8Array(await driveRes.arrayBuffer());
        firstChunk = arr;
      }

      const isStartChunk = !cleanRange || /^bytes=0-/i.test(cleanRange);
      if (firstChunk && isStartChunk && firstChunk.length >= 5) {
        const looksLikeHtml =
          firstChunk[0] === 0x3c &&
          (String.fromCharCode(...firstChunk.slice(0, 15)).toLowerCase().includes('html') ||
            String.fromCharCode(...firstChunk.slice(0, 15)).toLowerCase().includes('!doctype'));
        if (looksLikeHtml || (!finalType.includes('pdf') && !isValidPdfMagicHeader(firstChunk))) {
          await reader?.cancel().catch(() => undefined);
          throw new HttpRequestError(
            422,
            'The provided Google Drive link does not point to a readable PDF file. Please check that the file is a valid PDF shared publicly or via Drive OAuth.',
          );
        }
      }

      const safeFileName = sanitizeDriveFileName(downloadFileName).replace(/"/g, '');
      res.status(driveRes.status);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${mode === 'download' ? 'attachment' : 'inline'}; filename="${safeFileName}"`,
      );
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');

      const contentLength = driveRes.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      const contentRange = driveRes.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);

      if (firstChunk && firstChunk.length > 0 && !res.writableEnded && !res.destroyed) {
        const ok = res.write(Buffer.from(firstChunk));
        if (!ok) {
          await new Promise<void>((resolve) => res.once('drain', resolve));
        }
      }

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (res.writableEnded || res.destroyed) {
            await reader.cancel().catch(() => undefined);
            break;
          }
          if (value && value.length > 0) {
            const canContinue = res.write(Buffer.from(value));
            if (!canContinue) {
              await new Promise<void>((resolve) => res.once('drain', resolve));
            }
          }
        }
      }

      if (!res.writableEnded) {
        res.end();
      }
    } finally {
      res.off('close', onClose);
    }
  },
};
