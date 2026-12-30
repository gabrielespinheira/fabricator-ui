// Phone numbers: a country's dial code and the way its people write a number,
// for formatting as people type, and E.164 ("+351912345678") for storing. The
// table covers the countries people pick most; any other number still works
// from its dial code, grouped in threes.

type PhoneCountry = {
  /** ISO 3166-1 alpha-2. */
  code: string
  name: string
  /** The country calling code, digits only. */
  dial: string
  /** A national number as people write it, one # per digit. */
  pattern: string
  /** A number that fits, digits only, for placeholders and tests. */
  example: string
  /** What is dialled at home before the number and dropped abroad. */
  trunk?: string
  /** The shortest and longest national numbers; the pattern's length otherwise. */
  min?: number
  max?: number
}

// For a dial code shared by several countries, the first one is the main one:
// a number read back from E.164 alone belongs to it.
const PHONE_COUNTRIES: readonly PhoneCountry[] = [
  {
    code: "US",
    name: "United States",
    dial: "1",
    pattern: "(###) ###-####",
    example: "2015550123",
  },
  {
    code: "CA",
    name: "Canada",
    dial: "1",
    pattern: "(###) ###-####",
    example: "4165550123",
  },
  {
    code: "GB",
    name: "United Kingdom",
    dial: "44",
    pattern: "#### ######",
    example: "7400123456",
    trunk: "0",
    min: 9,
  },
  {
    code: "IE",
    name: "Ireland",
    dial: "353",
    pattern: "## ### ####",
    example: "851234567",
    trunk: "0",
    min: 7,
  },
  {
    code: "PT",
    name: "Portugal",
    dial: "351",
    pattern: "### ### ###",
    example: "912345678",
  },
  {
    code: "ES",
    name: "Spain",
    dial: "34",
    pattern: "### ## ## ##",
    example: "612345678",
  },
  {
    code: "FR",
    name: "France",
    dial: "33",
    pattern: "# ## ## ## ##",
    example: "612345678",
    trunk: "0",
  },
  {
    code: "DE",
    name: "Germany",
    dial: "49",
    pattern: "#### #######",
    example: "15123456789",
    trunk: "0",
    min: 6,
  },
  {
    code: "IT",
    name: "Italy",
    dial: "39",
    pattern: "### ### ####",
    example: "3123456789",
    min: 6,
    max: 11,
  },
  {
    code: "NL",
    name: "Netherlands",
    dial: "31",
    pattern: "# ########",
    example: "612345678",
    trunk: "0",
  },
  {
    code: "BE",
    name: "Belgium",
    dial: "32",
    pattern: "### ## ## ##",
    example: "470123456",
    trunk: "0",
    min: 8,
  },
  {
    code: "LU",
    name: "Luxembourg",
    dial: "352",
    pattern: "### ### ###",
    example: "628123456",
    min: 6,
  },
  {
    code: "CH",
    name: "Switzerland",
    dial: "41",
    pattern: "## ### ## ##",
    example: "781234567",
    trunk: "0",
  },
  {
    code: "AT",
    name: "Austria",
    dial: "43",
    pattern: "### #######",
    example: "6641234567",
    trunk: "0",
    min: 7,
    max: 13,
  },
  {
    code: "DK",
    name: "Denmark",
    dial: "45",
    pattern: "## ## ## ##",
    example: "32123456",
  },
  {
    code: "SE",
    name: "Sweden",
    dial: "46",
    pattern: "##-### ## ##",
    example: "701234567",
    trunk: "0",
    min: 7,
  },
  {
    code: "NO",
    name: "Norway",
    dial: "47",
    pattern: "### ## ###",
    example: "40612345",
  },
  {
    code: "FI",
    name: "Finland",
    dial: "358",
    pattern: "## ### ####",
    example: "412345678",
    trunk: "0",
    min: 6,
    max: 10,
  },
  {
    code: "IS",
    name: "Iceland",
    dial: "354",
    pattern: "### ####",
    example: "6111234",
  },
  {
    code: "PL",
    name: "Poland",
    dial: "48",
    pattern: "### ### ###",
    example: "512345678",
  },
  {
    code: "CZ",
    name: "Czechia",
    dial: "420",
    pattern: "### ### ###",
    example: "601123456",
  },
  {
    code: "SK",
    name: "Slovakia",
    dial: "421",
    pattern: "### ### ###",
    example: "912123456",
    trunk: "0",
  },
  {
    code: "HU",
    name: "Hungary",
    dial: "36",
    pattern: "## ### ####",
    example: "201234567",
    trunk: "06",
    min: 8,
  },
  {
    code: "RO",
    name: "Romania",
    dial: "40",
    pattern: "### ### ###",
    example: "712034567",
    trunk: "0",
  },
  {
    code: "BG",
    name: "Bulgaria",
    dial: "359",
    pattern: "## ### ####",
    example: "871234567",
    trunk: "0",
    min: 8,
  },
  {
    code: "GR",
    name: "Greece",
    dial: "30",
    pattern: "### ### ####",
    example: "6912345678",
  },
  {
    code: "TR",
    name: "Türkiye",
    dial: "90",
    pattern: "(###) ### ## ##",
    example: "5012345678",
    trunk: "0",
  },
  {
    code: "UA",
    name: "Ukraine",
    dial: "380",
    pattern: "## ### ## ##",
    example: "501234567",
    trunk: "0",
  },
  {
    code: "RU",
    name: "Russia",
    dial: "7",
    pattern: "(###) ###-##-##",
    example: "9123456789",
  },
  {
    code: "KZ",
    name: "Kazakhstan",
    dial: "7",
    pattern: "(###) ###-##-##",
    example: "7710009998",
  },
  {
    code: "IL",
    name: "Israel",
    dial: "972",
    pattern: "##-###-####",
    example: "502345678",
    trunk: "0",
    min: 8,
  },
  {
    code: "AE",
    name: "United Arab Emirates",
    dial: "971",
    pattern: "## ### ####",
    example: "501234567",
    trunk: "0",
    min: 8,
  },
  {
    code: "SA",
    name: "Saudi Arabia",
    dial: "966",
    pattern: "## ### ####",
    example: "512345678",
    trunk: "0",
    min: 8,
  },
  {
    code: "QA",
    name: "Qatar",
    dial: "974",
    pattern: "#### ####",
    example: "33123456",
  },
  {
    code: "EG",
    name: "Egypt",
    dial: "20",
    pattern: "### ### ####",
    example: "1001234567",
    trunk: "0",
    min: 8,
  },
  {
    code: "MA",
    name: "Morocco",
    dial: "212",
    pattern: "###-######",
    example: "650123456",
    trunk: "0",
  },
  {
    code: "NG",
    name: "Nigeria",
    dial: "234",
    pattern: "### ### ####",
    example: "8021234567",
    trunk: "0",
    min: 8,
  },
  {
    code: "KE",
    name: "Kenya",
    dial: "254",
    pattern: "### ######",
    example: "712123456",
    trunk: "0",
  },
  {
    code: "ZA",
    name: "South Africa",
    dial: "27",
    pattern: "## ### ####",
    example: "711234567",
    trunk: "0",
  },
  {
    code: "IN",
    name: "India",
    dial: "91",
    pattern: "##### #####",
    example: "9876543210",
    trunk: "0",
  },
  {
    code: "PK",
    name: "Pakistan",
    dial: "92",
    pattern: "### #######",
    example: "3012345678",
    trunk: "0",
    min: 9,
  },
  {
    code: "BD",
    name: "Bangladesh",
    dial: "880",
    pattern: "####-######",
    example: "1812345678",
    trunk: "0",
  },
  {
    code: "CN",
    name: "China",
    dial: "86",
    pattern: "### #### ####",
    example: "13123456789",
    trunk: "0",
    min: 10,
  },
  {
    code: "HK",
    name: "Hong Kong",
    dial: "852",
    pattern: "#### ####",
    example: "51234567",
  },
  {
    code: "TW",
    name: "Taiwan",
    dial: "886",
    pattern: "### ### ###",
    example: "912345678",
    trunk: "0",
    min: 8,
  },
  {
    code: "JP",
    name: "Japan",
    dial: "81",
    pattern: "##-####-####",
    example: "9012345678",
    trunk: "0",
    min: 9,
  },
  {
    code: "KR",
    name: "South Korea",
    dial: "82",
    pattern: "##-####-####",
    example: "1012345678",
    trunk: "0",
    min: 9,
  },
  {
    code: "SG",
    name: "Singapore",
    dial: "65",
    pattern: "#### ####",
    example: "81234567",
  },
  {
    code: "MY",
    name: "Malaysia",
    dial: "60",
    pattern: "##-### ####",
    example: "123456789",
    trunk: "0",
    min: 9,
    max: 10,
  },
  {
    code: "TH",
    name: "Thailand",
    dial: "66",
    pattern: "## ### ####",
    example: "812345678",
    trunk: "0",
    min: 8,
  },
  {
    code: "VN",
    name: "Vietnam",
    dial: "84",
    pattern: "## ### ## ##",
    example: "912345678",
    trunk: "0",
    max: 10,
  },
  {
    code: "PH",
    name: "Philippines",
    dial: "63",
    pattern: "### ### ####",
    example: "9051234567",
    trunk: "0",
    min: 8,
  },
  {
    code: "ID",
    name: "Indonesia",
    dial: "62",
    pattern: "###-####-####",
    example: "81234567890",
    trunk: "0",
    min: 9,
    max: 12,
  },
  {
    code: "AU",
    name: "Australia",
    dial: "61",
    pattern: "### ### ###",
    example: "412345678",
    trunk: "0",
  },
  {
    code: "NZ",
    name: "New Zealand",
    dial: "64",
    pattern: "## ### ####",
    example: "211234567",
    trunk: "0",
    min: 8,
    max: 10,
  },
  {
    code: "MX",
    name: "Mexico",
    dial: "52",
    pattern: "## #### ####",
    example: "2221234567",
  },
  {
    code: "BR",
    name: "Brazil",
    dial: "55",
    pattern: "(##) #####-####",
    example: "11912345678",
    trunk: "0",
    min: 10,
  },
  {
    code: "AR",
    name: "Argentina",
    dial: "54",
    pattern: "## ####-####",
    example: "1123456789",
    trunk: "0",
    max: 11,
  },
  {
    code: "CL",
    name: "Chile",
    dial: "56",
    pattern: "# #### ####",
    example: "221234567",
  },
  {
    code: "CO",
    name: "Colombia",
    dial: "57",
    pattern: "### #######",
    example: "3211234567",
  },
  {
    code: "PE",
    name: "Peru",
    dial: "51",
    pattern: "### ### ###",
    example: "912345678",
    min: 8,
  },
  {
    code: "UY",
    name: "Uruguay",
    dial: "598",
    pattern: "## ### ###",
    example: "94231234",
  },
  {
    code: "VE",
    name: "Venezuela",
    dial: "58",
    pattern: "###-#######",
    example: "4121234567",
    trunk: "0",
  },
]

