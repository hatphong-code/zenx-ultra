import { describe, expect, it } from "vitest";
import { buildRaceDiary, buildRaceDiarySharePayload, prepareRaceDiaryDraft } from "./raceDiaryEngine";

describe("buildRaceDiary", () => {
  it("builds a private, evidence-bound finished diary", () => {
    const diary = buildRaceDiary({
      race:{ id:"r1", name:"Da Lat Ultra", structure:{ distanceKm:55 } },
      outcome:{ status:"completed", officialFinishTime:"08:30:00", notes:"Pacing was steady." },
      learningSummary:{ performanceCalibration:{ finishTimeComparable:true, finishTimeErrorHours:-0.5 } },
    });
    expect(diary.visibility).toBe("private");
    expect(diary.text).toContain("Pacing was steady.");
    expect(diary.evidence).toEqual({ outcome:true, athleteReflection:true, learning:true });
  });

  it("does not invent absent reflections", () => {
    const diary = buildRaceDiary({ race:{ name:"Trail" }, outcome:{ status:"dns", dnsReason:"illness" } });
    expect(diary.reflection).toBeNull();
    expect(diary.text).not.toContain("Reflection:");
  });
});

describe("Race Diary editing and sharing", () => {
  const generated = buildRaceDiary({ race:{id:"r1",name:"Trail"}, outcome:{status:"finished"} });
  it("keeps a saved athlete revision private", () => {
    const draft = prepareRaceDiaryDraft(generated, { title:"My day", text:"My own reflection", revision:2 });
    expect(draft).toMatchObject({ title:"My day", text:"My own reflection", revision:2, visibility:"private" });
  });
  it("builds only an explicit share payload", () => {
    expect(buildRaceDiarySharePayload({title:"Race",text:"Story"})).toEqual({title:"Race",text:"Story"});
    expect(() => buildRaceDiarySharePayload({text:""})).toThrow("race_diary_text_required");
  });
});
