/** @jest-environment node */
import type { AddressInfo } from 'node:net';
import { request, type Server } from 'node:http';
import { MongoBackend } from '../src/mongo';
import type { Visit } from '../src/visits';
const { createApi } = require('../server.cjs');

test('local API validates visits and acknowledges stable MongoDB upserts only after success', async () => {
  const updateOne = jest.fn().mockResolvedValue({ acknowledged: true });
  const db = { command: jest.fn(), collection: () => ({ updateOne }) };
  const server: Server = createApi(db).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', () => resolve(true)));
  const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  // Expo's Jest preset provides a stub fetch. Forward requests to the actual HTTP listener.
  const proxy = jest.spyOn(global, 'fetch').mockImplementation(
    (input, options) =>
      new Promise<Response>((resolve, reject) => {
        const req = request(
          url + new URL(String(input)).pathname,
          { method: options?.method, headers: options?.headers as Record<string, string> },
          (res) => {
            let body = '';
            res.on('data', (chunk) => (body += chunk));
            res.on('end', () =>
              resolve({
                status: res.statusCode,
                ok: res.statusCode === 200,
                json: async () => JSON.parse(body),
              } as Response),
            );
          },
        );
        req.on('error', reject);
        req.end(options?.body);
      }),
  );
  try {
    const backend = new MongoBackend();
    await backend.ready();
    const visit = {
      id: '43d2f737-283d-42e7-a01f-dd8522678195',
      shop_name: 'Example',
      outcome: 'Other',
      note: '',
      created_at: new Date().toISOString(),
    } as Visit;
    await expect(backend.upload({ ...visit, shop_name: ' ' })).rejects.toThrow('rejected');
    expect(updateOne).not.toHaveBeenCalled();
    await backend.upload(visit);
    await backend.upload(visit);
    expect(updateOne.mock.calls[0][0]._id).toBe(visit.id);
    expect(updateOne.mock.calls[1][0]).toEqual(updateOne.mock.calls[0][0]);
    expect(updateOne.mock.calls[0][2].upsert).toBe(true);
    updateOne.mockResolvedValueOnce({ acknowledged: false });
    await expect(backend.upload(visit)).rejects.toThrow('MongoDB');
  } finally {
    proxy.mockRestore();
    server.close();
  }
});
