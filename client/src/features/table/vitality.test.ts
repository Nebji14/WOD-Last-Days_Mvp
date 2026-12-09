import { describe, expect, it } from "vitest";

import { vitalityOf } from "./vitality";

describe("vitalityOf", () => {
  it("suit la piste, de l'indemne à la mort", () => {
    expect(vitalityOf("", 7)).toBe("unhurt");
    expect(vitalityOf("/", 7)).toBe("grazed");
    expect(vitalityOf("X//", 7)).toBe("grazed");
    expect(vitalityOf("X///", 7)).toBe("grazed");
    expect(vitalityOf("X////", 7)).toBe("wounded");
    expect(vitalityOf("XX////", 7)).toBe("critical");
    expect(vitalityOf("XX/////", 7)).toBe("down");
    expect(vitalityOf("*******", 7)).toBe("dead");
  });
});
