import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

export interface ContactMap {
  [phoneNumber: string]: string;
}

export function fetchMacOSContacts(): ContactMap {
  const manualMapPath = join(process.cwd(), "contacts.json");
  if (existsSync(manualMapPath)) {
    try {
      const data = JSON.parse(readFileSync(manualMapPath, "utf-8"));
      console.log("Using contacts.json mapping file");
      const contactMap: ContactMap = {};
      for (const [phone, name] of Object.entries(data)) {
        contactMap[normalizePhoneNumber(phone)] = name as string;
      }
      return contactMap;
    } catch (e) {
      console.error("Failed to read contacts.json:", e);
    }
  }

  try {
    const contacts = require("node-mac-contacts");
    
    const authStatus = contacts.getAuthStatus();
    console.log(`Contacts auth status: ${authStatus}`);
    
    if (authStatus === "Not Determined") {
      console.log("Requesting contacts access (you may see a popup)...");
      const granted = contacts.requestAccess();
      console.log(`Access granted: ${granted}`);
    } else if (authStatus !== "Authorized") {
      console.log("Please grant contacts access in System Settings > Privacy & Security > Contacts");
      return {};
    }
    
    const allContacts = contacts.getAllContacts();
    console.log(`Raw contacts fetched: ${allContacts.length}`);
    const contactMap: ContactMap = {};

    for (const contact of allContacts) {
      const name = [contact.firstName, contact.lastName]
        .filter(Boolean)
        .join(" ")
        .trim();
      
      if (!name) continue;

      if (contact.phoneNumbers && Array.isArray(contact.phoneNumbers)) {
        for (const phone of contact.phoneNumbers) {
          const phoneValue = typeof phone === "string" ? phone : phone.value;
          if (phoneValue) {
            const normalized = normalizePhoneNumber(phoneValue);
            contactMap[normalized] = name;
          }
        }
      }

      if (contact.emailAddresses && Array.isArray(contact.emailAddresses)) {
        for (const email of contact.emailAddresses) {
          const emailValue = typeof email === "string" ? email : email.value;
          if (emailValue) {
            contactMap[emailValue.toLowerCase()] = name;
          }
        }
      }
    }
    
    console.log(`Built contact map with ${Object.keys(contactMap).length} entries`);

    return contactMap;
  } catch (error) {
    console.log("Could not fetch from Contacts.app:", error instanceof Error ? error.message : error);
    console.log("You can create a contacts.json file instead");
    console.log("Example: { \"+1234567890\": \"John Doe\" }");
    return {};
  }
}

function normalizePhoneNumber(phone: string): string {
  let digitsOnly = phone.replace(/\D/g, "");
  
  if (digitsOnly.startsWith("0") && digitsOnly.length === 10) {
    digitsOnly = "46" + digitsOnly.slice(1);
  }
  
  if (digitsOnly.length >= 10) {
    if (digitsOnly.startsWith("1") && digitsOnly.length === 11) {
      return `+${digitsOnly}`;
    }
    if (!digitsOnly.startsWith("1") && !digitsOnly.startsWith("4") && digitsOnly.length === 10) {
      return `+1${digitsOnly}`;
    }
    return `+${digitsOnly}`;
  }
  
  return phone;
}

export function resolveContactName(
  identifier: string,
  contactMap: ContactMap
): string {
  const lowerIdentifier = identifier.toLowerCase();
  if (contactMap[lowerIdentifier]) {
    return contactMap[lowerIdentifier];
  }

  if (!identifier.startsWith("+") && !identifier.includes("@")) {
    return identifier;
  }

  const normalized = normalizePhoneNumber(identifier);
  
  if (contactMap[normalized]) {
    return contactMap[normalized];
  }

  const withoutPlus = normalized.replace("+", "");
  for (const [phone, name] of Object.entries(contactMap)) {
    const phoneDigits = phone.replace(/\D/g, "");
    if (phoneDigits === withoutPlus || phoneDigits.endsWith(withoutPlus.slice(-10))) {
      return name;
    }
  }

  return identifier;
}
