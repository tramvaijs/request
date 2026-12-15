import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import { Context, Status } from '@tinkoff/request-core';
import http from './http';
import { File } from 'buffer';
import { FormData, Response } from 'undici';
import createForm from './form';

describe('plugins/http/form', () => {
    it('should transform payload into a fetch-compatible multipart form', async () => {
        const form = createForm({ a: 1, b: [1, 2, 3], c: 'test', d: null, e: undefined });

        expect(form).toBeInstanceOf(FormData);
        expect(Array.from(form.entries())).toEqual([
            ['a', '1'],
            ['b', '1'],
            ['b', '2'],
            ['b', '3'],
            ['c', 'test'],
        ]);

        const response = new Response(form);
        expect(response.headers.get('content-type')).toMatch(/^multipart\/form-data; boundary=.+/);
        expect(Array.from((await response.formData()).entries())).toEqual(Array.from(form.entries()));
    });

    it('should append files with custom field and upload names', async () => {
        const file = Object.assign(new File(['hello'], 'original.txt', { type: 'text/plain' }), {
            uploadName: 'файл.txt',
            fieldName: 'document',
        });
        const form = createForm({}, [file]);
        const uploaded = form.get('document') as File;

        expect(uploaded.name).toBe(encodeURIComponent('файл.txt'));
        expect(uploaded.type).toBe('text/plain');
        expect(await uploaded.text()).toBe('hello');
    });

    it('should use the file name and default field for attachments', () => {
        const form = createForm(undefined, [new File(['hello'], 'hello.txt')]);

        expect((form.get('file') as File).name).toBe('hello.txt');
    });

    it('should support unnamed blobs and ignore non-blob attachments', async () => {
        const form = createForm({}, [null, { name: 'invalid' }, new Blob(['hello'])]);
        const files = form.getAll('file') as File[];

        expect(files).toHaveLength(1);
        expect(files[0].name).toBe('blob');
        expect(await files[0].text()).toBe('hello');
    });
});

describe('plugins/http/form integration', () => {
    let server: Server;
    let url: string;

    beforeAll(async () => {
        jest.useRealTimers();
        server = createServer(async (req, res) => {
            try {
                const chunks: Buffer[] = [];
                for await (const chunk of req) {
                    chunks.push(chunk);
                }

                const contentType = req.headers['content-type'];
                const body = Buffer.concat(chunks);
                const fields = [];

                if (contentType?.startsWith('multipart/form-data; boundary=')) {
                    const form = await new Response(body, {
                        headers: { 'content-type': contentType },
                    }).formData();

                    for (const [name, value] of form.entries()) {
                        fields.push([
                            name,
                            typeof value === 'string'
                                ? value
                                : {
                                      name: value.name,
                                      type: value.type,
                                      content: Buffer.from(await value.arrayBuffer()).toString('hex'),
                                  },
                        ]);
                    }
                }

                res.setHeader('content-type', 'application/json');
                res.end(JSON.stringify({ contentType, fields, body: body.toString() }));
            } catch (error) {
                res.statusCode = 400;
                res.end(String(error));
            }
        });
        await new Promise<void>((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', resolve);
        });
        url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/upload`;
    });

    afterAll(async () => {
        if (server.listening) {
            await new Promise<void>((resolve, reject) => {
                server.close((error) => (error ? reject(error) : resolve()));
                server.closeAllConnections();
            });
        }
        jest.useFakeTimers({ legacyFakeTimers: true });
    });

    const send = (request) =>
        new Promise<any>((resolve, reject) => {
            http().init!(
                new Context({ request: { url, httpMethod: 'POST', ...request } }),
                (result) => (result.status === Status.ERROR ? reject(result.error) : resolve(result.response)),
                null as any
            );
        });

    it('sends multipart fields and binary attachments through real undici fetch', async () => {
        const content = Buffer.from([0, 1, 128, 255]);
        const file = Object.assign(new File([content], 'файл.bin', { type: 'application/octet-stream' }), {
            fieldName: 'document',
            uploadName: 'загрузка.bin',
        });

        const result = await send({
            payload: { a: 1, b: [1, 2, 3], c: 'test', absent: null, missing: undefined },
            attaches: [file],
            headers: { 'X-Upload': 'test' },
        });

        expect(result.contentType).toMatch(/^multipart\/form-data; boundary=.+/);
        expect(result.fields).toEqual([
            ['a', '1'],
            ['b', '1'],
            ['b', '2'],
            ['b', '3'],
            ['c', 'test'],
            [
                'document',
                {
                    name: encodeURIComponent('загрузка.bin'),
                    type: 'application/octet-stream',
                    content: content.toString('hex'),
                },
            ],
        ]);
        expect(result.body).not.toBe('[object FormData]');
    });

    it('sends a ready-made undici FormData payload', async () => {
        const payload = new FormData();
        payload.append('key', 'value');
        payload.append('file', new File(['hello'], 'hello.txt', { type: 'text/plain' }));

        const result = await send({ type: 'multipart/form-data', payload });

        expect(result.fields).toEqual([
            ['key', 'value'],
            ['file', { name: 'hello.txt', type: 'text/plain', content: Buffer.from('hello').toString('hex') }],
        ]);
    });

    it('keeps form-data as an alias for urlencoded requests', async () => {
        const result = await send({ type: 'form-data', payload: { key: 'a b' } });

        expect(result.contentType).toBe('application/x-www-form-urlencoded');
        expect(result.body).toBe('key=a+b');
    });
});
