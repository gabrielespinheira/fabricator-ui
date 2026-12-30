# Native font assets

## Inter 4.1

The native renderers bundle the unmodified Inter variable fonts from the
[official Inter 4.1 release](https://github.com/rsms/inter/releases/tag/v4.1).
The web renderer uses Inter through Next's font loader. The upright font is
879,708 bytes and the italic font is 910,252 bytes before application packaging.

Keep `LICENSE.txt` with every redistributed copy. These assets are licensed
under the SIL Open Font License 1.1, separately from Fabricator UI's MIT code.

## Geist Mono

Code rendering uses the same family as the web font loader. These unmodified
upright and italic variable fonts come from [Google Fonts snapshot
121c8e30e20960139d24d1e93f350745205dd680](https://github.com/google/fonts/tree/121c8e30e20960139d24d1e93f350745205dd680/ofl/geistmono).
Keep `GeistMono-OFL.txt` with both fonts. They are optional native document/code
resources and are not installed as system fonts.

| File                         | Bytes   | SHA-256                                                          |
| ---------------------------- | ------- | ---------------------------------------------------------------- |
| GeistMonoVariable.ttf        | 171,948 | d00e590b8eb3a59acc329b2d044fd143ae935090b7da33199ebee27cc7de8196 |
| GeistMonoVariable-Italic.ttf | 182,656 | 70c15be47d55f637197f7e38570dbca16b35777ea647dc3598f61bf3961d2b0d |

## Geist Mono Code

`code/` holds the font every block of code draws in, on the website and in the
packages. `scripts/build-code-font.py` builds it from the two files above: it
moves the ligatures from the optional set `ss11` to `calt`, which text engines
apply by default, keeps Latin and box drawing, and renames the family. Browsers
load the variable files. React Native embeds the static cuts. The outlines are
Geist Mono's, so `GeistMono-OFL.txt` covers them too.

Run the script again when a source file changes, and copy the new sizes and
hashes here: `code-font.test.ts` compares them.

| File                           | Bytes  | SHA-256                                                          |
| ------------------------------ | ------ | ---------------------------------------------------------------- |
| GeistMonoCode-Bold.ttf         | 38,984 | a79c5ef09c2f1366ebad21ebeebbc942bdb0c5b984b7e7c5e25d2f3074c272a6 |
| GeistMonoCode-Italic.woff2     | 35,240 | 13226e249dd523269fac6ad048c2ee1c951417f9b81fab1c5be1cae1c49f1d2d |
| GeistMonoCode-Medium.ttf       | 39,168 | 31ab9d428c804619bba8f44f0a22346f676c81d558e40bcfa39024e60794ff17 |
| GeistMonoCode-MediumItalic.ttf | 40,300 | 0ddfbd1fcd711941dc3ef3ca72f0eb066e6f86424b07d7ba06742ebd3c67b68a |
| GeistMonoCode.woff2            | 32,600 | 0867caa4cdea635eaca8732294538307251f1f3ad1004791996321d25e59c952 |

## Shantell Sans Sketch

`hand/` holds the handwriting of a hand-drawn Canvas
(`createWhiteboardKit({ look: "sketch" })`), on the website and in the packages.
`scripts/build-hand-font.py` builds it from Shantell Sans, by Shantell Martin and
Arrow Type, at [Google Fonts snapshot
8b4437f3c0cb803ab2d1a36c7fcebadee3b1a5d4](https://github.com/google/fonts/tree/8b4437f3c0cb803ab2d1a36c7fcebadee3b1a5d4/ofl/shantellsans):
`ShantellSans[BNCE,INFM,SPAC,wght].ttf`, SHA-256
`d98a7913853f78d71aa0b86daf66b5eddb5a3266c07bfd51ef70632b88c41084`. It isn't
copied here, because it's 1.3 MB and only the build reads it. The build fixes the
informal axis at its most handwritten, keeps Latin, and renames the family.
Browsers load the variable file; React Native takes the static cuts. Keep
`ShantellSans-OFL.txt` with every copy: SIL Open Font License 1.1, no reserved
name.

`hand-font.test.ts` compares these sizes and hashes with the files.

| File                            | Bytes  | SHA-256                                                          |
| ------------------------------- | ------ | ---------------------------------------------------------------- |
| ShantellSansSketch-Regular.ttf  | 70,068 | 056c86ff405f04a04f709d14130215b78392751eadde44bc82a3fae3a7dab03d |
| ShantellSansSketch-SemiBold.ttf | 70,132 | 26a0ae6aaba06cb120d3757a97f3f61aca2d42784c13956c498f5670da262ea6 |
| ShantellSansSketch.woff2        | 60,060 | 1618866b955429e786a321b85e5da6010f01d331fd4762cd0ab7af3438dd47fc |
