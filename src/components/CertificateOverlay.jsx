import { useEffect, useRef } from 'react';

import OutSign from './OutSign.jsx';

// One certificate over the whole window: the picture on the left, the words beside it on blue.
// The browser's own modal dialog closes on Escape and hands the focus back to the row that opened it.
const CertificateOverlay = ({ cert, onClose }) => {
    const dialogRef = useRef(null);

    useEffect(() => {
        if (cert) dialogRef.current.showModal();
    }, [cert]);

    if (!cert) return null;

    const close = () => dialogRef.current.close();

    // Tab would go on to the buttons of the browser: it stays between Close and the link instead.
    const onKeyDown = (e) => {
        if (e.key !== 'Tab') return;
        e.preventDefault();
        const stops = [...dialogRef.current.querySelectorAll('button, a')];
        const next = stops.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
        stops.at(next % stops.length).focus();
    };

    return (
        <dialog
            ref={dialogRef}
            className="viewer"
            aria-labelledby="viewer-title"
            onClose={onClose}
            onClick={(e) => e.target === e.currentTarget && close()}
            onKeyDown={onKeyDown}
        >
            <button type="button" className="viewer-close" onClick={close}>
                Close
            </button>
            <div className="viewer-words">
                <h2 id="viewer-title" className="viewer-title">
                    {cert.title}
                </h2>
                <p>
                    <strong>{cert.org}</strong> {cert.date}
                </p>
                {cert.verifyUrl && (
                    <a className="viewer-link" href={cert.verifyUrl} target="_blank" rel="noopener noreferrer">
                        See the official page <OutSign />
                        <span className="sr-only">Opens in a new tab</span>
                    </a>
                )}
            </div>
            <img src={cert.image} alt={cert.title} />
        </dialog>
    );
};

export default CertificateOverlay;
