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

`video/` holds the clips of the `video-01` block, each with its poster. They were shortened,
and some cropped, from openly licensed originals. The block shows the same credits in each
video's description, so keep them with any clip you reuse.

| Clip                                | Original                                                                     | Licence       |
| ----------------------------------- | ---------------------------------------------------------------------------- | ------------- |
| `llama-drama`, `short-llama`        | Caminandes: Llama Drama, Pablo Vazquez, Beorn Leonard and Francesco Siddi    | CC BY 3.0     |
| `sprite-fright`                     | Sprite Fright, Blender Studio                                                | CC BY 4.0     |
| `tears-of-steel`                    | Tears of Steel, Blender Foundation (mango.blender.org)                       | CC BY 3.0     |
| `big-buck-bunny`                    | Big Buck Bunny, Blender Foundation (peach.blender.org)                       | CC BY 3.0     |
| `sintel` (poster only)              | Sintel, Blender Foundation (durian.blender.org)                              | CC BY 3.0     |
| `pottery-wheel`                     | Savenvalaja, Handicrafts Museum, Turku, Kauko Helavuo                        | CC BY 3.0     |
| `mountain-lion-den`                 | P-62's 4 Kittens at the Den, Santa Monica Mountains National Recreation Area | Public domain |
| `coast-from-orbit`                  | 4K Earth Views, NASA                                                         | Public domain |
| `kittens-crossing`, `short-kittens` | Three orange kittens following their mother, Jeromi Mikhael                  | CC0           |
| `short-falls`                       | Waterfall in Huascarán National Park, CorraleH                               | CC0           |
| `short-stream`                      | Mt Nimrod Scenic Reserve, waterfall on Nimrod Stream, David Nind             | CC0           |
