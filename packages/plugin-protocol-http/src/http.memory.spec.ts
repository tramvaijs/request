import { createServer } from 'node:http';
import { AddressInfo } from 'node:net';
import { Context, Status } from '@tinkoff/request-core';
import { Agent, fetch } from 'undici';
import http from './http';

// Fail before reading. A Jest spy would retain every Response in its call history.
jest.mock('./parse', () => () => {
    throw new Error('Failure before body consumption');
});

const MiB = 1024 ** 2;
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

async function collect() {
    for (let i = 0; i < 3; i++) {
        await tick();
        global.gc!();
    }
    await tick();
    return process.memoryUsage().arrayBuffers;
}

const testWithGC = global.gc ? test : test.skip;

// Run with npm run test:memory. The unread control only reports measurements because
// the timing of Undici's finalizers varies between GC cycles.
testWithGC.each(['unread', 'plugin', 'plugin with saved contexts'])(
    'Undici response buffer retention: %s',
    async (mode) => {
        jest.useRealTimers();
        const payload = Buffer.alloc(MiB, 42);
        const server = createServer((req, res) => res.end(payload));
        await new Promise<void>((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', resolve);
        });
        const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;

        // Context holds Response in internal metadata. Only the last run keeps it reachable,
        // so Undici's FinalizationRegistry cannot hide a missing cancel() during forced GC.
        const saved: Context[] = [];
        const retained: number[] = [];
        const agent = new Agent();
        const plugin = http({ agent: { http: agent, https: agent } });
        const request = async () => {
            if (mode === 'unread') {
                await fetch(url, { dispatcher: agent });
                return;
            }
            const context = new Context({ request: { url } });
            if (mode === 'plugin with saved contexts') {
                saved.push(context);
            }
            await new Promise<void>((resolve, reject) => {
                plugin.init!(
                    context,
                    ({ status, error }) => {
                        if (status === Status.ERROR && error?.message === 'Failure before body consumption') {
                            resolve();
                        } else {
                            reject(error || new Error('Expected parser failure'));
                        }
                    },
                    null as any
                );
            });
        };
        try {
            const baseline = await collect();
            for (let batch = 1; batch <= 4; batch++) {
                await Promise.all(Array.from({ length: 32 }, request));
                await tick();
                const before = process.memoryUsage().arrayBuffers;
                const after = await collect();
                retained.push(after - baseline);
                const format = (bytes: number) => ((bytes - baseline) / MiB).toFixed(2);
                console.log(
                    `${mode}, ${batch * 32} requests: buffer delta before GC ${format(before)} MiB, after GC ${format(
                        after
                    )} MiB`
                );
            }
            if (mode === 'plugin with saved contexts') {
                expect(saved).toHaveLength(128);
            }
            if (mode !== 'unread') {
                // Allow for process-wide buffer noise. One queued 64 KiB chunk per response
                // would already account for 8 MiB after 128 requests.
                expect(Math.max(...retained)).toBeLessThan(2 * MiB);
            }
        } finally {
            await agent.destroy();
            await new Promise<void>((resolve) => server.close(() => resolve()));
        }
    },
    30000
);
