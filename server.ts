import Busboy from 'busboy';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createServer as createViteServer, type ViteDevServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { MAX_NOTE_PDF_BYTES } from './src/shared/notesTypes';
import {
  HttpAuthError,
  verifyAdminRequest,
  verifyStudentRequest,
} from './server/authMiddleware';
import {
  handleAiMcqGenerate,
  handleServerMcqUpload,
  HttpRequestError,
} from './server/mcqUploadService';
import { fetchPublicSiteBootstrapViaRest } from './server/firestoreRestClient';
import {
  connectGoogleDriveAccount,
  disconnectGoogleDriveAccount,
  getDriveIntegrationStatus,
  getVerifiedPublishedNoteForStudent,
  listStudentPublishedNotes,
  seedTaxonomyWithoutDrive,
  setupDriveFolderHierarchy,
  streamAdminNotePdfPreview,
  streamStudentNotePdf,
  syncAdminNoteDriveMetadata,
  uploadNoteWithDrive,
} from './server/notesService';

function sendApiError(res: Response, err: unknown): void {
  if (res.headersSent) {
    res.end();
    return;
  }
  if (err instanceof HttpAuthError || err instanceof HttpRequestError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected server error.';
  res.status(500).json({ error: message });
}

function getDriveHeaderToken(req: Request): string | undefined {
  const headerVal = req.headers['x-google-drive-token'];
  if (typeof headerVal === 'string' && headerVal.trim()) {
    return headerVal.trim();
  }
  return undefined;
}

function parseMultipartPdfUpload(req: Request): Promise<{
  fields: Record<string, string>;
  fileBuffer: Buffer;
  originalFileName: string;
  mimeType: string;
}> {
  return new Promise((resolve, reject) => {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.toLowerCase().includes('multipart/form-data')) {
      reject(new HttpRequestError(400, 'Expected multipart/form-data request for PDF upload.'));
      return;
    }

    const busboy = Busboy({
      headers: req.headers,
      limits: {
        files: 1,
        fileSize: MAX_NOTE_PDF_BYTES,
        fields: 30,
        fieldSize: 32 * 1024,
      },
    });

    const fields: Record<string, string> = {};
    const chunks: Buffer[] = [];
    let originalFileName = '';
    let mimeType = '';
    let fileFound = false;
    let fileTruncated = false;

    busboy.on('field', (name, val) => {
      fields[name] = val;
    });

    busboy.on('file', (fieldName, fileStream, info) => {
      if (fieldName !== 'file' && fieldName !== 'pdf') {
        fileStream.resume();
        return;
      }
      fileFound = true;
      originalFileName = info.filename || 'study-note.pdf';
      mimeType = info.mimeType || 'application/pdf';

      fileStream.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });

      fileStream.on('limit', () => {
        fileTruncated = true;
      });
    });

    busboy.on('error', (err) => {
      reject(
        new HttpRequestError(
          400,
          err instanceof Error ? err.message : 'Failed to parse multipart upload.',
        ),
      );
    });

    req.on('aborted', () => {
      reject(new HttpRequestError(499, 'Upload was cancelled before completion.'));
    });

    busboy.on('finish', () => {
      if (fileTruncated) {
        reject(
          new HttpRequestError(
            413,
            `PDF exceeds the ${Math.round(MAX_NOTE_PDF_BYTES / (1024 * 1024))} MB upload limit.`,
          ),
        );
        return;
      }
      if (!fileFound || chunks.length === 0) {
        reject(new HttpRequestError(400, 'Please attach a PDF file to upload.'));
        return;
      }
      resolve({
        fields,
        fileBuffer: Buffer.concat(chunks),
        originalFileName,
        mimeType,
      });
    });

    req.pipe(busboy);
  });
}

