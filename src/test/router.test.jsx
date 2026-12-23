import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { Link, RouterProvider } from '../router.jsx';

afterEach(() => {
    window.history.replaceState({}, '', '/');
});

it('starts a new page at the top at once, without a smooth scroll', async () => {
    window.history.replaceState({}, '', '/');
    window.scrollTo = vi.fn();
    render(
        <RouterProvider>
            <Link href="/about">About</Link>
        </RouterProvider>
    );
    window.scrollTo.mockClear();
    await userEvent.click(screen.getByText('About'));

    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
});

it('leaves it to the CSS how to scroll to a linked element, so that reduced motion is respected', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(
        <RouterProvider>
            <Link href="/about#skills">Skills</Link>
            <div id="skills" />
        </RouterProvider>
    );
    await userEvent.click(screen.getByText('Skills'));

    await vi.waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalled());
    const [options] = Element.prototype.scrollIntoView.mock.lastCall;
    expect(options).not.toHaveProperty('behavior');
});

it('leaves Ctrl and Cmd clicks to the browser, which opens a new tab', async () => {
    render(
        <RouterProvider>
            <Link href="/about">About</Link>
        </RouterProvider>
    );
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
    screen.getByText('About').dispatchEvent(click);

    expect(click.defaultPrevented).toBe(false);
    expect(window.location.pathname).toBe('/');
});
