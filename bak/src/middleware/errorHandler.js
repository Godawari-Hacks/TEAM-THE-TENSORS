import multer from 'multer';

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'Not found' });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: err.message, code: err.code });
  }

  // Handle Prisma unique constraint errors gracefully
  if (err?.code === 'P2002') {
    return res.status(409).json({ error: 'Resource already exists' });
  }

  const status = Number.isInteger(err?.status) ? err.status : 500;
  const message = status >= 500 ? 'Internal server error' : err.message || 'Request failed';
  res.status(status).json({ error: message });
}