function parseJsonArrayField<T>(raw: string | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function resolveListenArgs(): { port: number; host: string } {
  const args = process.argv.slice(2);
  let cliPort: number | undefined;
  let cliHost: string | undefined;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--port' && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
        cliPort = parsed;
      }
      i += 1;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
        cliPort = parsed;
      }
    } else if (arg === '--host' && args[i + 1]) {
      cliHost = args[i + 1].trim() || undefined;
      i += 1;
    } else if (arg.startsWith('--host=')) {
      cliHost = arg.slice('--host='.length).trim() || undefined;
    }
  }

  const envPort = Number(process.env.PORT);
  const port =
    cliPort ?? (Number.isInteger(envPort) && envPort > 0 && envPort <= 65535 ? envPort : 3000);
  const host = cliHost || '0.0.0.0';
  return { port, host };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const { port: PORT, host: HOST } = resolveListenArgs();
  const isProd = process.env.NODE_ENV === 'production';

  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, private');
    next();
  });
  app.use('/api', express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      projectId: firebaseConfig.projectId,
      databaseId: firebaseConfig.firestoreDatabaseId || '(default)',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.get('/api/public/site-data', async (req: Request, res: Response) => {
    try {
      const forceRefresh = req.query.fresh === '1';
      const data = await fetchPublicSiteBootstrapViaRest({ forceRefresh });
      res.json(data);
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Unable to reach Firestore public bootstrap.',
      });
    }
  });

  app.post('/api/admin/mcqs/upload', async (req: Request, res: Response) => {
    try {
      const admin = await verifyAdminRequest(req.headers.authorization);
      const report = await handleServerMcqUpload({
        admin,
        body: req.body,
      });
      res.json(report);
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/admin/mcqs/ai-generate', async (req: Request, res: Response) => {
    try {
      const admin = await verifyAdminRequest(req.headers.authorization);
      const result = await handleAiMcqGenerate({
        admin,
        body: req.body,
      });
      res.json(result);
    } catch (err) {
      sendApiError(res, err);
    }
  });

  // ---- Google Drive & Notes Management (Admin) ----
  app.get('/api/admin/drive/status', async (req: Request, res: Response) => {
    try {
      const admin = await verifyAdminRequest(req.headers.authorization);
      const status = await getDriveIntegrationStatus(admin);
      res.json(status);
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/admin/drive/connect', async (req: Request, res: Response) => {
    try {
      const admin = await verifyAdminRequest(req.headers.authorization);
      const driveAccessToken =
        getDriveHeaderToken(req) ||
        (typeof req.body?.driveAccessToken === 'string' ? req.body.driveAccessToken : undefined);
      const status = await connectGoogleDriveAccount({
        admin,
        driveAccessToken,
      });
      res.json(status);
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/admin/drive/disconnect', async (req: Request, res: Response) => {
    try {
      const admin = await verifyAdminRequest(req.headers.authorization);
      const status = await disconnectGoogleDriveAccount({
        admin,
        driveAccessToken: getDriveHeaderToken(req),
      });
      res.json(status);
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/admin/drive/setup-folders', async (req: Request, res: Response) => {
    try {
      const admin = await verifyAdminRequest(req.headers.authorization);
      const result = await setupDriveFolderHierarchy({
        admin,
        driveAccessToken: getDriveHeaderToken(req),
      });
      res.json(result);
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/admin/notes/seed-taxonomy', async (req: Request, res: Response) => {
    try {
      const admin = await verifyAdminRequest(req.headers.authorization);
      const result = await seedTaxonomyWithoutDrive(admin);
      res.json(result);
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/admin/notes/upload', async (req: Request, res: Response) => {
    try {
      const admin = await verifyAdminRequest(req.headers.authorization);
      const { fields, fileBuffer, originalFileName, mimeType } = await parseMultipartPdfUpload(req);
      const result = await uploadNoteWithDrive({
        admin,
        driveAccessToken: getDriveHeaderToken(req),
        fileBuffer,
        originalFileName,
        mimeType,
        input: {
          title: fields.title || '',
          description: fields.description || '',
          subjectId: fields.subjectId || '',
          topicId: fields.topicId || '',
          priority: fields.priority || '',
          tags: parseJsonArrayField<string>(fields.tags),
          evidenceNotes: fields.evidenceNotes || '',
          historicalPaperYears: parseJsonArrayField<number>(fields.historicalPaperYears),
          repetitionCount: fields.repetitionCount,
          confidenceLevel: fields.confidenceLevel || '',
          lastReviewedDate: fields.lastReviewedDate || '',
          publishNow: fields.publishNow === 'true',
          allowDuplicate: fields.allowDuplicate === 'true',
        },
      });
      res.json(result);
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/admin/notes/:noteId/sync-drive', async (req: Request, res: Response) => {
    try {
      const admin = await verifyAdminRequest(req.headers.authorization);
      const result = await syncAdminNoteDriveMetadata({
        admin,
        noteId: req.params.noteId,
        driveAccessToken: getDriveHeaderToken(req),
      });
      res.json(result);
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.get('/api/admin/notes/:noteId/preview', async (req: Request, res: Response) => {
    try {
      const admin = await verifyAdminRequest(req.headers.authorization);
      await streamAdminNotePdfPreview({
        admin,
        noteId: req.params.noteId,
        driveAccessToken: getDriveHeaderToken(req),
        rangeHeader: typeof req.headers.range === 'string' ? req.headers.range : undefined,
        res,
      });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  // ---- Study Materials / Notes (Authenticated Active Students) ----
  app.get('/api/notes', async (req: Request, res: Response) => {
    try {
      const student = await verifyStudentRequest(req.headers.authorization);
      const result = await listStudentPublishedNotes({
        student,
        subjectId: typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined,
        topicId: typeof req.query.topicId === 'string' ? req.query.topicId : undefined,
        priority: typeof req.query.priority === 'string' ? req.query.priority : undefined,
        search: typeof req.query.q === 'string' ? req.query.q : undefined,
        limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
        offset: typeof req.query.offset === 'string' ? Number(req.query.offset) : undefined,
      });
      res.json(result);
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.get('/api/notes/:noteId', async (req: Request, res: Response) => {
    try {
      const student = await verifyStudentRequest(req.headers.authorization);
      const { publicNote } = await getVerifiedPublishedNoteForStudent({
        student,
        noteId: req.params.noteId,
      });
      res.json({ note: publicNote });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.get('/api/notes/:noteId/preview', async (req: Request, res: Response) => {
    try {
      const student = await verifyStudentRequest(req.headers.authorization);
      await streamStudentNotePdf({
        student,
        noteId: req.params.noteId,
        mode: 'preview',
        rangeHeader: typeof req.headers.range === 'string' ? req.headers.range : undefined,
        res,
      });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.get('/api/notes/:noteId/download', async (req: Request, res: Response) => {
    try {
      const student = await verifyStudentRequest(req.headers.authorization);
      await streamStudentNotePdf({
        student,
        noteId: req.params.noteId,
        mode: 'download',
        rangeHeader: typeof req.headers.range === 'string' ? req.headers.range : undefined,
        res,
      });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    next(err);
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
  if (fs.existsSync(uploadsDir)) {
    app.use('/uploads', express.static(uploadsDir));
  }

  let viteServer: ViteDevServer | null = null;
  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true' || Boolean(process.env.K_SERVICE);
    viteServer = await createViteServer({
      server: {
        middlewareMode: true,
        ...(disableHmr ? { hmr: false, ws: false } : { ws: { server: httpServer } }),
      },
      appType: 'spa',
    });
    app.use(viteServer.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      }),
    );
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    void (async () => {
      try {
        if (viteServer) {
          await viteServer.close();
        }
      } catch {
        // ignore Vite close errors on shutdown
      }
      httpServer.close(() => {
        process.exit(0);
      });
      setTimeout(() => process.exit(0), 2000).unref();
    })();
    if (signal === 'SIGTERM' || signal === 'SIGINT') {
      return;
    }
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));

  httpServer.on('error', (err) => {
    console.error('SAU TAYARI HTTP server error:', err);
    process.exit(1);
  });

  httpServer.listen(PORT, HOST, () => {
    console.log(`SAU TAYARI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SAU TAYARI server:', err);
  process.exit(1);
});
