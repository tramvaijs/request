/**
 * Type-level demonstration of Variant A: "infer types from plugins".
 *
 * A consumer (or a plugin) augments the base `Request`, `Response` and
 * `RequestErrorCode` interfaces via `declare module` — the same mechanism the
 * built-in plugins use. As a result `makeRequest(...)` returns a typed result
 * instead of `any`, and request fields / error codes get typed hints.
 *
 * This file is isolated in its own tsconfig (`type-tests/tsconfig.json`) and is
 * NOT part of the main project typecheck, because `declare module` augmentation
 * is global and would otherwise leak into the whole monorepo.
 */
import { expectTypeOf } from 'expect-type';

import request, {
  MakeRequestResult,
  Request,
  RequestError,
  RequestErrorCode,
  Response,
} from '@tinkoff/request-core';

// A plugin/consumer augments the base interfaces — this is how a plugin
// contributes its request params, response shape and error codes.
declare module '@tinkoff/request-core/lib/types.h' {
  export interface Request {
    page?: number;
    limit?: number;
  }

  export interface Response {
    data: string[];
    total: number;
  }

  export interface RequestErrorCode {
    ERR_RATE_LIMITED: 'ERR_RATE_LIMITED';
  }
}

const makeRequest = request([]);

// Typed request fields: fields contributed by the plugin are present.
expectTypeOf<Request>().toHaveProperty('page');
expectTypeOf<Request>().toHaveProperty('limit');

// The response type is inferred from the augmented `Response` interface.
const good = makeRequest<Response>({ page: 1, limit: 20 });
expectTypeOf(good).toEqualTypeOf<MakeRequestResult<Response>>();
expectTypeOf(good).toMatchTypeOf<Promise<{ data: string[]; total: number }>>();

// Error codes contributed by the plugin are typed on `RequestError.code`.
declare const err: RequestError;
expectTypeOf(err.code).toMatchTypeOf<'ERR_RATE_LIMITED' | undefined>();

void good;
void err;