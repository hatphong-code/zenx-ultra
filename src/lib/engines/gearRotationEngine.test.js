import { describe, expect, it } from "vitest";
import { computeGearRotationAdvisor } from "./gearEngine";

describe("gear rotation advisor", () => {
  it("excludes a worn shoe from primary race recommendation", () => {
    const result = computeGearRotationAdvisor({
      race:{ id:"r1", structure:{ technicalityIndex:8 } },
      shoes:[
        { id:"worn", brand:"A", model:"Old", lifecycle:{ totalKm:680, targetLifespanKm:700 }, terrainProfile:{ trailTechnical:95 } },
        { id:"fresh", brand:"B", model:"New", lifecycle:{ totalKm:100, targetLifespanKm:700 }, terrainProfile:{ trailTechnical:80 } },
      ],
    });
    expect(result.primaryShoe.id).toBe("fresh");
    expect(result.replacementIntents.map(item => item.id)).toContain("worn");
  });

  it("computes TCO only when purchase price exists", () => {
    const result = computeGearRotationAdvisor({ shoes:[
      { id:"priced", purchase:{ price:200 }, lifecycle:{ totalKm:100, targetLifespanKm:700 } },
      { id:"unknown", lifecycle:{ totalKm:100, targetLifespanKm:700 } },
    ] });
    expect(result.shoeRankings.find(item => item.id === "priced").costPerKm).toBe(2);
    expect(result.shoeRankings.find(item => item.id === "unknown").costPerKm).toBeNull();
  });
});
