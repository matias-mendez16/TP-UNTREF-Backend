import { env } from '../config/env.js';

export function corsMiddleware(req, res, next) {
  const origen = req.headers.origin;
  const permitidos = env.corsOrigins;

  if (origen && permitidos.includes(origen)) {
    res.setHeader('Access-Control-Allow-Origin', origen);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }

  if (req.method === 'OPTIONS') {
    if (origen && permitidos.includes(origen)) {
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Max-Age', '86400');
      return res.sendStatus(204);
    }
    return res.sendStatus(403);
  }

  next();
}
