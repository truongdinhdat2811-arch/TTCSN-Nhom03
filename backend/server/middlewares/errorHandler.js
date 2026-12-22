/**
 * Centralized Error Handling Middleware
 * Prevents stack trace and sensitive internal details leakage in responses
 */

function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500;
  const route = (req.path || '').split('/').slice(0, 3).join('/') || '[unknown route]';
  const code = typeof err.code === 'string' && /^[A-Z0-9_]{1,64}$/.test(err.code) ? err.code : 'UNEXPECTED';
  console.error(`[SERVER ERROR] ${req.method} ${route} status=${status} code=${code}`);

  const message = status < 500
    ? err.message || 'Yêu cầu không hợp lệ.'
    : 'Đã xảy ra lỗi trên hệ thống máy chủ. Vui lòng thử lại sau.';

  res.status(status).json({
    success: false,
    message
  });
}

module.exports = errorHandler;
