import propOr from '@tinkoff/utils/object/propOr';
import { Plugin, Status } from '@tinkoff/request-core';
import { Query, QuerySerializer } from '@tinkoff/request-url-utils';
import { addQuery, normalizeUrl } from '@tinkoff/request-url-utils';

import { fetch, HttpAgent, HttpsAgent } from './fetch';
import { serialize } from './serialize';
import { PROTOCOL_HTTP, REQUEST_TYPES, RESPONSE_TYPES, HttpMethods } from './constants';
import parse from './parse';
import createForm from './form';
import { TimeoutError, AbortError, HttpRequestError } from './errors';
import type { Dispatcher, RequestDuplex } from 'undici/types';

declare module '@tinkoff/request-core/lib/types.h' {
    export interface Request {
        httpMethod?:
            | keyof typeof HttpMethods
            | typeof HttpMethods[keyof typeof HttpMethods]
            | 'get'
            | 'post'
            | 'put'
            | 'delete'
            | 'head'
            | 'patch';
        url?: string;
        query?: Query;
        queryNoCache?: Query;
        headers?: object;
        type?: string;
        payload?: any;
        attaches?: any[];
        timeout?: number;
        credentials?: RequestCredentials;
        /**
         * @deprecated use `credentials` instead
         */
        withCredentials?: boolean;
        abortPromise?: Promise<any>;
        signal?: AbortSignal;

        /** Fetch options */
        referrerPolicy?: ReferrerPolicy;
        /** Priority Hints API, forwarded to fetch as-is. Browser-only effect; no-op in Node. */
        priority?: 'auto' | 'high' | 'low';
        referrer?: string;
        keepalive?: boolean;
        integrity?: string;
        mode?: RequestMode;
        redirect?: RequestRedirect;
        duplex?: RequestDuplex;
    }

    export interface RequestErrorCode {
        ERR_HTTP_REQUEST_TIMEOUT: 'ERR_HTTP_REQUEST_TIMEOUT';

        ERR_HTTP_ERROR: 'ERR_HTTP_ERROR';

        ABORT_ERR: 'ABORT_ERR';
    }
}

// `priority` isn't in RequestInit until TS 5.4's lib.dom.d.ts; augment so fetch() below needs no cast.
declare global {
    interface RequestInit {
        priority?: 'auto' | 'high' | 'low';
    }
}

const isBrowser = typeof window !== 'undefined';
const showWarn = (agentType: 'http' | 'https') =>
    console.warn(
        `Starting from 0.15.0 plugin-protocol-http use undici fetch and corresponding Agent\nProvided ${agentType} Agent from node:${agentType} module, so it will be ignored`
    );

function isProvidedAgentBelongsNode(agent: HttpAgent | HttpsAgent | Dispatcher): boolean {
    return agent instanceof HttpAgent || agent instanceof HttpsAgent;
}

/**
 * Makes http/https request.
 *
 * requestParams:
 *      httpMethod {string} [='get']
 *      url {string}
 *      query {object}
 *      queryNoCache {object} - query which wont be used in generating cache key
 *      headers {object}
 *      type {string} [='form']
 *      payload {object}
 *      attaches {array}
 *      timeout {number}
 *      credentials {string}
 *      abortPromise {Promise}
 *      signal {AbortSignal}
 *
 * @param {agent} agent set custom agent for fetch in node js. The browser ignores this parameter.
 * @param {QuerySerializer} querySerializer function that will be used instead of default value to serialize query strings in url
 * @return {{init: init}}
 */
