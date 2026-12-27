# Media fixtures

`missing-audio.m4a`, `missing-video.mp4` and `../avatars/missing.png` hold one line of
text on purpose. The error-state demos (Audio Player, Video Player, Avatar fallback)
point at them: a file that isn't media fails to decode and shows the component's error
state, where a real 404 would also print a failed request in the console.

`landing/` holds the photographs of the landing page blocks (`landing-02`, `landing-03`),
generated for them with GPT Image 2. The people and places in them are not real. The
registry build points a published block's `/media/` paths at the website, so an installed
page shows them until the project replaces them with its own.

`saas/` holds the pictures of the `saas-01` block, made the same way: a still life for each
video, the covers of its documents and the files in Assets. `logo.svg` is drawn by hand, and
`pattern`, `homepage` and `hero` were generated from it.
