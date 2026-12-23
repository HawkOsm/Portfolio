import { Link } from '../router.jsx';
import Logo from '../components/Logo.jsx';
import Portrait from '../components/Portrait.jsx';
import Profiles from '../components/Profiles.jsx';
import ProjectRow from '../components/ProjectRow.jsx';
import { email, projects } from '../constants/index.js';

// Home only teases two projects; the full set lives on the Projects page.
const homeProjectIds = ['kamikaze', 'clevo-linux-fixes'];
const homeProjects = homeProjectIds
    .map((id) => projects.find((p) => p.id === id))
    .filter(Boolean);

const Home = () => (
    <>
        <section data-section="home-hero" className="hero">
            <h1 className="display name">
                <span>Osman</span> <span>Şahin</span> <span>Güler</span>
            </h1>
            <div className="intro">
                <p>I study software engineering at Yaşar University in Izmir, Turkey.</p>
                <p>I’m looking for a summer 2027 internship or a working student role, here or remote.</p>
            </div>
            <div className="hero-links logos">
                <Link href="/about" className="button">
                    About me
                </Link>
                <a href={`mailto:${email}`} title="Email">
                    <Logo name="Email" />
                    <span className="sr-only">Email</span>
                </a>
                <Profiles />
            </div>
            <Portrait />
        </section>

        <section data-section="home-work" aria-labelledby="work" className="blue broken-edge">
            <h2 id="work" className="heading">Selected projects</h2>
            <ul>
                {homeProjects.map((project) => (
                    <li key={project.id}>
                        <ProjectRow project={project} />
                    </li>
                ))}
            </ul>
            <Link href="/projects" className="button">
                All projects
            </Link>
        </section>
    </>
);

export default Home;
