# @fabricator-ui/icons-core

The sources of Fabricator Icons and Emoji, and the tools that check and compile them. It is private: [`icons`](../icons), [`icons-react-native`](../icons-react-native) and [`icons-static`](../icons-static) generate their published files from it.

To draw or change an icon, a brand mark, a file icon or an animation, follow [`CONTRIBUTING.md`](CONTRIBUTING.md). Emoji have [their own guide](src/emoji/README.md).

| Path               | What                                                                    |
| ------------------ | ----------------------------------------------------------------------- |
| `sources/outline/` | Fabricator's own icons                                                  |
| `sources/rounded/` | Redrawn versions of imported icons, by weight                           |
| `sources/lucide/`  | The frozen Lucide import, for reference                                 |
| `sources/brands/`  | Brand marks, and the list of which ship                                 |
| `sources/files/`   | File icon SVGs, compiled from `src/files/`, and the names they match    |
| `sources/emoji/`   | Unicode names, groups and search keywords                               |
| `src/`             | The drawing kits, the animation rigs and the generator the packages use |

Run a tool from the repository's root with `bun run --cwd packages/icons-core <command>`:

| Command                          | Use                                                     |
| -------------------------------- | ------------------------------------------------------- |
| `validate`                       | Check every source                                      |
| `sheet <name>`                   | Draw an icon at several sizes in both themes, to review |
| `brands --measure --only <name>` | Import a brand mark                                     |
| `files --sheet <names>`          | Compile file icons and draw a review sheet              |
| `emoji`                          | Build the emoji gallery                                 |
| `motion:check`                   | Check the animation rigs                                |
| `compare --ref <tag>`            | Compare the frozen import with a Lucide release         |
| `test`                           | Run the unit tests                                      |
