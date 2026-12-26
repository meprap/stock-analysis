const NAV_SELECTOR = ".c-nav";
const LINK_SELECTOR = ".c-nav__link";
const HEADER_SELECTOR = ".c-masthead";
const MAIN_SELECTOR = "#main";
const HEADER_EXTRA_PX = -80;
// Extra clearance below the sticky header when scrolling to a section.
const SCROLL_GAP_REM = 1;

export function initNav(nav = document.querySelector(NAV_SELECTOR)) {
  if (!nav) return;

  const links = Array.prototype.slice.call(nav.querySelectorAll(LINK_SELECTOR));
  if (!links.length) return;

  const sectionByLink = new Map();
  links.forEach(function registerLink(link) {
    const hash = link.getAttribute("href");
    if (!hash || hash.indexOf("#") !== 0) return;
    const section = document.getElementById(hash.slice(1));
    if (section) sectionByLink.set(link, section);
  });

  if (!sectionByLink.size) return;

  function setActive(activeLink) {
    links.forEach(function updateLink(link) {
      const isActive = link === activeLink;
      link.setAttribute("aria-current", isActive ? "page" : null);
      link.classList.toggle("is-active", isActive);
    });
  }

  // Click a nav link to scroll smoothly to its section, offset by the sticky
  // header height so the heading lands below the header instead of behind it.
  nav.addEventListener("click", function onClick(event) {
    const link = event.target.closest(LINK_SELECTOR);
    if (!link) return;
    const section = sectionByLink.get(link);
    if (!section) return;
    event.preventDefault();
    scrollToSection(section);
    setActive(link);
  });

  // Scroll the window so `section` sits below the sticky header with a gap.
  // scrollIntoView() ignores scroll-margin, so we compute the offset manually.
  function scrollToSection(section) {
    const root = document.documentElement;
    const headerOffset =
      parseFloat(root.style.getPropertyValue("--header-offset")) ||
      parseFloat(getComputedStyle(root).getPropertyValue("--header-offset")) ||
      0;
    const gap = SCROLL_GAP_REM * parseFloat(getComputedStyle(root).fontSize);
    const targetTop = section.getBoundingClientRect().top + window.pageYOffset - headerOffset - gap;
    window.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
  }

  // Highlight the nav link for the section currently in view.
  const observer = new IntersectionObserver(
    function onIntersect(entries) {
      entries.forEach(function processEntry(entry) {
        if (entry.isIntersecting) {
          links.forEach(function matchLink(link) {
            if (sectionByLink.get(link) === entry.target) setActive(link);
          });
        }
      });
    },
    { rootMargin: "0px 0% -75% 0px", threshold: 0 },
  );

  sectionByLink.forEach(function observeSection(section) {
    observer.observe(section);
  });

  return { setActive: setActive };
}

// Keep main's padding-top equal to the header height so the first section is
// not hidden behind the sticky header. --header-offset is also synced so
// section scroll-margin lands fully below the header.
export function initHeaderOffset(
  header = document.querySelector(HEADER_SELECTOR),
  main = document.querySelector(MAIN_SELECTOR),
) {
  if (!header || !main) return;

  const root = document.documentElement;

  function apply() {
    const height = header.getBoundingClientRect().height;
    root.style.setProperty("--header-offset", `${height}px`);
    main.style.paddingTop = `${height + HEADER_EXTRA_PX}px`;
  }

  apply();

  window.addEventListener("resize", apply);
  window.addEventListener("orientationchange", apply);

  return { apply };
}
