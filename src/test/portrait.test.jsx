import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import Emblem from '../components/Emblem.jsx';
import Portrait from '../components/Portrait.jsx';
import { takeApart } from '../lib/takeApart.js';

vi.mock('../lib/takeApart.js', () => ({ takeApart: vi.fn() }));

beforeEach(() => {
    HTMLImageElement.prototype.decode = () => Promise.resolve();
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});
const reducedMotion = (matches) => vi.stubGlobal('matchMedia', () => ({ matches }));

it('takes the portrait apart, and stops when the page is left', async () => {
    reducedMotion(false);
    const stop = vi.fn();
    takeApart.mockReturnValue(stop);
    const { unmount } = render(<Portrait />);
    await waitFor(() => expect(takeApart).toHaveBeenCalledOnce());
    unmount();

    expect(stop).toHaveBeenCalledOnce();
});

it('leaves the portrait whole for visitors who asked for less motion', async () => {
    reducedMotion(true);
    render(<Portrait />);
    await Promise.resolve();

    expect(takeApart).not.toHaveBeenCalled();
    expect(screen.getByRole('img', { name: 'Osman Şahin Güler' })).toBeVisible();
});

it('leaves the portrait whole when the browser cannot draw the tiles', async () => {
    const { takeApart: real } = await vi.importActual('../lib/takeApart.js');
    const img = document.createElement('img');

    expect(real({ getContext: () => null }, img)).toBeNull();
    expect(img.style.opacity).toBe('');
});

it('draws every project its own emblem, always the same one', () => {
    const drawn = (id) => render(<Emblem id={id} />).container.innerHTML;

    expect(drawn('one')).toBe(drawn('one'));
    expect(drawn('one')).not.toBe(drawn('two'));
});

// A stand-in for WebGL: every call succeeds and draws nothing.
const fakeGl = () => new Proxy({}, { get: (_, name) => (name === name.toUpperCase() ? 1 : () => 1) });

const drawFrames = async (count, msEach) => {
    const { takeApart: real } = await vi.importActual('../lib/takeApart.js');
    let next;
    vi.stubGlobal('requestAnimationFrame', (draw) => ((next = draw), 1));
    vi.stubGlobal('cancelAnimationFrame', () => (next = null));
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            constructor(seen) {
                this.seen = seen;
            }
            observe() {
                this.seen([{ isIntersecting: true }]);
            }
            disconnect() {}
        }
    );
    const canvas = document.createElement('canvas');
    canvas.getContext = fakeGl;
    const img = document.createElement('img');
    real(canvas, img);
    for (let i = 0; i < count && next; i++) next(1000 + i * msEach);
    return { canvas, img };
};

it('puts the whole photo back on a device too slow to move the tiles', async () => {
    const { canvas, img } = await drawFrames(200, 60);

    expect(canvas.hidden).toBe(true);
    expect(img.style.opacity).toBe('');
});

it('keeps the tiles on a device that moves them well', async () => {
    const { canvas, img } = await drawFrames(200, 17);

    expect(canvas.hidden).toBe(false);
    expect(img.style.opacity).toBe('0');
});
