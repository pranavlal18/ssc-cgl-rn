# SSC Mock M5: Exam Pattern Audit

**Audit date:** 23 December 2026  
**Scope:** SSC CGL 2026; RRB NTPC Graduate CEN 06/2025; standalone RRB Station Master CEN 08/2026; common Station Master/Traffic Assistant CBAT rules.  
**Purpose:** dated source snapshot for SSC Mock 1.2.0. This is an evidence snapshot, not a claim that application code has been changed.

## Executive result

1. The current SSC CGL 2026 Tier-I total and marking remain 100 questions, 200 marks, 60 minutes, +2/−0.50. The important timer detail is **15 minutes per subject**, not just one 60-minute overall timer.
2. SSC CGL 2026 Tier-II Paper-I has four sections and fixed section timers. The CKT and DEST are qualifying, and the Paper-I sections must be qualified separately. The app should not present every Tier-II component as one freely navigable 150-question, 2h15 MCQ test.
3. The app's RRB NTPC Graduate CBT-1 and CBT-2 patterns are consistent with CEN 06/2025: 100 questions/90 minutes (40/30/30), then 120 questions/90 minutes (50/35/35), both +1/−1/3. Section distributions are officially indicative and may vary.
4. **A separate Station Master-only recruitment exists: CEN 08/2026.** Its route is a single-stage CBT, followed by CBAT, DV and medical. CBT is 100 questions in 120 minutes, +1/−1/3, with indicative distribution 60 Basic Science/Mathematical/Analytical Capability, 20 Logical Capability and 20 Mental Reasoning. This is not the same exam as NTPC Graduate CBT-2.
5. CBAT rules are broadly consistent across the two RRB notices: T-score ≥42 in every test battery, no negative marking, English/Hindi, and 70:30 CBT:CBAT merit for candidates who qualify. The official RDSO FAQ says five tests generate six scores because the final personality test has two dimensions, and both must qualify. An app cannot calculate an official T-score from a user's raw practice score without the test cohort's mean and standard deviation.
6. Do not change patterns speculatively. Add versioned patterns and tests. Historical PYQ papers must retain the pattern that applied to their own exam cycle.

---

## 1. SSC CGL 2026

**Source:** Staff Selection Commission, *Notice of Examination for Combined Graduate Level Examination, 2026*, scheme clauses 13.8–13.9.  
**Notice URL:** https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf  
**Audit note:** The notice uploaded 21 May 2026 is the baseline used here. No pattern-changing amendment was identified in the official materials checked for this audit. Re-check the SSC notice board immediately before code freeze.

### Tier-I

| Subject | Questions | Marks | Timer |
|---|---:|---:|---:|
| General Intelligence & Reasoning | 25 | 50 | 15 min |
| General Awareness | 25 | 50 | 15 min |
| Quantitative Aptitude | 25 | 50 | 15 min |
| English Comprehension | 25 | 50 | 15 min |
| **Total** | **100** | **200** | **60 min** |

- Correct answer: +2.
- Wrong answer: −0.50.
- Four separately timed subject blocks. When a 15-minute subject timer ends, that subject closes.
- Scribe-eligible timing differs and should only be modelled if the app explicitly supports accommodation profiles.

**Impact on SSC Mock:** The documented full mock totals and marking are correct. Verify that the player enforces four 15-minute section timers. A single 60-minute clock with freely navigable sections is not an exact CGL 2026 Tier-I simulation. Keep Quick Mock clearly labelled as a practice format if it does not reproduce the official structure.

### Tier-II, Paper-I (compulsory)

| Section | Component | Questions | Marks | Time |
|---|---|---:|---:|---:|
| I-A | Mathematical Abilities | 30 | 90 | 30 min |
| I-B | Reasoning & General Intelligence | 30 | 90 | 30 min |
| II-A | English Language & Comprehension | 45 | 135 | 40 min |
| II-B | General Awareness | 25 | 75 | 20 min |
| III | Computer Knowledge Test (CKT) | 20 | 60 | 15 min |
| IV | Data Entry Speed Test (DEST) | One task | Qualifying | 15 min |

