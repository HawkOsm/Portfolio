import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import App from '../App.jsx';
import { email, profiles, projects } from '../constants/index.js';

const open = (path) => {
    window.history.replaceState({}, '', path);
    return render(<App />);
};

const repoLinks = () =>
    screen.getAllByRole('link').filter((a) => projects.some((p) => p.link === a.getAttribute('href')));

beforeEach(() => {
    window.scrollTo = () => {};
});

describe('Projects page', () => {
    it('links every project straight to its repository, in a new tab', () => {
        open('/projects');

        expect(repoLinks().map((a) => a.getAttribute('href'))).toEqual(projects.map((p) => p.link));
        for (const link of repoLinks()) {
            expect(link).toHaveAttribute('target', '_blank');
            expect(link.getAttribute('rel')).toContain('noopener');
        }
    });

    it('keeps old /projects#<id> links pointing at the project', () => {
        open('/projects');

        for (const { id, link } of projects) {
            expect(document.getElementById(id).querySelector('a')).toHaveAttribute('href', link);
        }
    });

    it('counts project clicks under the same name as before', () => {
        open('/projects');

        expect(repoLinks().map((a) => a.dataset.track)).toEqual(projects.map((p) => `project:${p.title}`));
    });
});

describe('Home page', () => {
    it('opens with the name as the page heading and the portrait', () => {
        open('/');

        expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('Osman Şahin Güler');
        expect(screen.getByRole('img', { name: /osman şahin güler/i })).toBeInTheDocument();
    });

    it('leads from the introduction to About', async () => {
        open('/');
        await userEvent.click(screen.getByRole('link', { name: 'About me' }));

        expect(screen.getByRole('heading', { level: 1, name: 'About' })).toBeInTheDocument();
    });

    it('sends the selected projects to GitHub and "All projects" to the Projects page', () => {
        open('/');

        expect(repoLinks().map((a) => a.getAttribute('href'))).toEqual(
            ['kamikaze', 'clevo-linux-fixes'].map((id) => projects.find((p) => p.id === id).link)
        );
        expect(screen.getByRole('link', { name: /^all projects/i })).toHaveAttribute('href', '/projects');
    });
});

describe('Every page', () => {
    it.each(['/', '/about', '/projects', '/contact'])('%s has exactly one main heading', (path) => {
        open(path);

        expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    });

    it('ends with lists of links to the pages and to the parts of About', () => {
        open('/');
        const footer = within(screen.getByRole('contentinfo'));
        const target = (name) => footer.getByRole('link', { name }).getAttribute('href');

        expect(['Home', 'About', 'Projects', 'Contact'].map(target)).toEqual(['/', '/about', '/projects', '/contact']);
        expect(['Education', 'Experience', 'Skills', 'Certificates'].map(target)).toEqual([
            '/about#education',
            '/about#experience',
            '/about#skills',
            '/about#certificates',
        ]);
    });

    it('shows logos for email, GitHub and LinkedIn that still say where they lead', () => {
        open('/');

        for (const area of [screen.getByRole('main'), screen.getByRole('contentinfo')]) {
            expect(within(area).getByRole('link', { name: /email|@/i })).toHaveAttribute('href', `mailto:${email}`);
            for (const { name, href } of profiles) {
                const link = within(area).getByRole('link', { name });
                expect(link).toHaveAttribute('href', href);
                expect(link.querySelector('svg')).toBeInTheDocument();
            }
        }
        expect(screen.getByRole('contentinfo')).toHaveTextContent(email);
    });

    it('offers a skip link as the first stop on the keyboard', async () => {
        open('/projects');
        await userEvent.tab();

        expect(document.activeElement).toHaveAttribute('href', '#main');
        expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    });

    it('marks the current page in the navigation', () => {
        open('/projects');
        const nav = within(screen.getByRole('navigation', { name: 'Main' }));

        expect(nav.getByRole('link', { name: 'Projects' })).toHaveAttribute('aria-current', 'page');
        expect(nav.getByRole('link', { name: 'About' })).not.toHaveAttribute('aria-current');
    });

    it('moves focus to the new page after a link inside the old page is followed', async () => {
        open('/');
        await userEvent.click(screen.getByRole('link', { name: /^all projects/i }));

        expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
        expect(screen.getByRole('main')).toHaveFocus();
    });
});
