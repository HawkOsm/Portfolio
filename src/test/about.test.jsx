import { existsSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import App from '../App.jsx';
import { certificates, education, experience, instruments } from '../constants/index.js';

beforeEach(() => {
    window.scrollTo = () => {};
    window.history.replaceState({}, '', '/about');
    render(<App />);
});

// A row is a name and the words beside it.
const rowNamed = (name) => screen.getByRole('heading', { level: 3, name }).parentElement;

describe('About page', () => {
    it('opens with the degree, the GPA and the graduation date', () => {
        const row = rowNamed(education.org);

        expect(row).toHaveTextContent(education.role);
        expect(row).toHaveTextContent(/GPA \d\.\d+ \/ 4\.00/);
        expect(row).toHaveTextContent(/graduate in \w+ 20\d\d/);
    });

    it.each(experience)('shows $org with the role, the dates and the notes', (job) => {
        const row = rowNamed(job.org);

        expect(row).toHaveTextContent(job.role);
        expect(row).toHaveTextContent(job.period);
        for (const note of job.notes) expect(screen.getByText(note)).toBeInTheDocument();
    });

    it.each(instruments)('names the $group he works with in one line', ({ group, items }) => {
        expect(rowNamed(group)).toHaveTextContent(items.join(', '));
    });
});

describe('Certificates', () => {
    const opensPage = ({ verifyUrl, closedAbroad }) => Boolean(verifyUrl && !closedAbroad);
    const verifiable = certificates.filter(opensPage);
    const plain = certificates.filter((cert) => !opensPage(cert));
    const closedAbroad = plain.filter(({ verifyUrl }) => verifyUrl);

    const rowOf = (cert) => rowNamedAs(cert, opensPage(cert));
    const rowNamedAs = ({ title, org, date }, isLink) =>
        isLink
            ? screen.getByRole('link', { name: `${title} ${org}, ${date} Opens the certificate in a new tab` })
            : screen.getByRole('button', { name: `${title} ${org}, ${date}` });
    const viewer = () => screen.queryByRole('dialog');

    it('shows a small picture of every certificate, loaded only when it is near', () => {
        const pictures = [...document.images];

        expect(pictures.map((img) => img.getAttribute('src'))).toEqual(certificates.map(({ thumb }) => thumb));
        for (const img of pictures) {
            expect(img).toHaveAttribute('loading', 'lazy');
            expect(existsSync(`public${img.getAttribute('src')}`)).toBe(true);
        }
    });

    it.each(plain)('opens "$title" with its picture and its details', async (cert) => {
        await userEvent.click(rowOf(cert));
        const opened = screen.getByRole('dialog', { name: cert.title });

        expect(within(opened).getByRole('heading', { name: cert.title })).toBeInTheDocument();
        expect(within(opened).getByRole('img', { name: cert.title })).toHaveAttribute('src', cert.image);
        expect(opened).toHaveTextContent(cert.org);
        expect(opened).toHaveTextContent(cert.date);
    });

    it.each(verifiable)('sends "$title" to its official page in a new tab', async (cert) => {
        const link = rowOf(cert);
        await userEvent.click(link);

        expect(link).toHaveAttribute('href', cert.verifyUrl);
        expect(link).toHaveAttribute('target', '_blank');
        expect(link.getAttribute('rel')).toContain('noopener');
        expect(viewer()).not.toBeInTheDocument();
    });

    it.each(closedAbroad)('shows "$title" first, with a link to its page, which visitors abroad may not reach', async (cert) => {
        await userEvent.click(rowOf(cert));
        const link = within(viewer()).getByRole('link', { name: /official page/i });

        expect(link).toHaveAttribute('href', cert.verifyUrl);
        expect(link).toHaveAttribute('target', '_blank');
        expect(link.getAttribute('rel')).toContain('noopener');
    });

    it('has no link in the viewer when there is no official page', async () => {
        await userEvent.click(rowOf(plain.find(({ verifyUrl }) => !verifyUrl)));

        expect(within(viewer()).queryByRole('link')).not.toBeInTheDocument();
    });

    it('moves the keyboard between Close and the link, and never out of the viewer', async () => {
        await userEvent.click(rowOf(closedAbroad[0]));
        const close = within(viewer()).getByRole('button', { name: 'Close' });
        const link = within(viewer()).getByRole('link');
        close.focus();

        await userEvent.tab();
        expect(link).toHaveFocus();
        await userEvent.tab();
        expect(close).toHaveFocus();
        await userEvent.tab({ shift: true });
        expect(link).toHaveFocus();
    });

    it('goes away with its picture when it is closed', async () => {
        await userEvent.click(rowOf(plain[0]));
        await userEvent.click(within(viewer()).getByRole('button', { name: 'Close' }));

        expect(viewer()).not.toBeInTheDocument();
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('closes on a click beside the picture, not on the picture or the words', async () => {
        await userEvent.click(rowOf(plain[0]));
        await userEvent.click(within(viewer()).getByRole('img'));
        await userEvent.click(within(viewer()).getByRole('heading'));
        expect(viewer()).toBeInTheDocument();

        await userEvent.click(viewer());
        expect(viewer()).not.toBeInTheDocument();
    });

    it('keeps the keyboard inside while it is open', async () => {
        await userEvent.click(rowOf(plain[0]));
        const close = within(viewer()).getByRole('button', { name: 'Close' });
        close.focus();

        await userEvent.tab();
        expect(close).toHaveFocus();
        await userEvent.tab();
        expect(close).toHaveFocus();
        await userEvent.tab({ shift: true });
        expect(close).toHaveFocus();
    });

    it('counts certificate clicks under the same name as before', () => {
        expect(certificates.map((cert) => rowOf(cert).dataset.track)).toEqual(
            certificates.map(({ title }) => `cert:${title}`)
        );
    });
});
