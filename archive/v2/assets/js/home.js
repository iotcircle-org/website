
async function loadHomeProjects() {
  try {
    const response = await fetch("data/projects.json");
    const projects = await response.json();

    const featured = document.getElementById("featured-projects");
    const projectCount = document.getElementById("project-count");
    const universityCount = document.getElementById("university-count");
    const countryCount = document.getElementById("country-count");

    projectCount.textContent = projects.length;
    universityCount.textContent = new Set(projects.map(p => p.university)).size;
    countryCount.textContent = new Set(projects.map(p => p.country)).size;

    featured.innerHTML = projects.slice(0, 3).map(projectCard).join("");
  } catch (error) {
    console.error("Could not load projects:", error);
  }
}

function projectCard(project) {
  return `
    <article class="project-card">
      <div class="project-top">
        <span class="project-country">${project.country}</span>
        <span class="project-year">${project.year}</span>
      </div>
      <h3>${project.title}</h3>
      <div class="project-owner">${project.student} · ${project.university}</div>
      <p class="project-desc">${project.description}</p>
      <div class="tag-row">
        ${project.topics.map(topic => `<span class="tag">${topic}</span>`).join("")}
      </div>
      <div class="project-actions">
        <a href="${project.project_url}" target="_blank" rel="noopener">Project ↗</a>
        <a href="${project.repository}" target="_blank" rel="noopener">Repository ↗</a>
      </div>
    </article>
  `;
}

loadHomeProjects();

