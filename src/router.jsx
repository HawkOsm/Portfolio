import { createContext, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { trackPageview } from './lib/track.js';

const RouterContext = createContext(null);

const getLocation = () => ({ pathname: window.location.pathname, hash: window.location.hash });

export const RouterProvider = ({ children }) => {
    const [location, setLocation] = useState(getLocation);

    useEffect(() => {
        const onPopState = () => setLocation(getLocation());
        window.addEventListener('popstate', onPopState);
        return () => window.removeEventListener('popstate', onPopState);
    }, []);

    useEffect(() => {
        if (location.hash) {
            const id = location.hash.slice(1);
            requestAnimationFrame(() => {
                document.getElementById(id)?.scrollIntoView({ block: 'start' });
            });
        } else {
            window.scrollTo({ top: 0, behavior: 'instant' });
        }
    }, [location]);

    useEffect(() => {
        trackPageview(location.pathname);
    }, [location.pathname]);

    const navigate = (href) => {
        const url = new URL(href, window.location.origin);
        window.history.pushState({}, '', url.pathname + url.hash);
        const show = () => flushSync(() => setLocation({ pathname: url.pathname, hash: url.hash }));
        // the wipe is in index.css, under view-transition
        const wipe = document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (wipe) document.startViewTransition(show).ready.catch(() => {}); // a hidden tab skips it
        else show();
    };

    return <RouterContext.Provider value={{ location, navigate }}>{children}</RouterContext.Provider>;
};

export const useRouter = () => useContext(RouterContext);

// Internal links (starting with "/") go through pushState navigation.
// Anything else (mailto:, http(s):, #anchors on the same page) behaves like a normal <a>.
export const Link = ({ href, className, children, onClick, ...rest }) => {
    const { navigate } = useRouter();
    const isInternal = href.startsWith('/');

    const handleClick = (e) => {
        onClick?.(e);
        if (!isInternal || e.defaultPrevented) return;
        if (e.ctrlKey || e.metaKey || e.shiftKey) return; // opens a new tab or window
        e.preventDefault();
        navigate(href);
    };

    return (
        <a href={href} className={className} onClick={handleClick} {...rest}>
            {children}
        </a>
    );
};
