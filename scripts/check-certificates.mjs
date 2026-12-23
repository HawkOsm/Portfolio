// Checks that every certificate linked on the site is still there: node scripts/check-certificates.mjs
// Runs every week in .github/workflows/check-certificates.yml. A failed run sends the owner an email.
import { pathToFileURL } from 'node:url';

import { certificates } from '../src/constants/index.js';

const TRIES = 3;
export const NOT_CHECKED = 'could not look: this site does not answer from other countries';
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const look = async ({ verifyUrl, verifyText, checkUrl, closedAbroad }, limit) => {
    const url = checkUrl ?? verifyUrl;
    let response;
    let page;
    try {
        response = await fetch(url, { signal: AbortSignal.timeout(limit) });
        page = await response.text();
    } catch (error) {
        const reason = error.cause?.code ?? error.name;
        // GitHub's computers are abroad. Silence from such a site says nothing about the certificate.
        if (closedAbroad && /timeout/i.test(reason)) return NOT_CHECKED;
        return `${url} could not be reached (${reason})`;
    }
    if (!response.ok) return `${url} answered ${response.status}`;
    // The certificate sites answer 200 for a certificate they no longer have, so the words count too.
    if (verifyText && !page.replaceAll('&#39;', "'").includes(verifyText)) return `${url} no longer shows "${verifyText}"`;
    return null;
};

// What is wrong with the page of a certificate, or null. A site may stumble once, so it gets three tries.
export const problemWith = async (cert, { pause = 5_000, limit = 20_000 } = {}) => {
    let problem;
    for (let tries = 1; tries <= TRIES; tries += 1) {
        problem = await look(cert, limit);
        if (!problem) return null;
        if (tries < TRIES) await wait(pause);
    }
    return problem;
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    const linked = certificates.filter(({ verifyUrl }) => verifyUrl);
    const problems = await Promise.all(linked.map((cert) => problemWith(cert)));

    linked.forEach(({ title }, i) => {
        const word = { [null]: 'ok   ', [NOT_CHECKED]: 'SKIP ' }[problems[i]] ?? 'FAIL ';
        console.log(`${word} ${title}${problems[i] ? `: ${problems[i]}` : ''}`);
    });
    if (problems.some((problem) => problem && problem !== NOT_CHECKED)) process.exitCode = 1;
}
