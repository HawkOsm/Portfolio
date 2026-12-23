import emailjs from '@emailjs/browser';
import { useState } from 'react';
import { email } from '../constants/index.js';

// EmailJS client-side credentials. These are public by design (they ship in the
// JS bundle either way) — the account is protected by EmailJS's own rate limits
// and allowed-origins settings, never by hiding these values. Env vars still
// take precedence so they can be overridden per-deployment.
const EMAILJS_SERVICE_ID = import.meta.env.VITE_APP_EMAILJS_SERVICE_ID || 'service_o029aq5';
const EMAILJS_TEMPLATE_ID = import.meta.env.VITE_APP_EMAILJS_TEMPLATE_ID || 'template_0yhwu5g';
const EMAILJS_PUBLIC_KEY = import.meta.env.VITE_APP_EMAILJS_PUBLIC_KEY || 'WwERb2CbFyThOom_p';

const fields = [
    { name: 'name', label: 'Name', placeholder: 'Your name', autoComplete: 'name', required: true },
    { name: 'email', label: 'Email', type: 'email', placeholder: 'you@company.com', autoComplete: 'email', required: true },
    { name: 'company', label: 'Company', placeholder: 'Company or university, optional', autoComplete: 'organization' },
    { name: 'message', label: 'Message', as: 'textarea', placeholder: 'What are you working on?', required: true },
];
const emptyForm = { name: '', email: '', company: '', message: '' };

// The light, the screen of a phone and the next Tab follow the focus to the answer.
const takeFocus = (element) => element?.focus();

const Contact = () => {
    const [form, setForm] = useState(emptyForm);
    const [loading, setLoading] = useState(false);
    const [answer, setAnswer] = useState(null); // 'sent' or 'failed'

    const handleChange = ({ target: { name, value } }) => {
        setForm({ ...form, [name]: value });
        setAnswer(null);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setLoading(true);
        setAnswer(null);

        emailjs
            .send(
                EMAILJS_SERVICE_ID,
                EMAILJS_TEMPLATE_ID,
                {
                    from_name: form.name,
                    to_name: 'Osman Şahin Güler',
                    from_email: form.email,
                    to_email: email,
                    company: form.company,
                    message: form.message,
                },
                EMAILJS_PUBLIC_KEY
            )
            .then(
                () => {
                    setLoading(false);
                    setAnswer('sent');
                    setForm(emptyForm);
                },
                (error) => {
                    setLoading(false);
                    setAnswer('failed');
                    console.error(error);
                }
            );
    };

    return (
        <>
            <div className="page-head">
                <h1 className="display">Contact</h1>
                <p>I’m open to summer 2027 internships and working student roles, in&nbsp;Izmir or remote.</p>
            </div>

            <section data-section="contact-main">
                <form className="blue" onSubmit={handleSubmit}>
                    {fields.map(({ label, as: Field = 'input', ...field }) => (
                        <label key={field.name} className="row">
                            <span className="row-name">{label}</span>
                            <span className="row-about">
                                <Field className="field" value={form[field.name]} onChange={handleChange} {...field} />
                            </span>
                        </label>
                    ))}
                    <div className="row">
                        <button type="submit" className="button" disabled={loading}>
                            {loading ? 'Sending…' : 'Send message'}
                        </button>
                        <div className="row-about">
                            {!answer && <p>I usually reply within a day.</p>}
                            {answer === 'sent' && (
                                <p role="alert" tabIndex={-1} ref={takeFocus}>
                                    Message sent. <br />
                                    I usually reply within a day.
                                </p>
                            )}
                            {answer === 'failed' && (
                                <p role="alert" tabIndex={-1} ref={takeFocus}>
                                    <strong className="text-alarm">Sending failed.</strong> Email me directly at{' '}
                                    <a href={`mailto:${email}`}>{email}</a>.
                                </p>
                            )}
                        </div>
                    </div>
                </form>
            </section>
        </>
    );
};

export default Contact;
