import {
  describe,
  expect,
  it,
} from "vitest";

import {
  bookingValues,
  fillMessage,
  telLink,
  whatsappLink,
  whatsappNumber,
} from "./message";

describe("booking confirmation by call / WhatsApp", () => {
  it("fills the guest's details; an empty one drops out with its space; unknown {words} stay", () => {
    const values = { name: "نور", restaurant: "لقمة عيش", time: "8:00 م", code: "119410", table: "" };

    expect(fillMessage("مرحبًا {name}، حجزك في {restaurant} الساعة {time} {table}. الرمز {code}", values)).toBe("مرحبًا نور، حجزك في لقمة عيش الساعة 8:00 م. الرمز 119410");
    expect(fillMessage("Hi {name} {unknown}", { name: "Noor" })).toBe("Hi Noor {unknown}");
  });

  it("the WhatsApp number: digits with the country code; a local 07… gets the branch's", () => {
    expect(whatsappNumber("+962 79 999 9999")).toBe("962799999999");
    expect(whatsappNumber("00962799999999")).toBe("962799999999");
    expect(whatsappNumber("0799999999", "962")).toBe("962799999999");
    expect(whatsappNumber("123")).toBeNull();
    expect(whatsappLink("+962799999999", "أهلًا نور")).toBe(`https://wa.me/962799999999?text=${encodeURIComponent("أهلًا نور")}`);
    expect(telLink("+962 79-999 9999")).toBe("tel:+962799999999");
    expect(telLink("12")).toBeNull();
  });

  it("the booking's values in the message's language", () => {
    const values = bookingValues({ name: "Noor", phone: "+962", partySize: 2, startsAt: "2026-11-25T12:30:00Z", code: "119410", table: null }, "Luqmat Aish", "en", (count) => `${count} people`);

    expect(values).toMatchObject({ name: "Noor", restaurant: "Luqmat Aish", people: "2 people", code: "119410", table: "" });
    expect(values.date).toMatch(/November/);
    expect(values.time).toMatch(/\d/);
  });
});

describe("dropping a field into the text", async () => {
  const { spacedToken } = await import("./message");

  it("a space where a word touches it, never doubled", () => {
    expect(spacedToken("", "{phone}", "مرحبًا")).toBe("{phone} ");
    expect(spacedToken("مرحبًا", "{name}", "،")).toBe(" {name}");
    expect(spacedToken("مرحبًا ", "{name}", " كيف")).toBe("{name}");
    expect(spacedToken("", "{name}", "")).toBe("{name}");
  });
});

describe("fields as on / off buttons, in the person's own words", async () => {
  const { fromDisplay, hasToken, removeToken, toDisplay } = await import("./message");
  const labels = { name: "اسم الضيف", phone: "رقم الضيف", restaurant: "اسم المطعم", date: "اليوم", time: "الساعة", people: "عدد الأشخاص", code: "رمز الحجز", table: "الطاولة" };

  it("removes every copy of a field with the space it leaves", () => {
    expect(removeToken("{name} {name} مرحبًا {name}، أهلًا", "name")).toBe("مرحبًا، أهلًا");
    expect(removeToken("رمز الحجز: {code}\nهل ستحضر؟", "code")).toBe("رمز الحجز:\nهل ستحضر؟");
    expect(hasToken("مرحبًا {name}", "name")).toBe(true);
    expect(hasToken("مرحبًا", "name")).toBe(false);
  });

  it("shows the fields in words and saves the short names back", () => {
    const saved = "مرحبًا {name}، حجزك {date} {unknown}";
    const shown = toDisplay(saved, labels);

    expect(shown).toBe("مرحبًا {اسم الضيف}، حجزك {اليوم} {unknown}");
    expect(fromDisplay(shown, labels)).toBe(saved);
  });
});
