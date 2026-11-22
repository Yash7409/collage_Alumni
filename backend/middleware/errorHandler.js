const multer = require('multer');

function errorHandler(err, req, res, next) {
  // If response headers already sent, delegate to default express handler
  if (res.headersSent) {
    return next(err);
  }

  // Handle Multer upload errors
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File size too large. Maximum size allowed is 2MB.' });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ error: `Unexpected file field: ${err.field}` });
    }
    return res.status(400).json({ error: `File upload error: ${err.message}` });
  }

  // Handle File filter custom errors (e.g. invalid mime type)
  if (err.message && err.message.includes('Only JPEG, PNG, WebP')) {
    return res.status(400).json({ error: err.message });
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ error: 'Invalid authentication token. Please log in again.' });
  }
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Authentication token expired. Please log in again.' });
  }

  // Handle SQLite constraint violations
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({ error: 'A record with this unique identifier already exists.' });
  }
  if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    return res.status(400).json({ error: 'Foreign key constraint failed. Related record not found.' });
  }

  // Handle custom status errors
  if (err.status || err.statusCode) {
    const status = err.status || err.statusCode;
    return res.status(status).json({ error: err.message || 'Request failed' });
  }

  // Catch-all unhandled internal server error
  console.error('[Unhandled Error]', err);
  const isDev = process.env.NODE_ENV !== 'production';
  res.status(500).json({
    error: isDev ? (err.message || 'Internal server error') : 'Internal server error'
  });
}

module.exports = errorHandler;
