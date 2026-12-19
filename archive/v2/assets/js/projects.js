
let allProjects = [];

const searchInput = document.getElementById("project-search");
const topicFilter = document.getElementById("topic-filter");
const countryFilter = document.getElementById("country-filter");
const projectList = document.getElementById("project-list");
const resultsCount = document.getElementById("results-count");
const emptyState = document.getElementById("empty-state");
const clearFilters = document.getElementById("clear-filters");

async function initProjects() {
  try {
    const response = await fetch("data/projects.json");
    allProjects = await response.json();

    populateFilters();
    renderProjects(allProjects);

    searchInput.addEventListener("input", applyFilters);
    topicFilter.addEventListener("change", applyFilters);
    countryFilter.addEventListener("change", applyFilters);
    clearFilters.addEventListener("click", resetFilters);
  } catch (error) {
    console.error("Could not load projects:", error);
    projectList.innerHTML = "<p>Project data could not be loaded.</p>";
  }
}

function populateFilters() {
  const topics = [...new Set(allProjects.flatMap(p => p.topics))].sort();
  const countries = [...new Set(allProjects.map(p => p.country))].sort();

  topicFilter.innerHTML += topics.map(t => `<option value="${t}">${t}</option>`).join("");
  countryFilter.innerHTML += countries.map(c => `<option value="${c}">${c}</option>`).join("");
}

function applyFilters() {
  const query = searchInput.value.trim().toLowerCase();
  const topic = topicFilter.value;
  const country = countryFilter.value;

  const filtered = allProjects.filter(project => {
    const searchable = [
      project.title,
      project.student,
      project.university,
      project.country,
      project.description,
      ...project.topics
    ].join(" ").toLowerCase();

    const matchesQuery = !query || searchable.includes(query);
    const matchesTopic = !topic || project.topics.includes(topic);
    const matchesCountry = !country || project.country === country;

    return matchesQuery && matchesTopic && matchesCountry;
  });

  renderProjects(filtered);
}

function resetFilters() {
  searchInput.value = "";
  topicFilter.value = "";
  countryFilter.value = "";
  renderProjects(allProjects);
}

function renderProjects(projects) {
  resultsCount.textContent = projects.length;
  emptyState.classList.toggle("hidden", projects.length !== 0);

  projectList.innerHTML = projects.map(project => `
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
  `).join("");
}

initProjects();