/** E.164 allows 15 digits after the plus. */
const MAX_DIGITS = 15
const MIN_DIGITS = 4

const byCode = new Map(PHONE_COUNTRIES.map((entry) => [entry.code, entry]))
const byDial = new Map<string, PhoneCountry>()
for (const entry of PHONE_COUNTRIES)
  if (!byDial.has(entry.dial)) byDial.set(entry.dial, entry)

function getPhoneCountry(code: string | undefined) {
  return code ? byCode.get(code.toUpperCase()) : undefined
}

/** The flag emoji of a region code: two regional indicator letters. */
function getPhoneFlag(code: string) {
  if (!/^[a-z]{2}$/i.test(code)) return ""
  return String.fromCodePoint(
    ...Array.from(code.toUpperCase()).map(
      (letter) => 0x1f1a5 + letter.charCodeAt(0)
    )
  )
}

const onlyDigits = (text: string) => text.replace(/\D/g, "")

function countDigits(pattern: string) {
  return pattern.split("#").length - 1
}

function getLengths(country: PhoneCountry) {
  const length = countDigits(country.pattern)
  return { min: country.min ?? length, max: country.max ?? length }
}

/**
 * Digits laid into a pattern as far as they go: a separator shows once a
 * digit follows it. Digits past the pattern follow it as they are.
 */
