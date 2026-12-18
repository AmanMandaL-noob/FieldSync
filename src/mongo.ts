import { Permanent, type Backend } from './sync';
import type { Visit } from './visits';

const api = 'http://127.0.0.1:4100';
async function request(path: string, body?: object) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(api + path, {
      signal: controller.signal,
      method: body ? 'PUT' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status >= 400 && response.status < 500 && ![408, 429].includes(response.status))
      throw new Permanent('Local API rejected the visit. Check the server and retry manually.');
    if (!response.ok) throw new Error();
    return await response.json();
  } catch (error) {
    if (error instanceof Permanent) throw error;
    throw new Error('Check the MongoDB API and USB connection.');
  } finally {
    clearTimeout(timer);
  }
}
export class MongoBackend implements Backend {
  async ready() {
    const result = await request('/health');
    if (result?.status !== 'ok' || result.backend !== 'mongodb')
      throw new Error('Unexpected local API response.');
  }
  async upload(v: Visit) {
    const result = await request('/visits/' + encodeURIComponent(v.id), {
      shopName: v.shop_name,
      outcome: v.outcome,
      note: v.note,
      createdAt: v.created_at,
    });
    if (result?.acknowledged !== true || result.id !== v.id)
      throw new Error('Visit was not confirmed by MongoDB.');
  }
}
