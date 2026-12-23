import { useState } from 'react';
import CertificateOverlay from '../components/CertificateOverlay.jsx';
import OutSign from '../components/OutSign.jsx';
import { certificates, education, experience, instruments, profiles } from '../constants/index.js';

// Words that belong together stay on one line.
const unbroken = (words) => words.replaceAll(' ', '\u00a0');

// A row that tells something and opens nothing.
const Row = ({ name, children }) => (
    <div className="row">
        <h3 className="row-name">{name}</h3>
        <p className="row-about">{children}</p>
    </div>
);

// A certificate opens its official page. It opens its picture when the issuer has no page for it, or
// when visitors from other countries may not reach that page: the viewer has the link then.
const Certificate = ({ cert, onOpen }) => {
    const shared = { className: 'certificate', 'data-track': `cert:${cert.title}` };
    const content = (
        <>
            <span className="certificate-picture">
                <img src={cert.thumb} alt="" width="760" height="540" loading="lazy" />
            </span>
            <strong>{cert.title}</strong>{' '}
            <span className="certificate-from">
                {cert.org}, {cert.date}
            </span>
        </>
    );

    if (!cert.verifyUrl || cert.closedAbroad) {
        return (
            <button type="button" {...shared} onClick={onOpen}>
                {content}
            </button>
        );
    }
    return (
        <a {...shared} href={cert.verifyUrl} target="_blank" rel="noopener noreferrer">
            {content} <OutSign />
            <span className="sr-only">Opens the certificate in a new tab</span>
        </a>
    );
};

const github = profiles.find(({ name }) => name === 'GitHub');

const About = () => {
    const [openCert, setOpenCert] = useState(null);

    return (
        <>
            <div className="page-head">
                <h1 className="display">About</h1>
                <p>Looking for a summer&nbsp;2027 internship or a working student role, in&nbsp;Izmir or remote.</p>
            </div>

            <section id="education" data-section="about-education">
                <h2 className="sr-only">Education</h2>
                <Row name={education.org}>
                    <strong>{education.role}</strong> {education.period}.{' '}
                    {education.notes.replace(/GPA [\d./ ]*\d/, unbroken)}
                </Row>
            </section>

            <section data-section="about-intro" className="story broken-edge">
                <h2 className="statement">Curious how things work, and why they break.</h2>
                <div className="story-text">
                    <p>
                        I’m a third-year software engineering student at Yaşar University in Izmir. I spent
                        ten months as an intern at CLB Automation, where I built software that finds defects
                        in a machine’s camera footage. After that I joined my university’s drone team, and
                        we reached the final of TEKNOFEST 2026.
                    </p>
                    <p>
                        I learn by building what I need and by taking things apart until I understand them.
                        When something breaks, I’d rather spend a week finding the cause than cover it up.
                    </p>
                    <p>
                        Right now I’m exploring. Machine learning is what I’m most curious about, and I’m
                        open to other kinds of software work too. My projects are
                        on <a href={github.href} target="_blank" rel="noopener noreferrer">GitHub</a>.
                    </p>
                </div>
            </section>

            <section id="experience" data-section="about-experience">
                <h2 className="heading">Experience</h2>
                {experience.map(({ id, org, role, period, notes }) => (
                    <div key={id}>
                        <Row name={org}>
                            <strong>{role}</strong> {period}
                        </Row>
                        <ul className="notes">
                            {notes.map((note) => (
                                <li key={note}>{note}</li>
                            ))}
                        </ul>
                    </div>
                ))}
            </section>

            <section id="skills" data-section="about-skills" className="skills blue broken-edge">
                <h2 className="heading">What I work with</h2>
                {instruments.map(({ group, items }) => (
                    <div key={group}>
                        <h3>{group}</h3>
                        <p>{items.map(unbroken).join(', ')}</p>
                    </div>
                ))}
            </section>

            <section id="certificates" data-section="about-certificates" className="certificates broken-edge">
                <h2 className="heading">Certificates</h2>
                <ul className="gallery">
                    {certificates.map((cert) => (
                        <li key={cert.id}>
                            <Certificate cert={cert} onOpen={() => setOpenCert(cert)} />
                        </li>
                    ))}
                </ul>
            </section>

            <CertificateOverlay cert={openCert} onClose={() => setOpenCert(null)} />
        </>
    );
};

export default About;
