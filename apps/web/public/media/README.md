# Media fixtures

`missing-audio.m4a`, `missing-video.mp4` and `../avatars/missing.png` hold one line of
text on purpose. The error-state demos (Audio Player, Video Player, Avatar fallback)
point at them: a file that isn't media fails to decode and shows the component's error
state, where a real 404 would also print a failed request in the console.
