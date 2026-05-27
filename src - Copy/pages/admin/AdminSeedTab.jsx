// AdminSeedTab.jsx
// Runs seed data directly from browser via Firestore client SDK
// Idempotent — uses setDoc merge:true, safe to re-run anytime

import { useState } from "react";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase";

// ─── SEED DATA (mirrors seedRaces.js but uses client SDK) ─────────────────────

const REGIONS = [
  { id: "tay_bac",      name: "Tây Bắc",       nameEn: "Northwest",         order: 1 },
  { id: "bac_trung_bo", name: "Bắc Trung Bộ",  nameEn: "North-Central",     order: 2 },
  { id: "dong_bac",     name: "Đông Bắc",       nameEn: "Northeast",         order: 3 },
  { id: "tay_nguyen",   name: "Tây Nguyên",     nameEn: "Central Highlands", order: 4 },
  { id: "duyen_hai",    name: "Duyên Hải",       nameEn: "Coastal",           order: 5 },
];

const RACE_EVENTS = [
  { id:"vmm",    nameLong:"Vietnam Mountain Marathon",   nameShort:"VMM",    regionId:"tay_bac",      location:"Sa Pa, Lào Cai",          organizer:"Topas Travel / Vietnam Trail Series", orgCode:"vmm",    website:"https://vietnamtrailseries.com/mountain-marathon/",  typicalMonth:9,  difficultyTier:"S",  tags:["technical","mountain","sapa","topas","vts"] },
  { id:"vtm",    nameLong:"Vietnam Trail Marathon",      nameShort:"VTM",    regionId:"tay_bac",      location:"Mộc Châu, Sơn La",         organizer:"Topas Travel",                        orgCode:"vtm",    website:"https://vietnamtrailseries.com/trail-marathon/",     typicalMonth:1,  difficultyTier:"B",  tags:["beginner_friendly","rolling","moc_chau"] },
  { id:"vjm",    nameLong:"Vietnam Jungle Marathon",     nameShort:"VJM",    regionId:"bac_trung_bo", location:"Pù Luông, Thanh Hóa",      organizer:"Topas Travel",                        orgCode:"vjm",    website:"https://vietnamtrailseries.com/jungle-marathon/",    typicalMonth:10, difficultyTier:"A",  tags:["jungle","humidity","mud","pu_luong"] },
  { id:"dut",    nameLong:"Dalat Ultra Trail",           nameShort:"DUT",    regionId:"tay_nguyen",   location:"Đà Lạt, Lâm Đồng",         organizer:"Vietnam MTB Series",                  orgCode:"dut",    website:"https://vietnammtbseries.com/series/dalat-ultra-trail", typicalMonth:3, difficultyTier:"A", tags:["dalat","highland","runnable"] },
  { id:"bidoup", nameLong:"Bidoup Nui Ba Trail",         nameShort:"Bidoup", regionId:"tay_nguyen",   location:"Lâm Đồng",                  organizer:"Nexus Sport Events",                  orgCode:"bidoup", website:null,                                                 typicalMonth:11, difficultyTier:"A",  tags:["bidoup","rainforest","technical"] },
  { id:"hgdm",   nameLong:"Ha Giang Discovery Marathon", nameShort:"HGDM",   regionId:"dong_bac",     location:"Hà Giang",                  organizer:"Unique Adventure",                    orgCode:"hgdm",   website:null,                                                 typicalMonth:4,  difficultyTier:"A",  tags:["ha_giang","karst","rocky"] },
  { id:"ntct",   nameLong:"Nha Trang City Trail",        nameShort:"NTCT",   regionId:"duyen_hai",    location:"Nha Trang, Khánh Hòa",     organizer:"Vietnam MTB Series",                  orgCode:"ntct",   website:null,                                                 typicalMonth:7,  difficultyTier:"B",  tags:["nha_trang","coastal","hot"] },
  { id:"pts",    nameLong:"Prenn Trail Summit",          nameShort:"PTS",    regionId:"tay_nguyen",   location:"Đà Lạt, Lâm Đồng",         organizer:"Unique Events & Media",               orgCode:"prenn",  website:"https://enjoysport.vn/event/prenn-trail-summit",     typicalMonth:12, difficultyTier:"S",  tags:["prenn","expedition","multi_day"] },
  { id:"bys",    nameLong:"Brãh Yàng Trail Summit",      nameShort:"BYS",    regionId:"tay_nguyen",   location:"Di Linh, Lâm Đồng",        organizer:"Unique Events & Media",               orgCode:"bys",    website:null,                                                 typicalMonth:3,  difficultyTier:"S",  tags:["bys","di_linh","technical"] },
];

