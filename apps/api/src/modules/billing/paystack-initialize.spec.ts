import { afterEach, describe, expect, it, vi } from 'vitest';
import { PaystackService } from './paystack.service';

/**
 * When Paystack refuses an initialize call, the reason is what the practice
 * is shown and what the server log keeps. These pin the shape of the error
 * PaystackService raises: Paystack's own message and the HTTP status, never
 * lost the way a bare "Paystack request failed" loses them.
 */
describe('PaystackService.initializeTransaction failures', () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubResponse(status: number, body: unknown) {
    const fetchMock = vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  const initialize = () =>
    new PaystackService().initializeTransaction({
      amount: 1_500_000,
      email: 'name+tag@gmail.com',
      reference: 'subscription-7-1',
      plan: 'PLN_pro',
    });

  it('raises Paystack’s message and the HTTP status', async () => {
    stubResponse(400, { status: false, message: 'Invalid email address passed' });
    const error = await initialize().catch((e) => e);
    expect(error.paystackMessage).toBe('Invalid email address passed');
    expect(error.paystackStatus).toBe(400);
    expect(error.message).toBe('Invalid email address passed');
  });

  it('summarises endpoint and status in the detail it logs', async () => {
    stubResponse(404, { status: false, message: 'Plan not found' });
    const error = await initialize().catch((e) => e);
    expect(error.detail).toBe('Paystack POST /transaction/initialize failed (HTTP 404): Plan not found');
  });

  // A 5xx answered with an HTML page (a proxy, or Paystack being down) used to
  // surface as "Unexpected token '<'..." — the status said why and was dropped.
  it('keeps the status when the error body is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 502, json: async () => { throw new SyntaxError('Unexpected token'); } }),
    );
    const error = await initialize().catch((e) => e);
    expect(error.paystackStatus).toBe(502);
    expect(error.paystackMessage).toBe('');
    expect(error.detail).toBe('Paystack POST /transaction/initialize failed (HTTP 502)');
  });
});
