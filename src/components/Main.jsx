import { CoverLetter, OtherTracks } from './Other';
import Design from './Design';
import Releases from './Releases';
import Images from './Images';

function Main() {
  return (
    <main>
      <section className='releases'>
        <Releases/>
      </section>

      <aside className='others'>
        <CoverLetter/>
        <div className='other-images'>
          <OtherTracks/>
          <Images/>
        </div>
      </aside>

      <section className='design'>
        <Design/>
      </section>
    </main>
  );
}

export default Main;
