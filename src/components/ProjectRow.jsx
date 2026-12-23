import Emblem from './Emblem.jsx';
import OutSign from './OutSign.jsx';

// A project is one large link to its repository: its sign, its name, then what it is.
const ProjectRow = ({ project }) => (
    <a
        className="project"
        data-track={`project:${project.title}`}
        href={project.link}
        target="_blank"
        rel="noopener noreferrer"
    >
        <Emblem id={project.id} />
        {/* a title may carry a subtitle after a dash; the list shows the name alone */}
        <span className="project-name">{project.title.split(' — ')[0]}</span>
        <span className="project-about">
            <strong>{project.tag.replace(' · ', ', ')}</strong> {project.short}
        </span>
        <OutSign />
        <span className="sr-only">Opens GitHub in a new tab</span>
    </a>
);

export default ProjectRow;
