import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as Keychain from "react-native-keychain";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

const secureStorage = {
  async getItem(name: string) {
    const credentials = await Keychain.getGenericPassword({ service: name });
    return credentials ? credentials.password : null;
  },
  async setItem(name: string, value: string) {
    await Keychain.setGenericPassword("supabase", value, {
      service: name,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  },
  async removeItem(name: string) {
    await Keychain.resetGenericPassword({ service: name });
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: secureStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});