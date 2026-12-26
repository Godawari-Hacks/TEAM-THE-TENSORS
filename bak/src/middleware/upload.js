import multer from 'multer';
import { env } from '../config/env.js';

const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

export const uploadScreenshot = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      const err = new Error('Unsupported screenshot format. Allowed: PNG, JPEG, WEBP, GIF.');
      err.status = 400;
      cb(err);
    }
  },
});
