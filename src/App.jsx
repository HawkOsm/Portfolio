import { useEffect, useRef } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { startTracking } from './lib/track.js';
import { RouterProvider, useRouter } from './router.jsx';
import Navbar from './sections/Navbar.jsx';
import Footer from './sections/Footer.jsx';
import Home from './pages/Home.jsx';
import About from './pages/About.jsx';
import Projects from './pages/Projects.jsx';
import Contact from './pages/Contact.jsx';

const pages = { '/': Home, '/about': About, '/projects': Projects, '/contact': Contact };

const Page = () => {
    const { pathname } = useRouter().location;
    const Content = pages[pathname] ?? Home;
    const mainRef = useRef(null);
    const shownPath = useRef(pathname);

    // The link that was followed may be gone with the old page: carry on from the new one.
    useEffect(() => {
        if (shownPath.current === pathname) return;
        shownPath.current = pathname;
        mainRef.current.focus({ preventScroll: true });
    }, [pathname]);

    return (
        <div className="page">
            <a href="#main" className="skip-link">
                Skip to content
            </a>
            <Navbar />
            <main id="main" ref={mainRef} tabIndex={-1}>
                <Content />
            </main>
            <Footer />
        </div>
    );
};

const App = () => {
    useEffect(() => startTracking(), []);

    return (
        <RouterProvider>
            <Page />
            <Analytics />
        </RouterProvider>
    );
};

export default App;
