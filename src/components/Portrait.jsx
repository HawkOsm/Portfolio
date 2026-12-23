import { useEffect, useRef } from 'react';
import { takeApart } from '../lib/takeApart.js';

// The photo is a normal picture. Where the browser can, tiles take its place (see takeApart.js).
const Portrait = () => {
    const imgRef = useRef(null);
    const canvasRef = useRef(null);

    useEffect(() => {
        const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)');
        if (!calm || calm.matches) return;
        const img = imgRef.current;
        let stop = null;
        let gone = false;
        const start = () => {
            if (!gone) stop = takeApart(canvasRef.current, img);
        };
        img.decode().then(start, () => {});
        return () => {
            gone = true;
            stop?.();
        };
    }, []);

    return (
        <>
            <img
                ref={imgRef}
                className="portrait"
                src="/assets/portrait.webp"
                srcSet="/assets/portrait-640.webp 640w, /assets/portrait.webp 1000w"
                sizes="(width < 54rem) 100vw, 60vw"
                width="1000"
                height="1342"
                alt="Osman Şahin Güler"
                fetchPriority="high"
            />
            <canvas ref={canvasRef} className="tiles" aria-hidden="true" />
        </>
    );
};

export default Portrait;