- Session I includes Sections I, II and III: 2 hours 15 minutes.
- Session II is Section IV (DEST): 15 minutes, after the break/re-registration.
- Paper-I sections must be qualified separately.
- Final selection is based on Tier-II performance, with the scored components depending on the post: for most posts, Sections I and II of Paper-I count subject to qualifying CKT and DEST; JSO/Statistical Investigator candidates also use Paper-II; AAO/AO candidates also use Paper-III.
- CKT is mandatory and qualifying in nature.
- DEST is mandatory and qualifying in nature; the notice describes a passage of about 2,000 key depressions in 15 minutes. Higher standards apply to specified posts.
- Negative marking: −1 for each wrong answer in Paper-I Sections I, II and III. DEST is a skill test, not an MCQ score section.
- The official sectional controls matter: Section I is 60 minutes split 30/30; Section II is 60 minutes split 40/20; Section III is 15 minutes; Section IV is a separate 15-minute session.

### Tier-II optional papers

| Paper | Eligible posts | Questions | Marks | Duration | Negative marking |
|---|---|---:|---:|---:|---:|
| II: Statistics | JSO / Statistical Investigator Grade-II, subject to eligibility and shortlisting | 100 | 200 | 2 hours | −0.50 |
| III: General Studies (Finance & Economics) | Assistant Audit Officer / Assistant Accounts Officer, subject to eligibility and shortlisting | 100 | 200 | 2 hours | −0.50 |

Do not show Papers II and III as compulsory for every CGL user. They apply only to the specified post categories.

**Recommended code action:** Keep Tier-I simulator with section timer enforcement. If Tier-II is currently represented only in a guide/score simulator, update that guide. If a full Tier-II simulator is added, represent the session/section sequence and qualifying sections rather than flattening everything into a single MCQ paper. Add per-section scoring and negative marking tests.

---

## 2. RRB NTPC Graduate: CEN 06/2025

**Source:** Railway Recruitment Boards, *CEN 06/2025 Non-Technical Popular Categories (Graduate)*, clauses 13.1–13.3.  
**Official RRB PDF:** https://rrbchennai.gov.in/downloads/Final-CEN-06-2025-21-10-2025-Publish.pdf  
**Audit note:** Treat the cycle as **CEN 06/2025**, not “CEN 06/2026”. The scheme below is the Graduate NTPC route. Section distributions are stated to be indicative and may vary in actual papers.

### CBT-1

| Subject | Questions (indicative) |
|---|---:|
| General Awareness | 40 |
| Mathematics | 30 |
| General Intelligence & Reasoning | 30 |
| **Total** | **100** |

