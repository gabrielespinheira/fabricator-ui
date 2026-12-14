import { describe, expect, it } from "vitest"

import {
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
} from "./phone-model"

const country = (code: string) => {
  const found = getPhoneCountry(code)
  if (!found) throw new Error(`No country ${code}`)
  return found
}

describe("phone countries", () => {
  it("has one entry per country, each with a dial code and a pattern", () => {
    const codes = PHONE_COUNTRIES.map(({ code }) => code)
    expect(new Set(codes).size).toBe(codes.length)
    expect(codes.length).toBeGreaterThanOrEqual(50)
    for (const entry of PHONE_COUNTRIES) {
      expect(entry.code).toMatch(/^[A-Z]{2}$/)
      expect(entry.dial).toMatch(/^\d{1,4}$/)
      expect(entry.pattern).toMatch(/#/)
      // The example fits its own pattern and its own lengths.
      expect(checkPhoneNumber(toPhoneNumber(entry, entry.example))).toBeNull()
    }
  })

  it("finds a country by its code, in any case", () => {
    expect(getPhoneCountry("pt")?.dial).toBe("351")
    expect(getPhoneCountry("XX")).toBeUndefined()
  })

  it("draws a flag from the region code", () => {
    expect(getPhoneFlag("PT")).toBe("🇵🇹")
    expect(getPhoneFlag("us")).toBe("🇺🇸")
    expect(getPhoneFlag("")).toBe("")
  })
})

describe("phone formatting as people type", () => {
  it("fills the pattern only as far as the digits go", () => {
    expect(formatPhoneDigits("", "(###) ###-####")).toBe("")
    expect(formatPhoneDigits("4", "(###) ###-####")).toBe("(4")
    expect(formatPhoneDigits("415", "(###) ###-####")).toBe("(415")
    expect(formatPhoneDigits("4155", "(###) ###-####")).toBe("(415) 5")
    expect(formatPhoneDigits("4155550132", "(###) ###-####")).toBe(
      "(415) 555-0132"
    )
  })

  it("keeps digits past the pattern instead of dropping them", () => {
    expect(formatPhoneDigits("91234567890", "### ### ###")).toBe(
      "912 345 67890"
    )
  })

  it("formats each common country its own way", () => {
    const cases: [string, string, string][] = [
      ["US", "4155550132", "(415) 555-0132"],
      ["GB", "7400123456", "7400 123456"],
      ["PT", "912345678", "912 345 678"],
      ["BR", "11912345678", "(11) 91234-5678"],
      ["FR", "612345678", "6 12 34 56 78"],
      ["DE", "15123456789", "1512 3456789"],
      ["ES", "612345678", "612 34 56 78"],
      ["IN", "9876543210", "98765 43210"],
      ["JP", "9012345678", "90-1234-5678"],
      ["AU", "412345678", "412 345 678"],
    ]
    for (const [code, digits, text] of cases)
      expect(formatPhoneDigits(digits, country(code).pattern), code).toBe(text)
  })

  it("puts the caret back after the same digit", () => {
    // "(415) 555-0132" with the caret after the fourth digit, "5".
    expect(getPhoneCaret("(415) 555-0132", 4)).toBe(7)
    expect(getPhoneCaret("(415) 555-0132", 0)).toBe(0)
    expect(getPhoneCaret("(415) 555-0132", 10)).toBe(14)
  })
})

describe("deleting in a formatted number", () => {
  it("deletes the digit before a separator instead of the separator", () => {
    // "(415) 555-|0132": Backspace takes the 5 before the dash.
    expect(removePhoneDigit("(415) 555-0132", 10)).toEqual({
      text: "(415) 55-0132",
      caretDigits: 5,
    })
    expect(removePhoneDigit("(415) 5", 6)).toEqual({
      text: "(41) 5",
      caretDigits: 2,
    })
  })

  it("leaves a plain Backspace to the field", () => {
    expect(removePhoneDigit("(415) 555-0132", 9)).toBeNull()
    expect(removePhoneDigit("(415)", 0)).toBeNull()
    expect(removePhoneDigit("(", 1)).toBeNull()
  })
})

describe("phone input", () => {
  it("formats what is typed for the chosen country", () => {
    expect(readPhoneInput("4155550132", country("US"))).toEqual({
      country: country("US"),
      digits: "4155550132",
      text: "(415) 555-0132",
    })
  })

  it("drops a home trunk prefix", () => {
    expect(readPhoneInput("07400 123456", country("GB")).digits).toBe(
      "7400123456"
    )
  })

  it("switches country when a dial code is typed or pasted", () => {
    const typed = readPhoneInput("+351 912345678", country("US"))
    expect(typed.country?.code).toBe("PT")
    expect(typed.digits).toBe("912345678")
    expect(typed.text).toBe("912 345 678")
  })

  it("prefers the main country of a shared dial code", () => {
    expect(readPhoneInput("+14155550132", null).country?.code).toBe("US")
    expect(readPhoneInput("+447400123456", null).country?.code).toBe("GB")
  })

  it("groups a number from a country it doesn't know", () => {
    const unknown = readPhoneInput("+999 1234567", null)
    expect(unknown.country).toBeNull()
    expect(unknown.digits).toBe("9991234567")
    expect(unknown.text).toBe("+999 123 456 7")
  })

  it("stops at the longest number a country takes", () => {
    expect(readPhoneInput("41555501329999", country("US")).digits).toBe(
      "4155550132"
    )
  })
})

describe("stored phone numbers", () => {
  it("are E.164: a plus, the dial code and the national digits", () => {
    expect(toPhoneNumber(country("PT"), "912345678")).toBe("+351912345678")
    expect(toPhoneNumber(country("GB"), "07400123456")).toBe("+447400123456")
    expect(toPhoneNumber(country("US"), "")).toBeNull()
    expect(toPhoneNumber(null, "9991234567")).toBe("+9991234567")
  })

  it("read back into a country and its digits", () => {
    expect(readPhoneNumber("+351912345678")).toEqual({
      country: country("PT"),
      digits: "912345678",
    })
    expect(readPhoneNumber("+1 (415) 555-0132")?.digits).toBe("4155550132")
    expect(readPhoneNumber("")).toBeNull()
    expect(readPhoneNumber(42)).toBeNull()
  })

  it("reads a number without a dial code in the default country", () => {
    expect(readPhoneNumber("(415) 555-0132", "US")).toEqual({
      country: country("US"),
      digits: "4155550132",
    })
  })

  it("read with or without the dial code", () => {
    expect(formatPhoneNumber("+351912345678")).toBe("+351 912 345 678")
    expect(formatPhoneNumber("+14155550132")).toBe("+1 (415) 555-0132")
    expect(formatPhoneNumber("+351912345678", { display: "national" })).toBe(
      "912 345 678"
    )
    expect(formatPhoneNumber("+9991234567")).toBe("+999 123 456 7")
    // Text that isn't a number stays as it was saved.
    expect(formatPhoneNumber("ask reception")).toBe("ask reception")
  })

  it("says when a number is too short or too long", () => {
    expect(checkPhoneNumber("+351912345678")).toBeNull()
    expect(checkPhoneNumber("+35191234")).toBe(
      "A Portugal number has 9 digits."
    )
    expect(checkPhoneNumber("+1415555013299")).toBe(
      "A United States number has 10 digits."
    )
    expect(checkPhoneNumber("+12")).toBe("Enter a phone number.")
    expect(checkPhoneNumber("+9991234567")).toBeNull()
    expect(checkPhoneNumber("call me")).toBe("Enter a phone number.")
  })
})

describe("a phone field", () => {
  it("opens on the saved number's country, formatted", () => {
    expect(readPhoneField("+351912345678", "US")).toEqual({
      country: country("PT"),
      text: "912 345 678",
    })
  })

  it("opens empty on the default country", () => {
    expect(readPhoneField(null, "PT")).toEqual({
      country: country("PT"),
      text: "",
    })
    expect(readPhoneField(undefined, "nowhere").country).toBe(
      PHONE_COUNTRIES[0]
    )
  })

  it("keeps a number from a country it doesn't know whole", () => {
    expect(readPhoneField("+9991234567", "US")).toEqual({
      country: null,
      text: "+999 123 456 7",
    })
  })

  it("shows saved text that isn't a number as it was", () => {
    expect(readPhoneField("ask reception", "US")).toEqual({
      country: country("US"),
      text: "ask reception",
    })
  })
})
