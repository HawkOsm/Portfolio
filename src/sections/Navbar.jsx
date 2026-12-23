import { Link, useRouter } from '../router.jsx';

const links = [
    { name: 'About', href: '/about' },
    { name: 'Projects', href: '/projects' },
    { name: 'Contact', href: '/contact' },
];

const Navbar = () => {
    const { pathname } = useRouter().location;
    const isHome = !links.some(({ href }) => href === pathname);

    return (
        <header className="site-header">
            {/* Home shows the name as its heading */}
            {!isHome && <Link href="/">Osman Şahin Güler</Link>}
            <nav className="site-nav" aria-label="Main">
                {links.map(({ name, href }) => (
                    <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
                        {name}
                    </Link>
                ))}
            </nav>
        </header>
    );
};

export default Navbar;
