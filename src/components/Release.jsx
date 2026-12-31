function Release({ release, reversed, wide }) {
  const isNumberedOnly = release.tracklist.every((track) => /^\d+\.$/.test(track.title.trim()));

  // la rueda solo se queda en la lista si esta puede seguir scrolleando en
  // esa dirección; si no puede (o no tiene scroll), el evento sube a Lenis
  // y es la página la que scrollea, con su suavidad de siempre
  const onTracklistWheel = (e) => {
    if (e.deltaY === 0) return;
    const el = e.currentTarget;
    const canScroll =
      e.deltaY > 0
        ? el.scrollTop + el.clientHeight < el.scrollHeight - 1
        : el.scrollTop > 1;
    if (canScroll) e.stopPropagation();
  };

  const cls = ["release"];
  if (reversed) cls.push("release--reverse");
  if (wide) cls.push("release--wide");

  return (
    <div className={cls.join(" ")}>
      <a href={release.linkRelease} target="_blank" rel="noopener noreferrer">
        <img src={release.cover} alt={`${release.title} cover`}></img>
      </a>
      <div className="release-txt">
        <h3 className="release-title">
          <a href={release.linkRelease} className={release.linkColor} target="_blank" rel="noopener noreferrer">
            {release.title}
          </a>
        </h3>
        <h4 className="label">
          <a href={release.linkLabel} className={release.linkColor} target="_blank" rel="noopener noreferrer">
            {release.label}
          </a>
        </h4>
        <h5 className="cat">{release.cat}</h5>
        <h6 className="date">{release.date}</h6>
        <ol onWheel={onTracklistWheel} className={isNumberedOnly ? "tracklist tracklist--numeric" : "tracklist"}>
          {release.tracklist.map((track, idx) => (
            <li key={idx}>
              {track.link
                ? <a href={track.link} className={release.linkColor} target="_blank" rel="noopener noreferrer">{track.title}</a>
                : <span>{track.title}</span>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export default Release;