- Duration: 90 minutes (120 minutes for eligible scribe users).
- Each question: 1 mark.
- Wrong answer: −1/3 mark.
- Section counts are indicative, not a guarantee of exact paper composition.
- Minimum eligibility percentages in the CEN: UR/EWS 40%, OBC-NCL 30%, SC 30%, ST 25% (PwBD relaxation may apply under the notice's stated conditions).

### CBT-2

| Subject | Questions (indicative) |
|---|---:|
| General Awareness | 50 |
| Mathematics | 35 |
| General Intelligence & Reasoning | 35 |
| **Total** | **120** |

- Duration: 90 minutes (120 minutes for eligible scribe users).
- Each question: 1 mark.
- Wrong answer: −1/3 mark.
- Section counts are indicative and may vary.
- Minimum eligibility percentages are UR/EWS 40%, OBC-NCL 30%, SC 30%, ST 25%, with the notice's stated PwBD provision.

### Station Master / Traffic Assistant path within CEN 06/2025

- CBAT follows qualifying CBT-2 only for candidates who opted for Station Master / Traffic Assistant.
- Shortlisting is up to 8 times the relevant community-wise vacancies (subject to the notice).
- Minimum T-score: 42 in each test battery; no category relaxation.
- CBAT has no negative marking and questions/options are only in English and Hindi.
- Final merit for the SM/Traffic Assistant path: 70% CBT-2 and 30% CBAT, among candidates who qualify CBAT.

**Impact on SSC Mock:** The existing RRB NTPC CBT-1 mock (100 / 90 min / 40-30-30) and existing Station Master CBT-2 mock (120 / 90 min / 50-35-35) align with this CEN. Rename/label the latter so it is explicit that it represents **NTPC Graduate CEN 06/2025 CBT-2, SM/Traffic Assistant route**, not the standalone Station Master CEN 08/2026 CBT.

---

## 3. Standalone RRB Station Master: CEN 08/2026

**Source:** Railway Recruitment Boards, *CEN 08/2026 for Station Master*, especially clauses 3.2, 15.1 and 15.2. The official RRB notification endpoint is listed below. The browser reader rejected the official endpoint during this audit, so the detailed text was cross-checked against a readable copy of the RRB notice; a Government of Tamil Nadu district release independently confirms CEN 08/2026 was issued.

- **Official RRB PDF endpoint:** https://rrb.indianrailways.gov.in/-/image/1793016771817CEN_08_2026_StationMaster.pdf/examsDocuments
- **Readable copy of the CEN:** https://vault.sscdrishti.com/english_file_uploads/1793872761_CEN082026Station-Master.pdf
- **Government district release confirming CEN 08/2026:** https://cdn.s3waas.gov.in/s3d9fc5b73a8d78fad3d6dffe419384e70/uploads/2026/11/17939675093412.pdf

### Recruitment stages

Single-stage CBT → CBAT → Document Verification → Medical Examination.

### CBT

| Category | Questions / marks (indicative) |
|---|---:|
| Basic Science, Mathematical & Analytical Capability | 60 |
| Logical Capability | 20 |
| Mental Reasoning | 20 |
| **Total** | **100** |

- Duration: 120 minutes.
- Each question: 1 mark.
- Wrong answer: −1/3 mark.
- Multiple-shift CBTs are normalized.
- Distribution 60/20/20 is explicitly indicative; the notice says actual papers may vary.
- The 60-mark category itself is described as 30 marks Basic Science & Mathematics and 30 marks Data Analysis & Interpretation.
- Logical Capability includes logical reasoning and reading comprehension.
- Minimum eligibility marks: UR 40%, EWS 40%, OBC-NCL 30%, SC 30%, ST 25% (as stated in this CEN).

### CBAT

- Shortlisting up to 8 times RRB-wise vacancies, community-wise, based on CBT merit.
- Minimum T-score ≥42 in every test battery, with no category relaxation.
- Questions and options only in English and Hindi.
- No negative marking.
- Merit among CBAT-qualified candidates: 70% CBT and 30% CBAT.
- Vision certificate requirement applies to candidates called for CBAT.

**Critical app change:** Add a distinct exam-pattern profile for **Station Master CEN 08/2026**. Do not repurpose the current 120-question/90-minute NTPC CBT-2 mock. The new standalone SM CBT is 100 questions/120 minutes with a different subject structure and sequence.

---

## 4. CBAT score correctness across the RRB Station Master routes

**Sources:** RRB CEN 06/2025 and CEN 08/2026; RDSO official *Frequently Asked Questions (FAQ)*.  
**RDSO FAQ:** https://rdso.indianrailways.gov.in/uploads/File/FAQ%20.pdf

The notices set the qualifying floor at T-score ≥42 for each battery, no negative marking, and 70:30 CBT:CBAT merit. RDSO explains:

- T-score is calculated from a candidate's raw score using the test cohort's mean and standard deviation: `T = 50 + 10 × ((candidate raw score − cohort mean) / cohort SD)`.
- Those cohort parameters come from the candidates who appeared in the test.
- The aptitude battery has five tests but produces six scores because the fifth test evaluates two personality dimensions. Both dimensions must meet the minimum T-score.

**Required simulator correction:** The app cannot calculate an official CBAT T-score or tell a learner that they have officially passed CBAT from an isolated local practice attempt. Remove any unqualified “estimated T-score / pass at 42” claim. Prefer:

- raw practice performance by exercise;
- accuracy, speed and consistency indicators;
- an explicit statement that official T-scores depend on RDSO's cohort mean/standard deviation and cannot be predicted from this local practice score;
- if retaining a hypothetical model, label it clearly as illustrative, display the assumed mean/SD, and never present it as an official pass prediction.

The app report's five practice batteries may remain as practice exercises, but exact per-battery item counts, timings and exercise formats should only be described as official when supported by the current RDSO Candidate's Corner/guideline. The RRB CENs themselves refer candidates to RDSO for detailed CBAT patterns and do not enumerate those five exercise formats.

---

## 5. Required app/configuration changes

### Keep unchanged where already correct

- CGL Tier-I total questions, total marks and +2/−0.50 marking.
- NTPC Graduate CEN 06/2025 CBT-1 structure and scoring.
- NTPC Graduate CEN 06/2025 CBT-2 structure and scoring.
- CBAT no-negative-marking, T-score 42 criterion and 70:30 merit rule, with the score-estimation caveat above.

### Update or add

1. **CGL Tier-I:** verify and enforce 15-minute per-subject section locks/timers.
2. **CGL Tier-II guide/config:** record Paper-I sections, marks, sequencing, section timers, CKT/DEST qualifying status, negative marking, and restricted eligibility of Papers II/III.
3. **NTPC Graduate label:** explicitly tag the existing 120-question CBT-2 / Station Master mock as CEN 06/2025 Graduate CBT-2.
4. **New Station Master profile:** add CEN 08/2026 standalone CBT as a separate pattern with 100 questions, 120 minutes, +1/−1/3 and indicative 60/20/20 categories.
5. **CBAT analytics:** remove any implication that local raw practice performance can establish official T-score qualification.
6. **Versioning:** give each pattern an exam/CEN identifier and notice date. Do not overwrite historical PYQ exam metadata when the current pattern changes.
7. **Source snapshot:** persist the official notice URL, clause/page reference, audit date and effective CEN identifier alongside each pattern.

### Regression tests to add

- CGL Tier-I: 100 questions, four 25-question sections, 200 marks, +2/−0.50, four 15-minute timers.
- CGL Tier-II Paper-I: 30/30, 45/25, 20 and DEST task; marks 180/210/60 plus qualifying DEST; timers 30/30, 40/20, 15 and separate 15-minute DEST session; negative mark −1 in Sections I–III.
- CGL Tier-II Papers II/III: 100 questions, 200 marks, 120 minutes, −0.50, and eligibility restrictions.
- NTPC CEN 06/2025 CBT-1: 100 / 90, 40/30/30, +1/−1/3.
- NTPC CEN 06/2025 CBT-2: 120 / 90, 50/35/35, +1/−1/3.
- Standalone Station Master CEN 08/2026 CBT: 100 / 120, indicative 60/20/20, +1/−1/3.
- CEN 06/2025 and CEN 08/2026 CBAT: T-score rule and 70:30 merit configuration; no negative marking.
- Verify exam selection cannot accidentally load the NTPC CBT-2 profile for standalone CEN 08/2026.
- Verify historic PYQ sets retain their original cycle metadata and scoring rules.
- Verify CBAT UI never labels an internally estimated raw score as an official T-score or official qualification result.

---

## 6. Suggested versioned pattern keys

```text
ssc_cgl_2026_tier1
ssc_cgl_2026_tier2_paper1
ssc_cgl_2026_tier2_paper2_statistics
ssc_cgl_2026_tier2_paper3_gs_finance_economics
rrb_ntpc_graduate_cen_06_2025_cbt1
rrb_ntpc_graduate_cen_06_2025_cbt2
rrb_ntpc_graduate_cen_06_2025_station_master_cbat
rrb_station_master_cen_08_2026_cbt
rrb_station_master_cen_08_2026_cbat
```

These are suggested identifiers, not existing code identifiers.

## 7. Evidence and limitations

- SSC CGL 2026 pattern is taken directly from the official SSC notification, clauses 13.8–13.9 and the associated Tier-II instructions.
- RRB NTPC Graduate pattern is taken from the official RRB CEN 06/2025 PDF, clauses 13.1–13.3.
- RRB Station Master CEN 08/2026 is an actual separate notification. The official RRB PDF endpoint was identifiable but rejected automated page access during this audit; the readable copy's title/content was cross-checked against a Government of Tamil Nadu district release announcing CEN 08/2026. Verify the document directly from the unified RRB website before treating this local snapshot as a signed-off release artifact.
- RDSO FAQ is an official RDSO PDF. The detailed current Candidate's Corner page could not be inspected in this audit; do not overstate exact CBAT exercise formats or per-test timing based only on the app's existing practice battery labels.
- This audit used information available on 23 December 2026. Recheck official notice boards immediately before the 1.2.0 code freeze.

## Source register

1. SSC, Notice of Examination, CGL 2026: https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf
2. RRB Chennai, CEN 06/2025 Graduate NTPC: https://rrbchennai.gov.in/downloads/Final-CEN-06-2025-21-10-2025-Publish.pdf
3. RRB unified portal, CEN 08/2026 Station Master PDF endpoint: https://rrb.indianrailways.gov.in/-/image/1793016771817CEN_08_2026_StationMaster.pdf/examsDocuments
4. Readable copy of CEN 08/2026: https://vault.sscdrishti.com/english_file_uploads/1793872761_CEN082026Station-Master.pdf
5. Coimbatore District Government release announcing CEN 08/2026: https://cdn.s3waas.gov.in/s3d9fc5b73a8d78fad3d6dffe419384e70/uploads/2026/11/17939675093412.pdf
6. RDSO, CBAT Frequently Asked Questions: https://rdso.indianrailways.gov.in/uploads/File/FAQ%20.pdf
