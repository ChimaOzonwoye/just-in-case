import { Icon } from './art';
import { guessPhone } from './phoneSteps';
import { Title } from './Title';

// Served by this site, so the link and the code people scan never change.
const APP = './just-in-case.apk';

export function GetAndroid() {
  return (
    <>
      <a class="back" href="#">
        <Icon name="back" />
        Back
      </a>
      <Title>Just in Case for Android</Title>
      <p class="lead">One tap silences everything except calls and messages from your people.</p>
      {guessPhone() === 'iphone' ? (
        <p class="notice">Made for Android. On iPhone, use Just in Case right here in your browser.</p>
      ) : (
        <>
          <a class="main" href={APP} download="just-in-case.apk">
            Download for Android
          </a>
          <ol class="how">
            <li>Open the download.</li>
            <li>If Android asks, allow your browser to install apps.</li>
            <li>Open Just in Case and pick your people.</li>
          </ol>
          <div class="scan">
            <img src="./get-android.svg" alt="" width="112" height="112" />
            <p>
              <strong>Scan the QR code</strong>
              Get the app on your Android phone.
            </p>
          </div>
        </>
      )}
      <p class="fine">Early release for Android 10 and up.</p>
    </>
  );
}
