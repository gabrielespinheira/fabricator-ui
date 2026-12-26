import * as SecureStore from "expo-secure-store"
import { Platform } from "react-native"

const keychain = {
  getItem: SecureStore.getItemAsync,
  setItem: SecureStore.setItemAsync,
  removeItem: SecureStore.deleteItemAsync,
}

const browser = {
  getItem: (key: string) => Promise.resolve(window.localStorage.getItem(key)),
  setItem: (key: string, value: string) =>
    Promise.resolve(window.localStorage.setItem(key, value)),
  removeItem: (key: string) =>
    Promise.resolve(window.localStorage.removeItem(key)),
}

/** The session, in the device's keychain. */
export const authStorage = Platform.OS === "web" ? browser : keychain
