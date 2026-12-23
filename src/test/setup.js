import '@testing-library/jest-dom/vitest';

// jsdom has no layout, so these browser APIs are missing there.
class MockObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
}

globalThis.IntersectionObserver = MockObserver;
globalThis.ResizeObserver = MockObserver;

// jsdom knows <dialog> but cannot open or close it. (A test that runs without a page has none.)
if (globalThis.HTMLDialogElement) {
    HTMLDialogElement.prototype.showModal ??= function showModal() {
        this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function close() {
        this.open = false;
        this.dispatchEvent(new Event('close'));
    };
}
