import Logo from '../components/Logo.jsx';
import Profiles from '../components/Profiles.jsx';
import { email } from '../constants/index.js';
import { Link } from '../router.jsx';

const lists = [
    {
        title: 'Pages',
        links: [
            ['Home', '/'],
            ['About', '/about'],
            ['Projects', '/projects'],
            ['Contact', '/contact'],
        ],
    },
    {
        title: 'About me',
        links: [
            ['Education', '/about#education'],
            ['Experience', '/about#experience'],
            ['Skills', '/about#skills'],
            ['Certificates', '/about#certificates'],
        ],
    },
];

const Footer = () => (
    <footer className="site-footer broken-edge">
        <p>Hiring, or curious how something works? Write to me.</p>
        <a href={`mailto:${email}`} className="site-footer-email">
            <Logo name="Email" />
            <span>{email}</span>
        </a>
        <nav className="site-footer-lists" aria-label="Footer">
            {lists.map(({ title, links }) => (
                <div key={title}>
                    <h2>{title}</h2>
                    <ul>
                        {links.map(([name, href]) => (
                            <li key={href}>
                                <Link href={href}>{name}</Link>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
            <div>
                <h2>Find me on</h2>
                <div className="logos">
                    <Profiles />
                </div>
            </div>
        </nav>
    </footer>
);

export default Footer;
