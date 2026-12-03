/**
 * Reproduces the exact usage pattern of the tramvai adapter
 * (`@tramvai/tinkoff-request-http-client-adapter`) against the current
 * `@tinkoff/request-core` typings.
 *
 * The adapter stores a `MakeRequest` and calls it with an explicit response
 * generic: `this.makeRequest<T>(adaptedReq)`, then `await`s the result to get
 * a typed `payload`. This test proves the core change (default `Response`
 * instead of `any`) keeps that pattern working and gives a typed result.
 */
import { expectTypeOf } from 'expect-type';

import type { MakeRequest, MakeRequestResult, Request, Response } from '@tinkoff/request-core';

// ---- the exact shape the adapter relies on --------------------------------

class HttpClientAdapterLike<R = any> {
  private makeRequest: MakeRequest;

  constructor({ makeRequest }: { makeRequest: MakeRequest }) {
    this.makeRequest = makeRequest;
  }

  async request<T = any>(req: Request): Promise<{ payload: T; status: number }> {
    // identical to the real adapter call: explicit generic, then await
    const res = this.makeRequest<T>(req);
    // the result is a `MakeRequestResult` (also consumed by `getStatus`/`getHeaders`)
    const typedRes: MakeRequestResult<T> = res;
    const payload = await typedRes;
    const status = 200;

    return { payload, status };
  }
}

declare const makeRequest: MakeRequest;

// ---- 1) the response type is carried through the explicit generic ---------

const defaultAdapter = new HttpClientAdapterLike({ makeRequest });
const defaultRes = defaultAdapter.request<Response>({ url: '/api' });
expectTypeOf(defaultRes).toEqualTypeOf<Promise<{ payload: Response; status: number }>>();

// passing a concrete shape types the payload accordingly
const concrete = defaultAdapter.request<{ id: number }>({ url: '/api' });
expectTypeOf(concrete).toEqualTypeOf<Promise<{ payload: { id: number }; status: number }>>();

// ---- 2) `await`ing the request result yields a typed payload --------------

async function useAdapter(adapter: HttpClientAdapterLike<{ name: string }>) {
  const res = await adapter.request<{ name: string }>({ url: '/api' });
  expectTypeOf(res.payload).toEqualTypeOf<{ name: string }>();
  return res;
}

void useAdapter;