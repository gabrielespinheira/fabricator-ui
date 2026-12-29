// The website's downloadAssistantFile, with the same API, for React Native.
// A browser saves the text as a file; an app has no downloads folder, so the
// share sheet takes it instead, to Files, Mail, Notes or another app. The
// sheet carries the text itself: the file's name titles it.
import { Share } from "react-native"

/** Hands text to the share sheet, named as the file it would be. */
export function downloadAssistantFile(
  name: string,
  _type: string,
  text: string
) {
  // Cancelling the sheet is no error, and there's nothing to report.
  Share.share(
    { title: name, message: text },
    { subject: name, dialogTitle: name }
  ).catch(() => undefined)
}
