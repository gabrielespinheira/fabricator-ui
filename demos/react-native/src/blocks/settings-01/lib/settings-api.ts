// The website's settings-api, with the same API, for React Native. It stands
// in for your server: a save takes a moment and then lands. The website
// refuses saves while the browser is offline or the page has ?save=fail;
// React Native has no browser's online flag and no address bar, so here a
// save always arrives.

export const SAVE_TIME = 450

export async function saveSetting() {
  await new Promise((resolve) => setTimeout(resolve, SAVE_TIME))
}
