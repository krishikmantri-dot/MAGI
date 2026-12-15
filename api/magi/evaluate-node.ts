import type { ServerResponse } from 'node:http';
import {
  handleEvaluateNode,
  readJsonBody,
  sendJson,
  type ServerlessRequest,
} from '../_lib/magiCore';

export default async function handler(
  req: ServerlessRequest,
  res: ServerResponse
) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await handleEvaluateNode(body);
    sendJson(res, result.status, result.body);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request payload.' });
  }
}
