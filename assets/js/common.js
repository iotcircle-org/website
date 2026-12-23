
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
      const submitLink = root.querySelector('a[href="join.html"],a[href="/join"],a[href="/join.html"]');
      if (root === navLinks && submitLink) submitLink.before(a);
      else root.append(a);
    }
  }
  const footer = document.querySelector(".footer-links");
  if (footer) {
    const archive = document.createElement("a");
    archive.href = "/archive/v2/";
    archive.textContent = "V2 archive";
    footer.append(archive);
  }
  const motionButton = document.querySelector("#network-motion");
  const network = document.querySelector(".network-visual");
  if (motionButton && network) {
    motionButton.addEventListener("click", () => {
      const paused = network.classList.toggle("motion-paused");
      motionButton.setAttribute("aria-pressed", String(paused));
      motionButton.textContent = paused ? "Play" : "Pause";
    });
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

document.addEventListener('DOMContentLoaded',async()=>{
  const C=window.Circle, account=document.querySelector('.nav-links a[href="account.html"]');
  if(!account||!C?.configured)return;
  try{
    const a=await C.account();
    if(!a?.ready)return;
    const c=await C.db();
    account.textContent=a.profile.display_name;
    account.classList.add('member-link');
    account.title='Member dashboard · '+a.profile.display_name;
    if(a.profile.role==='admin')account.before(C.local('Admin','admin.html','admin-link'));
    const bell=C.local('','account.html#notifications','notification-link');
    account.after(bell);
    const refresh=async()=>{
      if(document.hidden)return;
      try{
        const {count,error}=await c.from('notifications').select('id',{count:'exact',head:true}).eq('user_id',a.user.id).eq('seen',false);
        if(error)throw error;
        bell.textContent='🔔'+(count?' '+count:'');
        bell.setAttribute('aria-label',count+' unread notifications');
        bell.classList.toggle('has-unread',count>0);
        const menu=document.querySelector('.menu-toggle');
        if(menu){menu.dataset.unread=count?String(count):'';menu.setAttribute('aria-label','Navigation, '+count+' unread notifications');}
      }catch{bell.textContent='🔔';bell.setAttribute('aria-label','Notifications');}
    };
    refresh();window.addEventListener('focus',refresh);setInterval(refresh,90000);
  }catch{/* Leave the standard Account link available during outages. */}
});
