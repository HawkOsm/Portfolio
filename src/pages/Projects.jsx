import ProjectRow from '../components/ProjectRow.jsx';
import { projects } from '../constants/index.js';

const Projects = () => (
    <section data-section="projects-list">
        <div className="page-head">
            <h1 className="display">Projects</h1>
        </div>
        <ul>
            {projects.map((project) => (
                <li key={project.id} id={project.id}>
                    <ProjectRow project={project} />
                </li>
            ))}
        </ul>
    </section>
);

export default Projects;
