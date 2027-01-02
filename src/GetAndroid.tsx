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
      <Title>Get the Android app</Title>
      <p class="lead">It turns on Do Not Disturb for you. You still hear calls and messages from the people you choose, in any app.</p>
      {guessPhone() === 'iphone' ? (
        <p class="notice">This one is for Android phones only. On your iPhone, keep using Just in Case here.</p>
      ) : (
        <>
          <a class="main" href={APP} download="just-in-case.apk">
            Download for Android
          </a>
          <ol class="how">
            <li>Open the downloaded file on your phone.</li>
            <li>If your phone asks, allow installs from your browser. It asks because the app isn’t on Google Play.</li>
            <li>Open Just in Case and choose who can reach you.</li>
          </ol>
          <div class="scan">
            <img src="./get-android.svg" alt="" width="112" height="112" />
            <p>
              <strong>On a computer?</strong>
              Point your Android phone’s camera here to download it there.
            </p>
          </div>
        </>
      )}
      <p class="fine">This is a test version for Android 10 or newer. Run the test in the app before you rely on it.</p>
    </>
  );
}
