/**
 * Type-level tests for the public API of `@tinkoff/request-core`.
 *
 * This file is intentionally NOT imported from anywhere: it must not be bundled
 * into the published package. However it is included by `tsconfig.json` and
 * checked by `yarn typecheck`, so it asserts the shape of the public types.
 */
import { expectTypeOf } from 'expect-type';

import request from './request/request';
import type { MakeRequestResult, Request, Response } from './types.h';

// Without an explicit generic, calling `makeRequest` returns a
// `MakeRequestResult` resolved with `Response` (previously `any`).
const makeRequest = request([]);
const res = makeRequest({ url: '/api' });
expectTypeOf(res).toEqualTypeOf<MakeRequestResult<Response>>();

// The caller may pass an explicit generic to type the resolved value.
const typed = makeRequest<Request>({ url: '/api' });
expectTypeOf(typed).toEqualTypeOf<MakeRequestResult<Request>>();
// `MakeRequestResult` is a `Promise` with extra meta accessors, so it must be
// compatible with `Promise` but not equal to it.
expectTypeOf(typed).toMatchTypeOf<Promise<Request>>();