function formatPhoneDigits(digits: string, pattern: string) {
  let text = ""
  let next = 0
  for (const char of pattern) {
    if (next >= digits.length) break
    if (char === "#") text += digits[next++]
    else text += char
  }
  return text + digits.slice(next)
}

/** Groups of three, for a number from a country the table doesn't know. */
function groupDigits(digits: string) {
  return digits.replace(/(\d{3})(?=\d)/g, "$1 ")
}

/** Where the caret goes in formatted text: after its nth digit. */
function getPhoneCaret(text: string, digitCount: number) {
  if (digitCount <= 0) return 0
  let seen = 0
  for (let index = 0; index < text.length; index++) {
    if (/\d/.test(text[index] ?? "")) seen++
    if (seen === digitCount) return index + 1
  }
  return text.length
}

/**
 * Backspace right after a separator: the separator would come straight back
 * when the number is formatted again, so the digit before it goes instead.
 * Null when the character before the caret is a digit, for the field to
 * delete as usual.
 */
function removePhoneDigit(text: string, caret: number) {
  if (caret <= 0 || /\d/.test(text[caret - 1] ?? "")) return null
  let index = caret - 1
  while (index >= 0 && !/\d/.test(text[index] ?? "")) index--
  if (index < 0) return null
  return {
    text: text.slice(0, index) + text.slice(index + 1),
    caretDigits: onlyDigits(text.slice(0, index)).length,
  }
}

/** A country from the start of an international number, longest code first. */
function splitDialCode(digits: string) {
  for (let length = 4; length > 0; length--) {
    const country = byDial.get(digits.slice(0, length))
    if (country) return { country, digits: digits.slice(length) }
  }
  return { country: null, digits }
}

function dropTrunk(country: PhoneCountry, digits: string) {
  return country.trunk && digits.startsWith(country.trunk)
    ? digits.slice(country.trunk.length)
    : digits
}

