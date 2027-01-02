# Just in Case

https://chimaozonwoye.github.io/just-in-case/

**TL;DR:** Leave your phone in another room and still hear the people who matter. Just in Case is a web app, with a version for Android phones, for anyone who keeps their phone close "just in case" someone needs them. It helps you let only their calls through, gets the phone out of reach, and shows you how often they really needed you.

**Status:** working, and still being tested. The automated tests run in a browser, not on real phones.

## How to use

1. Open the link on your phone. You do not need to install anything.
2. Pick what you are making time for, and who you would get up for.
3. The first time, follow the steps to let only their calls ring through Do Not Disturb, and ask them to call you. There are steps for iPhone, Google Pixel, and Samsung Galaxy.
4. Turn on Do Not Disturb, leave the page open, lock your phone, and put it in another room.
5. When you come back to the page, tap what brought you back. When you finish, say whether anyone you chose needed you.

To keep it like an app, tap Share, then Add to Home Screen in Safari, or Install app in your Android browser's menu. On iPhone the installed app starts fresh.

## Android app

**[Download it for Android](https://chimaozonwoye.github.io/just-in-case/#android)**, or scan this with your phone's camera:

<img src="public/get-android.svg" alt="QR code that opens the Android download page" width="160" />

The web app shows you how to set up your phone. The Android app, in the `android` folder, does it for you. It shows the same screens, and it also:

- turns Do Not Disturb on when you start and off when you finish
- turns the ringer up, then puts it back to how it was
- lets only the people you pick from your contacts ring, and silences other phone calls without declining them
- tells you who called, how many other calls stayed quiet, and how often you unlocked your phone

It needs Android 10 or newer, and it is not on Google Play. It asks for your contacts, call screening, Do Not Disturb, and notifications. It has no internet permission, so it cannot send anything anywhere.

To build it, install the Android SDK and run these from the main folder:

```bash
npm ci
npm run build
cd android
./gradlew assembleRelease
```

The app is then in `android/app/build/outputs/apk/release`. The website offers the copy in `public/just-in-case.apk`.

**Status:** it builds and its automated tests pass. It has not been tried on a real phone yet.

## Why I am building this

People keep their phones close while studying, at work, and at gatherings with family and friends. The reason sounds responsible: someone might need me. I think that reason often covers for a habit.

- One study analyzed 1,130 phone interactions recorded by 34 people and found that 89% were started by the user, not by a notification [1]. Other research describes phone checking as a habit [2].
- Silence alone may not fix it. In one study of 138 iPhone users, people checked more often when their phones were silent [4].
- Distance helps. In one experiment with 22 workers, people checked their phones far less when the phone was out of reach [5].

But "just in case" is also why people do not put the phone out of reach: some students stay available in case someone needs them [3]. So Just in Case takes care of that reason first, then asks you to walk away from the phone.

It also keeps one question open: if a message would not pull you away from work, should it pull you away from studying, or from the people in front of you?

## What it will not do

- It will not decide whether someone needed you. You do.
- It will not read your messages or block apps.
- The web app cannot turn on Do Not Disturb for you or change your phone's settings. Only the Android app can.
- It will not ask for an account or send your answers anywhere. You can save a copy or delete everything in History.

## Limits

- It cannot tell where your phone is. It notices only when you leave the page and come back.
- It does not ring. Your phone does, so test the call before you rely on it.
- The Android app can silence only phone calls by person. Calls in apps such as WhatsApp may ring from anyone in your contacts.
- Phone menus change. The setup steps show the date they were last checked.
- It covers phones only. In the same experiment with 22 workers, people moved their distraction to their laptop [5].
- That experiment moved the phone to another desk, not another room.
- The "in case someone needs me" finding comes from students. Using the idea at work or with family and friends is untested.
- Whether using it changes how often people check their phones is also untested.

## Sources

1. Heitmayer, M., and Lahlou, S. (2021). Why Are Smartphones Disruptive? An Empirical Study of Smartphone Use in Real-Life Contexts. https://doi.org/10.1016/j.chb.2020.106637
2. Oulasvirta, A., et al. (2012). Habits Make Smartphone Use More Pervasive. https://doi.org/10.1007/s00779-011-0412-2
3. Lyngs, U., et al. (2024). "I finally felt I had the tools to control these urges." https://doi.org/10.1145/3613904.3642946
4. Liao, M., and Sundar, S. S. (2022). Sound of silence: Does Muting Notifications Reduce Phone Use? https://doi.org/10.1016/j.chb.2022.107338
5. Heitmayer, M. (2025). When the phone's away, people use their computer to play. https://doi.org/10.3389/fcomp.2025.1422244
