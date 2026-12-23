// @vitest-environment node
import { createServer } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { certificates } from '../constants/index.js';
import { NOT_CHECKED, problemWith } from '../../scripts/check-certificates.mjs';

// A small certificate site: it answers 200 even for a certificate it does not know, like the real ones.
const pages = {
    '/known': [200, '<title>AI Talks&#39;26 Katılımcı Sertifikası | GDG</title>'],
    '/unknown': [200, '<title>All your certificates in one place</title>'],
    '/gone': [404, 'AI Talks'],
    '/broken': [500, 'AI Talks'],
    '/file': [200, '%PDF-1.4'],
};
const visits = {};
let server;
let site;

beforeAll(async () => {
    server = createServer((req, res) => {
        visits[req.url] = (visits[req.url] ?? 0) + 1;
        if (req.url === '/silent') return;
        const [status, body] = req.url === '/hiccup' && visits[req.url] > 1 ? pages['/known'] : (pages[req.url] ?? [503, '']);
        res.writeHead(status).end(body);
    });
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    site = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => {
    server.closeAllConnections();
    server.close();
});

const check = (path, rest) => problemWith({ verifyUrl: site + path, verifyText: "AI Talks'26", ...rest }, { pause: 1, limit: 200 });

describe('Certificate link check', () => {
    it('finds nothing wrong with a page that shows the certificate', async () => {
        expect(await check('/known')).toBeNull();
    });

    it.each([
        ['/gone', '404'],
        ['/broken', '500'],
    ])('reports %s with its status', async (path, status) => {
        expect(await check(path)).toContain(status);
    });

    it('reports a page that answers but no longer shows the certificate', async () => {
        expect(await check('/unknown')).toContain("AI Talks'26");
    });

    it('reports a site that cannot be reached', async () => {
        const problem = await problemWith({ verifyUrl: 'http://127.0.0.1:1/', verifyText: 'x' }, { pause: 1 });

        expect(problem).toMatch(/could not be reached/);
    });

    it('reports a site that never answers', async () => {
        expect(await check('/silent')).toMatch(/could not be reached/);
    });

    describe('for a site that is closed to other countries', () => {
        it('says that it could not look, when the site never answers', async () => {
            expect(await check('/silent', { closedAbroad: true })).toBe(NOT_CHECKED);
        });

        it.each(['/gone', '/unknown'])('still reports %s', async (path) => {
            expect(await check(path, { closedAbroad: true })).toContain(site);
        });

        it('still reports an address that refuses or does not exist', async () => {
            const cert = { verifyUrl: 'http://127.0.0.1:1/', closedAbroad: true };

            expect(await problemWith(cert, { pause: 1 })).toMatch(/could not be reached/);
        });
    });

    it('tries again before it reports a problem', async () => {
        expect(await check('/hiccup')).toBeNull();
    });

    it('looks at the check address of a page that turns robots away', async () => {
        expect(await check('/gone', { verifyText: undefined, checkUrl: `${site}/file` })).toBeNull();
    });

    it('knows for every linked certificate how to tell that it is still there', () => {
        const linked = certificates.filter(({ verifyUrl }) => verifyUrl);

        expect(linked.length).toBeGreaterThan(0);
        for (const { verifyText, checkUrl } of linked) expect(verifyText ?? checkUrl).toBeTruthy();
    });
});
