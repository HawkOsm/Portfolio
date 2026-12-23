import { useEffect, useRef } from 'react';

// One certificate over the whole window: the picture on the left, the words beside it on blue.
// The browser's own modal dialog closes on Escape and hands the focus back to the row that opened it.
const CertificateOverlay = ({ cert, onClose }) => {
    const dialogRef = useRef(null);

    useEffect(() => {
        if (cert) dialogRef.current.showModal();
    }, [cert]);

    if (!cert) return null;

    const close = () => dialogRef.current.close();

    // Close is the only control. Tab would go on to the buttons of the browser: it stays here instead.
    const onKeyDown = (e) => {
        if (e.key !== 'Tab') return;
        e.preventDefault();
        dialogRef.current.querySelector('button').focus();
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
            </div>
            <img src={cert.image} alt={cert.title} />
        </dialog>
    );
};

export default CertificateOverlay;