export default ({
    agent,
    querySerializer,
}: {
    agent?: { http: Dispatcher; https: Dispatcher };
    querySerializer?: QuerySerializer;
} = {}): Plugin => {
    let customAgent: (url: string) => undefined | Dispatcher = () => undefined;

    if (!isBrowser && agent) {
        customAgent = (url) => {
            try {
                const parsedUrl = new URL(url);

                if (parsedUrl.protocol === 'http:') {
                    if (isProvidedAgentBelongsNode(agent.http)) {
                        showWarn('http');
                        return undefined;
                    }

                    return agent.http;
                }
            } catch (_err) {}

            if (isProvidedAgentBelongsNode(agent.https)) {
                showWarn('https');
                return undefined;
            }

            return agent.https;
        };
    }

    return {
        init: (context, next) => {
            const {
                httpMethod = HttpMethods.GET,
                url,
                query,
                queryNoCache,
                headers,
                type = 'form',
                payload,
                attaches = [],
                timeout,
                credentials,
                withCredentials,
                abortPromise,
                responseType,
                signal: argSignal,
                priority,
                referrerPolicy,
                referrer,
                keepalive,
                integrity,
                mode,
                redirect,
                duplex,
            } = context.getRequest();

            if (responseType !== undefined && !RESPONSE_TYPES.includes(responseType)) {
                // validated before the request is sent: an unknown value would fail only after the
                // response arrived, leaving its body unread on the connection
                return next({
                    status: Status.ERROR,
                    error: new TypeError(
                        `Unsupported responseType "${responseType}". Expected one of: ${RESPONSE_TYPES.join(', ')}`
                    ),
                });
            }

            let ended = false;
            // should be uppercased by spec
            // https://fetch.spec.whatwg.org/#concept-method-normalize
            const method = httpMethod.toUpperCase();
            const noBody = method === HttpMethods.GET || method === HttpMethods.HEAD;

            let body;
            let formHeaders;

            if (attaches.length) {
                // Content-Type is not set here on purpose: fetch generates the multipart boundary
                // and adds the header itself
                body = createForm(payload, attaches);
            } else {
                const contentType = propOr(type, type, REQUEST_TYPES);
                // header names are case-insensitive, but the object spread below is not: without this
                // check fetch gets both `Content-type` and a user's `Content-Type` and joins their values
                const hasContentType = Object.keys(headers || {}).some((name) => name.toLowerCase() === 'content-type');
                formHeaders = contentType && !hasContentType ? { 'Content-type': contentType } : {};

                if (!noBody) {
                    body = serialize(type, payload, querySerializer);
                }
            }

            let timer;

            const controller = new AbortController();
            const signal = controller.signal;

            const abort = (abortOptions?) => {
                if (ended) {
                    return;
                }

                ended = true;
                controller.abort();

                next({
                    status: Status.ERROR,
                    error:
                        abortOptions instanceof Error
                            ? abortOptions
                            : Object.assign(new AbortError(), {
                                  abortOptions: abortOptions || {},
                              }),
                });
            };

            if (abortPromise) {
                abortPromise.then(abort);
            }

            if (timeout) {
                timer = setTimeout(() => {
                    abort(new TimeoutError());
                }, timeout);
            }

            context.updateInternalMeta(PROTOCOL_HTTP, {
                requestAbort: abort,
            });

            if (argSignal) {
                if (argSignal.aborted) {
                    abort();
                } else {
                    argSignal.addEventListener('abort', () => {
                        abort();
                    });
                }
            }

            let response;
            let responseBody;
            const normalizedUrl = addQuery(
                normalizeUrl(url),
                {
                    ...(noBody ? payload : {}),
                    ...queryNoCache,
                    ...query,
                },
                querySerializer
            );

            fetch(normalizedUrl, {
                signal,
                method,
                headers: { ...formHeaders, ...headers },
                dispatcher: customAgent(normalizedUrl),
                credentials: credentials ?? (withCredentials ? 'include' : 'same-origin'),
                body,
                priority,
                referrerPolicy,
                referrer,
                keepalive,
                integrity,
                mode,
                redirect,
                duplex,
            })
                .then((resp) => {
                    response = resp;

                    context.updateInternalMeta(PROTOCOL_HTTP, {
                        response,
                    });

                    // `responseType` is validated above, so here it is either unset or a body-reading method;
                    // if the response has no such method, the body is parsed by Content-Type as usual
                    if (responseType && response[responseType]) {
                        return response[responseType]();
                    }

                    return parse(response);
                })
                .then((body) => {
                    if (ended) {
                        return;
                    }

                    responseBody = body;

                    if (!response.ok) {
                        throw new Error(response.statusText || 'Unsuccessful HTTP response');
                    }

                    next({
                        status: Status.COMPLETE,
                        response: responseBody,
                    });
                })
                .catch((err) => {
                    // reading has never started, so the body is still holding the connection: release it
                    if (response && response.body && !response.bodyUsed) {
                        try {
                            response.body.cancel().catch(() => {});
                        } catch (_err) {}
                    }

                    if (ended) {
                        return;
                    }

                    if (err && typeof err.type === 'string' && /timeout/.test(err.type)) {
                        return next({
                            status: Status.ERROR,
                            error: new TimeoutError(),
                        });
                    }

                    try {
                        Object.assign(err, {
                            code: 'ERR_HTTP_ERROR',
                            status: response && response.status,
                            body: responseBody,
                        });
                    } catch (e) {
                        Object.assign(err, {
                            __response: {
                                code: 'ERR_HTTP_ERROR',
                                status: response && response.status,
                                body: responseBody,
                            },
                        });
                    }

                    next({
                        status: Status.ERROR,
                        error: err as HttpRequestError,
                        response: responseBody,
                    });
                })
                .then(() => {
                    ended = true;
                    timer && clearTimeout(timer);
                });
        },
    };
};
