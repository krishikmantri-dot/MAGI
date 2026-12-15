import type { ServerResponse } from 'node:http';
import {
  getHealthPayload,
  sendJson,
  type ServerlessRequest,
} from './_lib/magiCore';

export default function handler(req: ServerlessRequest, res: ServerResponse) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  const result = getHealthPayload();
  sendJson(res, result.status, result.body);
}
