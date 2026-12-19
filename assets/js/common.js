
document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  const menuToggle = document.querySelector(".menu-toggle");
  const navLinks = document.querySelector(".nav-links");

  // Roadmap links resolve to real, clearly marked coming-soon sections, not empty pages.
  for (const root of [navLinks, document.querySelector(".footer-links")]) {
    if (!root) continue;
    for (const [label, id] of [["Lectures", "lectures"], ["Jobs", "jobs"]]) {
      const a = document.createElement("a");
      a.href = "index.html#" + id;
      a.textContent = label;
      a.setAttribute("aria-label", label + " — coming soon");
      const submitLink = root.querySelector('a[href="join.html"]');
      if (root === navLinks && submitLink) submitLink.before(a);
      else root.append(a);
    }
  }
  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });
    navLinks.addEventListener("click", e => {
      if (e.target.closest("a")) {
        navLinks.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
      }
    });
  }
});
