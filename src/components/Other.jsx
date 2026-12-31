export function CoverLetter() {
  return (
    <div className='cover-letter-section'>
      <a className='download-cover-letter' href="/img/webp/alcarcia-cover-letter.webp" target="_blank" rel="noopener noreferrer">
        <img src="/img/webp/download-cover-letter.webp" alt="Download Cover Letter"></img>
      </a>
      <img src="/img/webp/aside.webp" className='bg-other' alt="Alcarcia with his old Derbi Terra at home playing one record"></img>
    </div>
  );
}

export function OtherTracks() {
  return (
    <div className='other-tracks'>
      <h4 className="other-tracks-title">Other tracks</h4>
      <ul className="other-tracks-list">
        <li className="other-track"><a href="https://soundcloud.com/alcarcia/sets/mixes" target="_blank" rel="noopener noreferrer">Mixes</a></li>
        <li className="other-track"><a href="https://unsolvedlabel.bandcamp.com/track/fluotexin-original-mix" target="_blank" rel="noopener noreferrer">Fluotexin</a></li>
        <li className="other-track"><a href="https://nawalrecords.bandcamp.com/track/all-about" target="_blank" rel="noopener noreferrer">All About</a></li>
        <li className="other-track"><a href="https://alcatapes.bandcamp.com/track/alcarcia-severe-disrepair" target="_blank" rel="noopener noreferrer">Severe Disrepair</a></li>
      </ul>
    </div>
  );
}
