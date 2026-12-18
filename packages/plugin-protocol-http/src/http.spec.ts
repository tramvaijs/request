const fetch = jest.fn();

jest.mock('undici', () => {
  return {
    ...jest.requireActual('undici'),
    fetch: fetch
  };
});

import { Context, Status } from '@tinkoff/request-core';
import http from './http';
import https from 'https';
import { Agent, EnvHttpProxyAgent, Response as UndiciResponse } from 'undici';

const plugin = http();
const next = jest.fn();

const createResponse = (body: Record<string, any>, init: ResponseInit = {}): Promise<Response> => {
    return Promise.resolve(
        new Response(JSON.stringify(body), {
            status: 200,
            ...init,
        })
    );
};

describe('plugins/http', () => {
    beforeEach(() => {
        (fetch as any).mockReset();
        next.mockClear();
    });

    it('request get', async () => {
        const body = { a: 3 };
        const mockResponse = createResponse(body, {
            headers: { 'content-type': 'application/json' },
        });

        (fetch as any).mockReturnValueOnce(mockResponse);

        plugin.init!(new Context({ request: { url: 'test' } }), next, null as any);

        jest.runAllTimers();

        expect(fetch as any).toHaveBeenCalledWith('http://test', {
            method: 'GET',
            credentials: 'same-origin',
            headers: {
                'Content-type': 'application/x-www-form-urlencoded',
            },
            signal: expect.anything(),
        });

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(next).toHaveBeenLastCalledWith({
            response: body,
            status: Status.COMPLETE,
        });
    });

    const forwardedFetchOptions: [string, any][] = [
        ['priority', 'low'],
        ['referrerPolicy', 'no-referrer-when-downgrade'],
        ['referrer', 'http://test/referrer'],
        ['keepalive', true],
        ['integrity', 'sha256-BpfBw7ivV8q2jBiXtDbjG0LH0Gz0Wvg0GmNxUKpzQs'],
        ['mode', 'cors'],
        ['redirect', 'manual'],
        ['duplex', 'half'],
    ];

    it.each(forwardedFetchOptions)('request forwards %s to fetch', async (option, value) => {
        const mockResponse = createResponse(
            { a: 3 },
            { headers: { 'content-type': 'application/json' } }
        );

        (fetch as any).mockReturnValueOnce(mockResponse);

        plugin.init!(
            new Context({ request: { url: 'test', [option]: value } }),
            next,
            null as any
        );

        jest.runAllTimers();

        expect(fetch as any).toHaveBeenCalledWith(
            'http://test',
            expect.objectContaining({ [option]: value })
        );

        await new Promise((res) => {
            next.mockImplementation(res);
        });
    });

    it('request omits forwarded fetch options when not set', async () => {
        const mockResponse = createResponse(
            { a: 3 },
            { headers: { 'content-type': 'application/json' } }
        );

        (fetch as any).mockReturnValueOnce(mockResponse);

        plugin.init!(new Context({ request: { url: 'test' } }), next, null as any);

        jest.runAllTimers();

        const [, options] = (fetch as any).mock.calls[0];
        for (const [option] of forwardedFetchOptions) {
            expect(options[option]).toBeUndefined();
        }

        await new Promise((res) => {
            next.mockImplementation(res);
        });
    });

    const supportedResponseTypes = 'json, text, arrayBuffer, bytes, blob, formData';

    it.each(['', 'ok', 'status', 'headers', 'body', 'toString'])(
        'request with unsupported responseType %s fails before it is sent',
        async (responseType) => {
            const done = new Promise((res) => {
                next.mockImplementation(res);

                plugin.init!(new Context({ request: { url: 'test', responseType } }), next, null as any);
            });

            await done;

            expect(fetch).not.toHaveBeenCalled();
            expect(next).toHaveBeenCalledTimes(1);

            const { status, error } = next.mock.calls[0][0];

            expect(status).toBe(Status.ERROR);
            expect(error).toBeInstanceOf(TypeError);
            expect(error.message).toBe(
                `Unsupported responseType "${responseType}". Expected one of: ${supportedResponseTypes}`
            );
        }
    );

    const responseReaders: [string, (value: any) => void][] = [
        ['json', (value) => expect(value).toEqual({ a: 3 })],
        ['text', (value) => expect(value).toBe(JSON.stringify({ a: 3 }))],
        ['arrayBuffer', (value) => expect(value).toBeInstanceOf(ArrayBuffer)],
        ['blob', (value) => expect(value).toBeInstanceOf(Blob)],
    ];

    it.each(responseReaders)('request with responseType %s reads the body with it', async (responseType, assert) => {
        const mockResponse = await createResponse({ a: 3 });

        (fetch as any).mockReturnValueOnce(Promise.resolve(mockResponse));

        plugin.init!(new Context({ request: { url: 'test', responseType } }), next, null as any);

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        const { response } = next.mock.calls[next.mock.calls.length - 1][0];

        expect(next).toHaveBeenLastCalledWith({ status: Status.COMPLETE, response: expect.anything() });
        expect(mockResponse.bodyUsed).toBe(true);
        assert(response);
    });

    it('reads bytes as a Uint8Array without decoding binary data', async () => {
        const bytes = new Uint8Array([0, 128, 255]);
        const response = new UndiciResponse(bytes);
        fetch.mockResolvedValueOnce(response);

        const result = await new Promise((resolve) => {
            plugin.init!(new Context({ request: { url: 'test', responseType: 'bytes' } }), resolve, null as any);
        });
        expect(result).toEqual({ status: Status.COMPLETE, response: bytes });
        expect(response.bodyUsed).toBe(true);
    });

    it('request with responseType formData reads the body with it', async () => {
        const form = new FormData();
        form.append('a', '3');
        const mockResponse = new Response(form);

        (fetch as any).mockReturnValueOnce(Promise.resolve(mockResponse));

        plugin.init!(new Context({ request: { url: 'test', responseType: 'formData' } }), next, null as any);

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        const { response } = next.mock.calls[next.mock.calls.length - 1][0];

        expect(mockResponse.bodyUsed).toBe(true);
        expect(Array.from(response.entries())).toEqual([['a', '3']]);
    });

    it('request with responseType missing on the response falls back to the default parsing', async () => {
        // as in incomplete fetch polyfills
        const mockResponse = await createResponse({ a: 3 }, { headers: { 'content-type': 'application/json' } });
        Object.defineProperty(mockResponse, 'arrayBuffer', { value: undefined });

        (fetch as any).mockReturnValueOnce(Promise.resolve(mockResponse));

        plugin.init!(new Context({ request: { url: 'test', responseType: 'arrayBuffer' } }), next, null as any);

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(next).toHaveBeenLastCalledWith({ status: Status.COMPLETE, response: { a: 3 } });
        expect(mockResponse.bodyUsed).toBe(true);
    });

    it('cancels the response body when it could not be read', async () => {
        // headers that are not a Headers instance, so parsing fails before the body is read
        const mockResponse = new Response('response body');
        Object.defineProperty(mockResponse, 'headers', { value: {} });

        (fetch as any).mockReturnValueOnce(Promise.resolve(mockResponse));

        plugin.init!(new Context({ request: { url: 'test' } }), next, null as any);

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(next).toHaveBeenLastCalledWith({ status: Status.ERROR, error: expect.any(TypeError) });
        // a body left unread would still return its data here; a cancelled one reads as empty
        await expect(mockResponse.body.getReader().read()).resolves.toEqual({ done: true, value: undefined });
    });

    it('request attaches', async () => {
        const mockResponse = createResponse({ body: '' });
        const payload = {
            key: 'value',
        };
        const attaches = [
            { name: 'file1' },
            { name: 'file2' },
            Object.assign(new Blob(), {
                name: 'file3',
            }),
        ];

        (fetch as any).mockReturnValue(mockResponse);

        plugin.init!(
            new Context({
                request: {
                    payload,
                    attaches,
                    url: 'attaches',
                    httpMethod: 'PUT',
                },
            }),
            next,
            null as any
        );
        plugin.init!(
            new Context({
                request: {
                    payload,
                    attaches,
                    url: 'attaches',
                    httpMethod: 'POST',
                    encodeFileName: true,
                },
            }),
            next,
            null as any
        );

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(fetch).toHaveBeenCalledTimes(2);
        for (const [, options] of fetch.mock.calls) {
            expect(options.body.get('key')).toBe('value');
            expect(options.body.get('file').name).toBe('file3');
            expect(options.headers).toEqual({});
        }
    });

    it.each(['Content-Type', 'content-type'])(
        'request with %s header does not also send Content-Type of the request type',
        async (headerName) => {
            (fetch as any).mockReturnValueOnce(createResponse({ a: 3 }));

            plugin.init!(
                new Context({
                    request: {
                        url: 'test',
                        httpMethod: 'post',
                        payload: { a: 1 },
                        headers: { [headerName]: 'application/json' },
                    },
                }),
                next,
                null as any
            );

            expect(fetch).toHaveBeenLastCalledWith(
                'http://test',
                expect.objectContaining({
                    headers: { [headerName]: 'application/json' },
                })
            );

            await new Promise((res) => {
                next.mockImplementation(res);
            });
        }
    );

    it('error request', async () => {
        const body = { a: '1', b: 2 };
        const mockResponse = createResponse(body, {
            status: 503,
            headers: {
                'Content-type': 'application/json;',
            },
        });
        (fetch as any).mockReturnValueOnce(mockResponse);

        plugin.init!(new Context({ request: { url: 'test' } }), next, null as any);

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(next).toHaveBeenCalledWith({
            status: Status.ERROR,
            error: expect.objectContaining({
                code: 'ERR_HTTP_ERROR',
                message: 'Unsuccessful HTTP response',
                status: 503,
                body,
            }),
            response: body,
        });
    });

    it('request unknown error', async () => {
        const mockResponse = Promise.reject(new TypeError('Failed to (fetch as any)'));

        (fetch as any).mockReturnValueOnce(mockResponse);

        plugin.init!(new Context({ request: { url: 'test' } }), next, null as any);

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(next).toHaveBeenLastCalledWith({
            status: Status.ERROR,
            error: new TypeError('Failed to (fetch as any)'),
        });
    });

    it('request with custom http agent', async () => {
        const body = { a: 3 };
        const mockResponse = createResponse(body, {
            headers: {
                'Content-type': 'application/json;',
            },
        });
        (fetch as any).mockReturnValueOnce(mockResponse);

        const mockedAgent = new Agent();

        http({ agent: { http: mockedAgent, https: undefined as any } }).init?.(
            new Context({
                request: {
                    url: 'http://test.com/api',
                    headers: {
                        'Content-type': 'application/json',
                    },
                },
            }),
            next,
            null as any
        );

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(fetch as any).toHaveBeenCalledWith('http://test.com/api', {
            dispatcher: mockedAgent,
            method: 'GET',
            credentials: 'same-origin',
            body: undefined,
            headers: {
                'Content-type': 'application/json',
            },
            signal: expect.anything(),
        });

        expect(next).toHaveBeenLastCalledWith({
            response: body,
            status: Status.COMPLETE,
        });
    });

    it('request with wrong https agent', async () => {
        const body = { a: 3 };
        const mockResponse = createResponse(body, {
            headers: {
                'Content-type': 'application/json;',
            },
        });
        (fetch as any).mockReturnValueOnce(mockResponse);

        const mockedAgent = new https.Agent();

        http({ agent: { http: undefined as any, https: mockedAgent as any } }).init?.(
            new Context({
                request: {
                    url: 'https://test.com/api',
                    headers: {
                        'Content-type': 'application/json',
                    },
                },
            }),
            next,
            null as any
        );

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(fetch as any).toHaveBeenCalledWith('https://test.com/api', {
            method: 'GET',
            credentials: 'same-origin',
            body: undefined,
            headers: {
                'Content-type': 'application/json',
            },
            signal: expect.anything(),
        });

        expect(next).toHaveBeenLastCalledWith({
            response: body,
            status: Status.COMPLETE,
        });
    });

    it('request with custom https agent', async () => {
        const body = { a: 3 };
        const mockResponse = createResponse(body, {
            headers: {
                'Content-type': 'application/json',
            },
        });
        (fetch as any).mockReturnValueOnce(mockResponse);

        const mockedAgent = new Agent();

        http({ agent: { http: undefined as any, https: mockedAgent } }).init?.(
            new Context({
                request: {
                    url: 'https://test.com/api',
                    headers: {
                        'Content-type': 'application/json',
                    },
                },
            }),
            next,
            null as any
        );

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(fetch as any).toHaveBeenCalledWith('https://test.com/api', {
            dispatcher: mockedAgent,
            method: 'GET',
            credentials: 'same-origin',
            body: undefined,
            headers: {
                'Content-type': 'application/json',
            },
            signal: expect.anything(),
        });

        expect(next).toHaveBeenLastCalledWith({
            response: body,
            status: Status.COMPLETE,
        });
    });

    it('request with custom EnvHttpProxyAgent agent', async () => {
        const body = { a: 3 };
        const mockResponse = createResponse(body, {
            headers: {
                'Content-type': 'application/json',
            },
        });
        (fetch as any).mockReturnValueOnce(mockResponse);

        const mockedAgent = new EnvHttpProxyAgent();

        http({ agent: { http: mockedAgent, https: undefined as any } }).init?.(
            new Context({
                request: {
                    url: 'http://test.com/api',
                    headers: {
                        'Content-type': 'application/json',
                    },
                },
            }),
            next,
            null as any
        );

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(fetch as any).toHaveBeenCalledWith('http://test.com/api', {
            dispatcher: mockedAgent,
            method: 'GET',
            credentials: 'same-origin',
            body: undefined,
            headers: {
                'Content-type': 'application/json',
            },
            signal: expect.anything(),
        });

        expect(next).toHaveBeenLastCalledWith({
            response: body,
            status: Status.COMPLETE,
        });
    });

    it('request with custom querySerializer', async () => {
        const body = { a: 3 };
        const mockResponse = createResponse(body, {
            headers: {
                'Content-type': 'application/json;',
            },
        });
        (fetch as any).mockReturnValueOnce(mockResponse);

        const mockQuerySerializer = jest.fn(() => 'query-string');

        http({ querySerializer: mockQuerySerializer }).init?.(
            new Context({ request: { url: 'http://test.com/api?test=123', query: { a: '1' } } }),
            next,
            null as any
        );

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(mockQuerySerializer).toHaveBeenCalledWith({ a: '1' }, 'test=123');
    });

    it('plugin should call next function once after aborting', async () => {
        const body = { a: 3 };
        const mockResponse = createResponse(body);
        let abort;

        (fetch as any).mockReturnValueOnce(mockResponse);

        plugin.init!(
            new Context({
                request: {
                    url: 'http://test.com/api',
                    abortPromise: new Promise((res) => {
                        abort = res;
                    }),
                },
            }),
            next,
            null as any
        );

        abort('abort test');

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenLastCalledWith({
            error: expect.objectContaining({
                code: 'ABORT_ERR',
                abortOptions: 'abort test',
            }),
            status: Status.ERROR,
        });
    });

    it('plugin should accept signal that can abort request', async () => {
        const body = { a: 3 };
        const mockResponse = createResponse(body);

        (fetch as any).mockReturnValueOnce(mockResponse);

        const abortController = new AbortController();

        plugin.init!(
            new Context({
                request: {
                    url: 'http://test.com/api',
                    signal: abortController.signal,
                },
            }),
            next,
            null as any
        );
        const promise = new Promise((res) => {
            next.mockImplementation(res);
        });

        abortController.abort();

        await promise;

        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenLastCalledWith({
            error: expect.objectContaining({
                code: 'ABORT_ERR',
            }),
            status: Status.ERROR,
        });
    });

    it('abort should do nothing after request ended', async () => {
        const body = { a: 3 };
        const mockResponse = createResponse(body, {
            headers: {
                'Content-type': 'application/json;',
            },
        });
        let abort;

        (fetch as any).mockReturnValueOnce(mockResponse);

        plugin.init!(
            new Context({
                request: {
                    url: 'http://test.com/api',
                    abortPromise: new Promise((res) => {
                        abort = res;
                    }),
                },
            }),
            next,
            null as any
        );

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        abort('abort after');

        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenLastCalledWith({
            response: body,
            status: Status.COMPLETE,
        });
    });

    it('should convert httpMethod to uppercase', async () => {
        const body = { a: 3 };
        const mockResponse = createResponse(body, {
            headers: {
                'Content-type': 'application/json;',
            },
        });

        (fetch as any).mockReturnValueOnce(mockResponse);

        plugin.init!(new Context({ request: { url: 'method-patch', httpMethod: 'patch' } }), next, null as any);

        jest.runAllTimers();

        expect(fetch as any).toHaveBeenCalledWith('http://method-patch', {
            method: 'PATCH',
            credentials: 'same-origin',
            body: '',
            headers: {
                'Content-type': 'application/x-www-form-urlencoded',
            },
            signal: expect.anything(),
        });

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(next).toHaveBeenLastCalledWith({
            response: body,
            status: Status.COMPLETE,
        });
    });

    it('timeout', async () => {
        const body = { a: 1 };
        const mockResponse = new Promise((resolve) => {
            setTimeout(() => {
                resolve(
                    new Response(JSON.stringify(body), {
                        status: 200,
                    })
                );
            }, 2000);
        });

        (fetch as any).mockReturnValueOnce(mockResponse as any);

        plugin.init!(new Context({ request: { url: 'timeout', timeout: 500 } }), next, null as any);

        jest.runAllTimers();

        expect(next).toHaveBeenLastCalledWith({
            error: expect.objectContaining({
                code: 'ERR_HTTP_REQUEST_TIMEOUT',
                message: 'Request timed out',
            }),
            status: Status.ERROR,
        });
    });

    it('internal timeout', async () => {
        const mockResponse = Promise.reject(
            Object.assign(new Error('network timeout at: timeout'), {
                type: 'request-timeout',
            })
        );

        (fetch as any).mockReturnValueOnce(mockResponse);

        plugin.init!(new Context({ request: { url: 'timeout' } }), next, null as any);

        jest.runAllTimers();

        await new Promise((res) => {
            next.mockImplementation(res);
        });

        expect(next).toHaveBeenLastCalledWith({
            error: expect.objectContaining({
                code: 'ERR_HTTP_REQUEST_TIMEOUT',
                message: 'Request timed out',
            }),
            status: Status.ERROR,
        });
    });
});
