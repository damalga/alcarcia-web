import data from "../data/data.json";
import Release from "./Release";

// la sección de cada release vive en data.json ("section"), no aquí:
// featured abre invertida a ancho completo, solo van en filas de 2,
// y las tituladas (in-groups, va) a ancho completo bajo su título
const SECTION_TITLES = {
  "in-groups": "In Groups",
  va: "Various Artists",
};

/* agrupa las releases en filas de `size` elementos */
function chunk(releases, size) {
  const rows = [];
  for (let i = 0; i < releases.length; i += size) {
    rows.push(releases.slice(i, i + size));
  }
  return rows;
}

function GroupSection({ section, releases }) {
  if (releases.length === 0) return null;
  return (
    <>
      <h3 className="release-group-title">{SECTION_TITLES[section]}</h3>
      {releases.map((release) => (
        <Release key={release.id} release={release} wide />
      ))}
    </>
  );
}

function Releases() {
  const bySection = (section) => data.filter((release) => release.section === section);

  return (
    <>
      {bySection("featured").map((release) => (
        <Release key={release.id} release={release} reversed />
      ))}
      {chunk(bySection("solo"), 2).map((row, i) => (
        <div className="release-row" key={`row-${i}`}>
          {row.map((release) => (
            <Release key={release.id} release={release} />
          ))}
        </div>
      ))}
      {Object.keys(SECTION_TITLES).map((section) => (
        <GroupSection key={section} section={section} releases={bySection(section)} />
      ))}
    </>
  );
}

export default Releases;
