const SOCIAL_LINKS = [
  {
    href: "https://github.com/damalga/alcarcia-web",
    title: "alcarcia-web source code on GitHub",
    label: "GitHub",
  },
  {
    href: "https://alcatapes.bandcamp.com/",
    title: "Alcarcia on Bandcamp",
    label: "Bandcamp",
  },
  {
    href: "https://soundcloud.com/alcarcia",
    title: "Alcarcia on Soundcloud",
    label: "Soundcloud",
  },
  {
    href: "https://www.discogs.com/artist/6426813-Alcarcia",
    title: "Alcarcia on Discogs",
    label: "Discogs",
  },
  {
    href: "https://bsky.app/profile/alcarciandamalga.bsky.social",
    title: "Alcarcia on Bluesky",
    label: "Bluesky",
  },
];

function Footer() {
  return (
    <footer>
      <nav className="rrss" aria-label="External links">
        <ul className="rrss-list">
          {SOCIAL_LINKS.map((item, idx) => (
            <li className="rs" key={item.label}>
              {idx > 0 && (
                <span className="rrss-sep" aria-hidden="true">
                  {" · "}
                </span>
              )}
              <a
                href={item.href}
                title={item.title}
                target="_blank"
                rel="noopener noreferrer"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </footer>
  );
}

export default Footer;