const DSQ = (id) => ({ itemId: id, penaltyType: "dsq" });

const EDITIONS = [
  { raceId:"vmm", editionId:"vmm_2026", doc:{ displayName:"VMM 2026", announcedDate:"2026-06-01", currentRaceDate:"2026-09-18", status:"announced", postponedFrom:null, notes:null, raceBookVersion:"v1",
    distances:{
      "21k": { distanceKm:21, elevationGain:1200, totalCutoffHrs:7,  terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l"),DSQ("jacket")], recommendedGear:["gaiter","electrolyte"] },
      "42k": { distanceKm:42, elevationGain:2500, totalCutoffHrs:13, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("water_1_5l"),DSQ("emergency_blanket")], recommendedGear:["gaiter","trekking_pole","electrolyte"] },
      "70k": { distanceKm:70, elevationGain:4200, totalCutoffHrs:20, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch")], recommendedGear:["gaiter","trekking_pole","electrolyte","blister_kit"] },
    }
  }},
  { raceId:"vtm", editionId:"vtm_2026", doc:{ displayName:"VTM 2026", announcedDate:"2025-10-01", currentRaceDate:"2026-01-15", status:"completed", postponedFrom:null, notes:null, raceBookVersion:"v2",
    distances:{
      "21k": { distanceKm:21, elevationGain:600,  totalCutoffHrs:5,  terrainType:"moderate", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l")], recommendedGear:["cap","electrolyte"] },
      "42k": { distanceKm:42, elevationGain:1400, totalCutoffHrs:10, terrainType:"moderate", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l"),DSQ("headlamp")], recommendedGear:["cap","electrolyte","anti_chafe"] },
    }
  }},
  { raceId:"vjm", editionId:"vjm_2026", doc:{ displayName:"VJM 2026", announcedDate:"2026-07-01", currentRaceDate:"2026-10-10", status:"announced", postponedFrom:null, notes:null, raceBookVersion:"v1",
    distances:{
      "25k": { distanceKm:25, elevationGain:1300, totalCutoffHrs:8,  terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l"),DSQ("jacket")], recommendedGear:["gaiter","electrolyte"] },
      "42k": { distanceKm:42, elevationGain:2400, totalCutoffHrs:13, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("water_1_5l")], recommendedGear:["gaiter","trekking_pole","electrolyte"] },
      "70k": { distanceKm:70, elevationGain:3800, totalCutoffHrs:18, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition")], recommendedGear:["gaiter","trekking_pole","electrolyte","blister_kit"] },
    }
  }},
  { raceId:"dut", editionId:"dut_2026", doc:{ displayName:"DUT 2026", announcedDate:"2025-12-01", currentRaceDate:"2026-03-20", status:"completed", postponedFrom:null, notes:null, raceBookVersion:"v2",
    distances:{
      "10k": { distanceKm:10, elevationGain:400,  totalCutoffHrs:3,  terrainType:"moderate",  isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l")], recommendedGear:["cap"] },
      "21k": { distanceKm:21, elevationGain:900,  totalCutoffHrs:6,  terrainType:"moderate",  isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l"),DSQ("jacket")], recommendedGear:["cap","electrolyte"] },
      "42k": { distanceKm:42, elevationGain:2100, totalCutoffHrs:12, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("water_1_5l")], recommendedGear:["gaiter","trekking_pole"] },
      "70k": { distanceKm:70, elevationGain:3600, totalCutoffHrs:18, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition")], recommendedGear:["gaiter","trekking_pole","electrolyte"] },
    }
  }},
  { raceId:"bidoup", editionId:"bidoup_2026", doc:{ displayName:"Bidoup 2026", announcedDate:"2026-08-01", currentRaceDate:"2026-11-14", status:"announced", postponedFrom:null, notes:null, raceBookVersion:"v1",
    distances:{
      "25k": { distanceKm:25, elevationGain:1300, totalCutoffHrs:8,  terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l"),DSQ("jacket")], recommendedGear:["gaiter","electrolyte"] },
      "42k": { distanceKm:42, elevationGain:2400, totalCutoffHrs:13, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("water_1_5l")], recommendedGear:["gaiter","trekking_pole","electrolyte","anti_chafe"] },
      "70k": { distanceKm:70, elevationGain:3800, totalCutoffHrs:18, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition")], recommendedGear:["gaiter","trekking_pole","electrolyte","anti_chafe","blister_kit"] },
    }
  }},
  { raceId:"hgdm", editionId:"hgdm_2026", doc:{ displayName:"HGDM 2026", announcedDate:"2026-01-01", currentRaceDate:"2026-04-10", status:"completed", postponedFrom:null, notes:null, raceBookVersion:"v2",
    distances:{
      "10k": { distanceKm:10, elevationGain:500,  totalCutoffHrs:4,  terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l")], recommendedGear:["cap"] },
      "25k": { distanceKm:25, elevationGain:1400, totalCutoffHrs:8,  terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l"),DSQ("jacket")], recommendedGear:["electrolyte","anti_chafe"] },
      "42k": { distanceKm:42, elevationGain:2500, totalCutoffHrs:13, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("water_1_5l"),DSQ("emergency_blanket")], recommendedGear:["gaiter","electrolyte","anti_chafe","blister_kit"] },
    }
  }},
  { raceId:"ntct", editionId:"ntct_2026", doc:{ displayName:"NTCT 2026", announcedDate:"2026-05-01", currentRaceDate:"2026-07-12", status:"announced", postponedFrom:null, notes:null, raceBookVersion:"v1",
    distances:{
      "5k":  { distanceKm:5,  elevationGain:80,   totalCutoffHrs:2,  terrainType:"runnable", isMultiDay:false, mandatoryGear:[DSQ("phone")], recommendedGear:["cap","sunscreen"] },
      "15k": { distanceKm:15, elevationGain:600,  totalCutoffHrs:5,  terrainType:"moderate", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l")], recommendedGear:["cap","sunscreen","electrolyte"] },
      "25k": { distanceKm:25, elevationGain:1200, totalCutoffHrs:8,  terrainType:"moderate", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l")], recommendedGear:["cap","sunscreen","electrolyte","anti_chafe"] },
      "42k": { distanceKm:42, elevationGain:2200, totalCutoffHrs:12, terrainType:"moderate", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("water_1_5l")], recommendedGear:["cap","sunscreen","electrolyte","anti_chafe","blister_kit"] },
    }
  }},
  { raceId:"pts", editionId:"pts_2026", doc:{ displayName:"PTS 2026", announcedDate:"2026-09-01", currentRaceDate:"2026-12-05", status:"announced", postponedFrom:null, notes:"PTS 2025 edition was postponed to Jan 2026 due to weather.", raceBookVersion:"v1",
    distances:{
      "10k":  { distanceKm:10,  elevationGain:650,  totalCutoffHrs:4.5, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l")], recommendedGear:["gaiter"] },
      "25k":  { distanceKm:25,  elevationGain:1500, totalCutoffHrs:8.5, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1_5l"),DSQ("jacket"),DSQ("headlamp")], recommendedGear:["gaiter","electrolyte"] },
      "55k":  { distanceKm:55,  elevationGain:3500, totalCutoffHrs:17,  terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch")], recommendedGear:["gaiter","trekking_pole","electrolyte","anti_chafe","blister_kit"] },
      "75k":  { distanceKm:75,  elevationGain:4500, totalCutoffHrs:22,  terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("backup_headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("power_bank")], recommendedGear:["gaiter","trekking_pole","thermal_layer","blister_kit"] },
      "103k": { distanceKm:103, elevationGain:6000, totalCutoffHrs:30,  terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("backup_headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("power_bank"),DSQ("backup_battery"),DSQ("emergency_medicine")], recommendedGear:["gaiter","trekking_pole","thermal_layer","gloves","blister_kit"] },
      "100m": { distanceKm:187, elevationGain:10000,totalCutoffHrs:60,  terrainType:"technical", isMultiDay:true,  mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("backup_headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("power_bank"),DSQ("backup_battery"),DSQ("emergency_medicine"),DSQ("thermal_pants")], recommendedGear:["gaiter","trekking_pole","thermal_layer","gloves","blister_kit"] },
      "250k": { distanceKm:250, elevationGain:16000,totalCutoffHrs:90,  terrainType:"technical", isMultiDay:true,  mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("backup_headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_2l"),DSQ("whistle"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("power_bank"),DSQ("backup_battery"),DSQ("emergency_medicine"),DSQ("thermal_pants"),DSQ("first_aid_kit")], recommendedGear:["gaiter","trekking_pole","thermal_layer","gloves","blister_kit"] },
    }
  }},
  { raceId:"bys", editionId:"bys_2026", doc:{ displayName:"BYS 2026", announcedDate:"2025-12-01", currentRaceDate:"2026-03-05", status:"completed", postponedFrom:null, notes:null, raceBookVersion:"v2",
    distances:{
      "10k":  { distanceKm:10,  elevationGain:700,  totalCutoffHrs:4,    terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("water_1l")], recommendedGear:["gaiter"] },
      "30k":  { distanceKm:30,  elevationGain:2200, totalCutoffHrs:10,   terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("water_1_5l")], recommendedGear:["gaiter","trekking_pole","electrolyte"] },
      "50k":  { distanceKm:50,  elevationGain:3500, totalCutoffHrs:14.5, terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("backup_battery")], recommendedGear:["gaiter","trekking_pole","electrolyte","anti_chafe","blister_kit"] },
      "70k":  { distanceKm:70,  elevationGain:5493, totalCutoffHrs:20,   terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("backup_battery"),DSQ("power_bank")], recommendedGear:["gaiter","trekking_pole","electrolyte","anti_chafe","blister_kit","thermal_layer"] },
      "100k": { distanceKm:100, elevationGain:8750, totalCutoffHrs:34,   terrainType:"technical", isMultiDay:false, mandatoryGear:[DSQ("phone"),DSQ("headlamp"),DSQ("backup_headlamp"),DSQ("jacket"),DSQ("emergency_blanket"),DSQ("water_1_5l"),DSQ("nutrition"),DSQ("gps_watch"),DSQ("backup_battery"),DSQ("power_bank"),DSQ("emergency_medicine")], recommendedGear:["gaiter","trekking_pole","thermal_layer","gloves","blister_kit","anti_chafe"] },
    }
  }},
];

// ─── STYLES ──────────────────────────────────────────────────────────────────

const S = {
  root: { padding: "0 0 40px", maxWidth: 680 },
  header: { fontSize: 13, color: "#E8F2EE", fontWeight: 600, marginBottom: 6 },
  desc: { fontSize: 12, color: "#7FA898", lineHeight: 1.7, marginBottom: 24 },
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 24 },
  statCard: { background: "#1E2535", border: "1px solid #1E2D42", borderRadius: 8, padding: "12px 14px" },
  statVal: { fontSize: 22, color: "#E8F2EE", fontFamily: "'DM Serif Display', serif", lineHeight: 1 },
  statLabel: { fontSize: 10, color: "#7FA898", letterSpacing: "0.12em", textTransform: "uppercase", marginTop: 4 },
  runBtn: {
    display: "flex", alignItems: "center", gap: 10,
    padding: "14px 24px", borderRadius: 8, cursor: "pointer",
    background: "rgba(0,200,150,0.08)", border: "1px solid rgba(0,200,150,0.25)",
    color: "#00C896", fontSize: 12, letterSpacing: "0.1em", textTransform: "uppercase",
    fontFamily: "inherit", fontWeight: 700, marginBottom: 16,
    transition: "opacity 0.15s",
  },
  disabledBtn: {
    display: "flex", alignItems: "center", gap: 10,
    padding: "14px 24px", borderRadius: 8, cursor: "not-allowed",
    background: "rgba(74,94,114,0.08)", border: "1px solid #1E2D42",
    color: "#4A5E72", fontSize: 12, letterSpacing: "0.1em", textTransform: "uppercase",
    fontFamily: "inherit", fontWeight: 700, marginBottom: 16,
  },
  log: {
    background: "#0A0F1A", border: "1px solid #1E2D42", borderRadius: 8,
    padding: "14px 16px", fontFamily: "monospace", fontSize: 11,
    color: "#C8DED8", lineHeight: 1.8, maxHeight: 360, overflowY: "auto",
  },
  logLine: (type) => ({
    color: type === "ok" ? "#00C896" : type === "error" ? "#E05555" : type === "head" ? "#6C7EF0" : "#C8DED8",
  }),
  warningBox: {
    background: "rgba(239,159,39,0.06)", border: "1px solid rgba(239,159,39,0.2)",
    borderRadius: 8, padding: "12px 14px", marginBottom: 20,
    fontSize: 11, color: "#EF9F27", lineHeight: 1.7,
  },
};

// ─── COMPONENT ───────────────────────────────────────────────────────────────

export default function AdminSeedTab() {
  const [running,  setRunning]  = useState(false);
  const [done,     setDone]     = useState(false);
  const [logLines, setLogLines] = useState([]);

  const totalDistances = EDITIONS.reduce((s, e) => s + Object.keys(e.doc.distances).length, 0);

  function addLog(text, type = "info") {
    setLogLines(prev => [...prev, { text, type }]);
  }

  async function runSeed() {
    setRunning(true);
    setDone(false);
    setLogLines([]);

    try {
      addLog("── Seeding regions ──────────────────────", "head");
      for (const { id, ...data } of REGIONS) {
        await setDoc(doc(db, "regions", id), data, { merge: true });
        addLog(`  ✓ regions/${id}`, "ok");
      }

      addLog("── Seeding race events ──────────────────", "head");
      for (const { id, ...data } of RACE_EVENTS) {
        await setDoc(doc(db, "raceEvents", id), { ...data, updatedAt: serverTimestamp() }, { merge: true });
        addLog(`  ✓ raceEvents/${id}`, "ok");
      }

      addLog("── Seeding editions ─────────────────────", "head");
      for (const { raceId, editionId, doc: editionData } of EDITIONS) {
        await setDoc(
          doc(db, "raceEvents", raceId, "editions", editionId),
          { ...editionData, updatedAt: serverTimestamp() },
          { merge: true }
        );
        const distCount = Object.keys(editionData.distances).length;
        addLog(`  ✓ ${raceId}/editions/${editionId}  (${distCount} distances)`, "ok");
      }

      addLog("─────────────────────────────────────────", "head");
      addLog(`✅ Seed complete`, "ok");
      addLog(`   ${REGIONS.length} regions`, "ok");
      addLog(`   ${RACE_EVENTS.length} race events`, "ok");
      addLog(`   ${EDITIONS.length} editions`, "ok");
      addLog(`   ${totalDistances} distance configs`, "ok");
      setDone(true);
    } catch (e) {
      addLog(`❌ Error: ${e.message}`, "error");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div style={S.root}>
      <div style={S.header}>Seed Race Database</div>
      <div style={S.desc}>
        Populate Firestore với data chuẩn: {REGIONS.length} regions, {RACE_EVENTS.length} race events,{" "}
        {EDITIONS.length} editions, {totalDistances} distance configs.<br />
        Idempotent — safe to re-run. Dùng <code style={{ color:"#6C7EF0" }}>setDoc merge:true</code>, không xóa data hiện có.
      </div>

      <div style={S.statsGrid}>
        {[
          { val: REGIONS.length,    label: "Regions" },
          { val: RACE_EVENTS.length,label: "Events" },
          { val: EDITIONS.length,   label: "Editions" },
          { val: totalDistances,    label: "Distances" },
        ].map(s => (
          <div key={s.label} style={S.statCard}>
            <div style={S.statVal}>{s.val}</div>
            <div style={S.statLabel}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={S.warningBox}>
        ⚠ Seed sẽ overwrite các fields hiện có trong Firestore nếu trùng ID.<br/>
        Distances và mandatory gear bạn đã edit thủ công sẽ bị ghi đè nếu editionId trùng.<br/>
        Chỉ chạy lại khi muốn reset về data chuẩn.
      </div>

      <button
        style={running ? S.disabledBtn : S.runBtn}
        disabled={running}
        onClick={runSeed}
      >
        {running ? (
          <><span style={{ display:"inline-block", animation:"spin 1s linear infinite" }}>⟳</span> Running…</>
        ) : done ? (
          "✓ Done — Run Again"
        ) : (
          "▶ Run Seed"
        )}
      </button>

      {logLines.length > 0 && (
        <div style={S.log}>
          {logLines.map((l, i) => (
            <div key={i} style={S.logLine(l.type)}>{l.text}</div>
          ))}
        </div>
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
