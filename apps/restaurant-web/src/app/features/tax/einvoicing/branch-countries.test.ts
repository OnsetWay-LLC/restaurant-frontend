import {
  describe,
  expect,
  it,
} from "vitest";

import {
  branchCountries,
  formValues,
  localList,
  localText,
  serverList,
  serverText,
} from "./ein-settings";

const BRANCHES = [
  { id: "cairo", countryCode: "EG" },
  { id: "amman", countryCode: "jo" },
  { id: "giza", countryCode: "EG" },
];

describe("branchCountries", () => {
  it("one branch: its country only", () => {
    expect([...branchCountries(BRANCHES, "cairo", "__all__")]).toEqual(["EG"]);
  });

  it("all branches: every branch country once", () => {
    expect([...branchCountries(BRANCHES, "__all__", "__all__")].sort()).toEqual(["EG", "JO"]);
  });

  it("no branch picked: all the user's branches", () => {
    expect([...branchCountries(BRANCHES, null, "__all__")].sort()).toEqual(["EG", "JO"]);
  });
});

describe("server texts per language", () => {
  it("picks the reader's language, else the English text", () => {
    expect(localText({ ar: "رقم ضريبي" }, "ar", "VAT number")).toBe("رقم ضريبي");
    expect(localText({ ar: "رقم ضريبي" }, "de", "VAT number")).toBe("VAT number");
    expect(localText(null, "ar", "VAT number")).toBe("VAT number");
    expect(localList({ ar: ["أ"] }, "ar-JO", ["a"])).toEqual(["أ"]);
    expect(localList(undefined, "ar", ["a"])).toEqual(["a"]);
  });
});

describe("server default fills an empty field", () => {
  it("default when nothing or empty is saved, saved value otherwise", () => {
    const spec = { key: "intermediary_base_url", label: "Intermediary API base URL", location: "config" as const, type: "string", default: "https://api.example.it" };
    const base = { country_code: "IT", display_name: "Italy", implemented: false, status: "interface_ready", integration_model: "accredited_intermediary", enabled: false, environment: null, config_fields: [spec], credential_fields: [], credentials: [] };

    expect(formValues({ ...base, config: {} }).config.intermediary_base_url).toBe("https://api.example.it");
    expect(formValues({ ...base, config: { intermediary_base_url: "" } }).config.intermediary_base_url).toBe("https://api.example.it");
    expect(formValues({ ...base, config: { intermediary_base_url: "https://mine.it" } }).config.intermediary_base_url).toBe("https://mine.it");
  });
});

describe("server texts from the catalog", () => {
  const en: Record<string, string> = { "JO.fields.a.label": "Taxpayer type", "JO.notes.0": "Implemented." };
  const ar: Record<string, string> = { "JO.fields.a.label": "نوع المكلّف", "JO.notes.0": "مُنفَّذ." };
  const english = (key: string) => en[key];
  const local = (key: string) => ar[key];

  it("translates while the server sends the same English", () => {
    expect(serverText(english, local, "JO.fields.a.label", "Taxpayer type")).toBe("نوع المكلّف");
  });

  it("a changed server text shows as sent", () => {
    expect(serverText(english, local, "JO.fields.a.label", "Taxpayer category")).toBe("Taxpayer category");
  });

  it("lists line by line, unknown lines as sent", () => {
    expect(serverList(english, local, "JO.notes", ["Implemented.", "New line"])).toEqual(["مُنفَّذ.", "New line"]);
  });
});
