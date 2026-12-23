import { profiles } from '../constants/index.js';
import Logo from './Logo.jsx';

const Profiles = () =>
    profiles.map(({ name, href }) => (
        <a key={name} href={href} title={name} target="_blank" rel="noopener noreferrer">
            <Logo name={name} />
            <span className="sr-only">{name}</span>
        </a>
    ));

export default Profiles;
