import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import emailjs from '@emailjs/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Contact from '../pages/Contact.jsx';

vi.mock('@emailjs/browser', () => ({
    default: { send: vi.fn() },
}));

const typed = {
    Name: 'Ada Lovelace',
    Email: 'ada@example.com',
    Company: 'Analytical Engines',
    Message: 'Hello there!',
};

const field = (label) => screen.getByLabelText(label);

const fill = async ({ except } = {}) => {
    for (const [label, text] of Object.entries(typed)) {
        if (label !== except) await userEvent.type(field(label), text);
    }
};
const send = () => userEvent.click(screen.getByRole('button', { name: 'Send message' }));

const inTheForm = () => Object.fromEntries(Object.keys(typed).map((label) => [label, field(label).value]));

describe('Contact form (EmailJS API call)', () => {
    beforeEach(() => {
        emailjs.send.mockReset();
        emailjs.send.mockResolvedValue({ status: 200, text: 'OK' });
        render(<Contact />);
    });
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it.each(Object.keys(typed))('puts the cursor in the %s field when its name is clicked', async (name) => {
        await userEvent.click(screen.getByText(name));

        expect(screen.getByRole('textbox', { name })).toHaveFocus();
    });

    it('calls emailjs.send with the service/template/public keys and mapped form fields', async () => {
        await fill();
        await send();

        expect(emailjs.send).toHaveBeenCalledTimes(1);
        const [serviceId, templateId, params, publicKey] = emailjs.send.mock.calls[0];

        expect(serviceId).toBeTruthy();
        expect(templateId).toBeTruthy();
        expect(publicKey).toBeTruthy();
        expect(params).toEqual({
            from_name: 'Ada Lovelace',
            to_name: 'Osman Şahin Güler',
            from_email: 'ada@example.com',
            to_email: 'osmansahinguler@gmail.com',
            company: 'Analytical Engines',
            message: 'Hello there!',
        });
    });

    it('can be sent without a company', async () => {
        await fill({ except: 'Company' });
        await send();

        expect(emailjs.send).toHaveBeenCalledTimes(1);
    });

    it.each(['Name', 'Email', 'Message'])('is not sent while %s is empty', async (label) => {
        await fill({ except: label });
        await send();

        expect(emailjs.send).not.toHaveBeenCalled();
    });

    it('says that the message was sent and empties the form at once', async () => {
        await fill();
        await send();

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Message sent. I usually reply within a day.'
        );
        expect(inTheForm()).toEqual({ Name: '', Email: '', Company: '', Message: '' });
    });

    it('keeps the answer on screen until the visitor types again', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        await fill();
        await send();
        await screen.findByRole('alert');
        act(() => vi.advanceTimersByTime(60_000));
        expect(screen.getByRole('alert')).toBeInTheDocument();

        await userEvent.type(field('Name'), 'G');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.getByText('I usually reply within a day.')).toBeInTheDocument();
    });

    it('offers the email address and keeps what was typed when sending fails', async () => {
        const error = new Error('network error');
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        emailjs.send.mockRejectedValue(error);

        await fill();
        await send();

        const answer = await screen.findByRole('alert');
        expect(answer).toHaveTextContent(
            'Sending failed. Email me directly at osmansahinguler@gmail.com.'
        );
        expect(within(answer).getByRole('link', { name: 'osmansahinguler@gmail.com' })).toHaveAttribute(
            'href',
            'mailto:osmansahinguler@gmail.com'
        );
        expect(inTheForm()).toEqual(typed);
        expect(logged).toHaveBeenCalledWith(error);
    });

    it('moves the focus to the answer, also when Enter in a field sent the form', async () => {
        await fill();
        await userEvent.type(field('Email'), '{Enter}');

        expect(await screen.findByRole('alert')).toHaveFocus();
    });

    it('disables the submit button and shows a loading state while the request is in flight', async () => {
        let resolveSend;
        emailjs.send.mockImplementation(
            () => new Promise((resolve) => { resolveSend = resolve; })
        );

        await fill();
        await send();

        const button = screen.getByRole('button', { name: 'Sending…' });
        expect(button).toBeDisabled();

        resolveSend({ status: 200, text: 'OK' });
        await waitFor(() => expect(button).toBeEnabled());
        expect(button).toHaveTextContent('Send message');
    });
});