type PhoneInput = {
  country: PhoneCountry | null
  /** The national digits, or every digit for a country the table lacks. */
  digits: string
  /** What the field shows. */
  text: string
}

/**
 * What a phone field holds after a keystroke or a paste. A number typed with
 * its dial code picks the country; one without it is the chosen country's.
 */
function readPhoneInput(
  text: string,
  country: PhoneCountry | null
): PhoneInput {
  const isInternational = text.trim().startsWith("+")
  const typed = onlyDigits(text)
  const split = isInternational
    ? splitDialCode(typed)
    : { country, digits: typed }
  if (!split.country) {
    const digits = typed.slice(0, MAX_DIGITS)
    return {
      country: null,
      digits,
      text: digits ? `+${groupDigits(digits)}` : "",
    }
  }
  const digits = dropTrunk(split.country, split.digits).slice(
    0,
    getLengths(split.country).max
  )
  return {
    country: split.country,
    digits,
    text: formatPhoneDigits(digits, split.country.pattern),
  }
}

/** E.164 of a country's national number, or null when there is none. */
function toPhoneNumber(country: PhoneCountry | null, national: string) {
  const digits = onlyDigits(national)
  if (!country) return digits ? `+${digits}` : null
  const own = dropTrunk(country, digits)
  return own ? `+${country.dial}${own}` : null
}

/**
 * A stored number as a country and its national digits. One saved without a
 * dial code belongs to the default country, if there is one.
 */
function readPhoneNumber(
  value: unknown,
  defaultCountry?: string
): { country: PhoneCountry | null; digits: string } | null {
  if (typeof value !== "string") return null
  const digits = onlyDigits(value)
  if (!digits) return null
  if (value.trim().startsWith("+")) return splitDialCode(digits)
  const country = getPhoneCountry(defaultCountry)
  return country ? { country, digits: dropTrunk(country, digits) } : null
}

/** What a phone field opens on: the saved number's country and its text. */
function readPhoneField(
  value: unknown,
  defaultCountry?: string
): { country: PhoneCountry | null; text: string } {
  const number = readPhoneNumber(value, defaultCountry)
  if (!number)
    return {
      country: getPhoneCountry(defaultCountry) ?? PHONE_COUNTRIES[0] ?? null,
      text: typeof value === "string" ? value : "",
    }
  if (!number.country)
    return {
      country: null,
      text: readPhoneInput(`+${number.digits}`, null).text,
    }
  return {
    country: number.country,
    text: formatPhoneDigits(number.digits, number.country.pattern),
  }
}

/** A number as people read it, with its dial code unless `national`. */
function formatPhoneNumber(
  value: unknown,
  {
    display = "international",
    defaultCountry,
  }: { display?: "international" | "national"; defaultCountry?: string } = {}
) {
  const number = readPhoneNumber(value, defaultCountry)
  if (!number) return typeof value === "string" ? value : ""
  if (!number.country) return `+${groupDigits(number.digits)}`
  const national = formatPhoneDigits(number.digits, number.country.pattern)
  return display === "national"
    ? national
    : `+${number.country.dial} ${national}`
}

const PHONE_MESSAGES = {
  invalidPhone: "Enter a phone number.",
  phoneLength: (country: string, min: number, max: number) =>
    `A ${country} number has ${min === max ? min : `${min} to ${max}`} digits.`,
}

/** Why a number can't be kept, or null when it can. */
function checkPhoneNumber(
  value: unknown,
  {
    invalidPhone: invalid,
    phoneLength,
  }: {
    invalidPhone: string
    phoneLength(country: string, min: number, max: number): string
  } = PHONE_MESSAGES
) {
  if (typeof value !== "string") return invalid
  // Older values typed as text, with no dial code, keep their looser rule.
  if (!value.trim().startsWith("+"))
    return /^[\d\s().-]{4,}$/.test(value.trim()) ? null : invalid
  if (/[^\d\s().+-]/.test(value)) return invalid
  const total = onlyDigits(value).length
  if (total < MIN_DIGITS || total > MAX_DIGITS) return invalid
  const number = readPhoneNumber(value)
  if (!number?.country) return null
  const { min, max } = getLengths(number.country)
  const length = number.digits.length
  if (length >= min && length <= max) return null
  return phoneLength(number.country.name, min, max)
}

export {
  checkPhoneNumber,
  formatPhoneDigits,
  formatPhoneNumber,
  getPhoneCaret,
  getPhoneCountry,
  getPhoneFlag,
  PHONE_COUNTRIES,
  readPhoneField,
  readPhoneInput,
  readPhoneNumber,
  removePhoneDigit,
  toPhoneNumber,
  type PhoneCountry,
  type PhoneInput,
}
