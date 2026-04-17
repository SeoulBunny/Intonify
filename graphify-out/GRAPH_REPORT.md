# Graph Report - .  (2026-04-17)

## Corpus Check
- Corpus is ~17,707 words - fits in a single context window. You may not need a graph.

## Summary
- 294 nodes · 355 edges · 33 communities detected
- Extraction: 74% EXTRACTED · 26% INFERRED · 0% AMBIGUOUS · INFERRED: 94 edges (avg confidence: 0.8)
- Token cost: 200,000 input · 2,000 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Drum Beat Rhythm Engine|Drum Beat Rhythm Engine]]
- [[_COMMUNITY_Azure Pronunciation Assessment|Azure Pronunciation Assessment]]
- [[_COMMUNITY_TTS API and Caching|TTS API and Caching]]
- [[_COMMUNITY_Bug Tracker and Constants|Bug Tracker and Constants]]
- [[_COMMUNITY_Speech Timing Models|Speech Timing Models]]
- [[_COMMUNITY_Web Audio Playback|Web Audio Playback]]
- [[_COMMUNITY_Claude Code MCP Docs|Claude Code MCP Docs]]
- [[_COMMUNITY_Stress Analysis Engine|Stress Analysis Engine]]
- [[_COMMUNITY_API Route Handlers|API Route Handlers]]
- [[_COMMUNITY_Clause and Speech Constants|Clause and Speech Constants]]
- [[_COMMUNITY_Pronunciation Scoring|Pronunciation Scoring]]
- [[_COMMUNITY_TTS API Route|TTS API Route]]
- [[_COMMUNITY_Azure TTS Library|Azure TTS Library]]
- [[_COMMUNITY_Project Config|Project Config]]
- [[_COMMUNITY_Skills and CLI|Skills and CLI]]
- [[_COMMUNITY_Claude Code Docs Map|Claude Code Docs Map]]
- [[_COMMUNITY_Next.js Types|Next.js Types]]
- [[_COMMUNITY_Legend Component|Legend Component]]
- [[_COMMUNITY_Toggle Component|Toggle Component]]
- [[_COMMUNITY_Utility Scripts|Utility Scripts]]
- [[_COMMUNITY_Type Definitions|Type Definitions]]
- [[_COMMUNITY_App Component|App Component]]
- [[_COMMUNITY_Document Component|Document Component]]
- [[_COMMUNITY_SVG Assets|SVG Assets]]
- [[_COMMUNITY_SVG Assets|SVG Assets]]
- [[_COMMUNITY_Beat Type Enum|Beat Type Enum]]
- [[_COMMUNITY_TTS Accent Options|TTS Accent Options]]
- [[_COMMUNITY_TTS Speed Options|TTS Speed Options]]
- [[_COMMUNITY_Obsidian Notes|Obsidian Notes]]
- [[_COMMUNITY_UI State Manager|UI State Manager]]
- [[_COMMUNITY_Group Distribution|Group Distribution]]
- [[_COMMUNITY_Word Selection Feature|Word Selection Feature]]
- [[_COMMUNITY_Claude Code Commands|Claude Code Commands]]

## God Nodes (most connected - your core abstractions)
1. `Home Page Component` - 12 edges
2. `buildBeats Function` - 12 edges
3. `tick()` - 11 edges
4. `StressAnalyzer Component` - 11 edges
5. `buildBeats Function` - 10 edges
6. `azureTTS Function` - 10 edges
7. `API TTS Handler` - 10 edges
8. `Graphify Full Pipeline (detect, extract, cluster, visualize)` - 10 edges
9. `play()` - 9 edges
10. `analyzeLocally Function` - 8 edges

## Surprising Connections (you probably didn't know these)
- `Browser Speech Synthesis Fallback` --semantically_similar_to--> `azureTTS Function`  [INFERRED] [semantically similar]
  components/TTSControls.tsx → lib/azureTTS.ts
- `Next.js Logo (SVG)` --conceptually_related_to--> `Next.js Agent Rules (AGENTS.md)`  [INFERRED]
  public/next.svg → AGENTS.md
- `Vercel Logo/Triangle Icon (SVG)` --conceptually_related_to--> `Intonify README`  [INFERRED]
  public/vercel.svg → README.md
- `Globe/World Icon (SVG)` --conceptually_related_to--> `ESL Learning Application Concept`  [INFERRED]
  public/globe.svg → README.md
- `audioCacheRef Client-Side Audio Cache` --semantically_similar_to--> `In-Memory LRU Cache TTS`  [INFERRED] [semantically similar]
  components/TTSControls.tsx → pages/api/tts.ts

## Hyperedges (group relationships)
- **Word Display and Interaction UI** — clausegroup_clausegroup, worddetailpanel_worddetailpanel, legend_legend, analyzeengine_classifyword [INFERRED 0.80]
- **Pronunciation Assessment User Flow** — pronunciationrecorder_pronunciationrecorder, pronunciationrecorder_converttowav, azurepronunciation_assesspronunciation, pronunciationfeedback_pronunciationfeedback [INFERRED 0.85]
- **Sentence Stress Analysis Pipeline** — analyzeengine_analyzelocally, anthropicanalyze_analyzewithclaude, analyzeengine_cmuprondict, espeak_getsentencesyllabledurations [INFERRED 0.85]
- **Stage 1: Contraction Expansion/Contraction via compromise** — nlppipeline_compromise, nlppipeline_compromisespeech, nlppipeline_expandcontractions, nlppipeline_contractspeech [EXTRACTED 1.00]
- **Stage 2: POS Tagging via winkNLP** — nlppipeline_winknlp, nlppipeline_winkenglitewebmodel, nlppipeline_getpostags, nlppipeline_token [EXTRACTED 1.00]
- **Next.js App Scaffold** — app_appcomponent, document_documentcomponent, index_home [INFERRED 0.90]
- **API Route Handlers** — api_analyze_handler, api_pronunciation_handler, api_tts_handler [EXTRACTED 1.00]
- **Default Next.js Public SVG Assets** — public_filesvg, public_globesvg, public_nextsvg, public_vercelsvg, public_windowsvg [INFERRED 0.85]
- **TTS Full Stack Pipeline Client to API to Azure** — ttscontrols_TTSControlsComponent, ttscontrols_play, apitts_TTSHandler, azuretts_azureTTS [EXTRACTED 1.00]
- **Analysis Result Type Hierarchy Result to Clause to Word to Syllable** — types_AnalysisResult, types_ClauseData, types_WordData, types_SyllableData [EXTRACTED 1.00]
- **Drum Beat Audio Engine build schedule play** — drumbeat_buildBeats, drumbeat_tick, drumbeat_playKick, drumbeat_playSnare, drumbeat_playHihat [EXTRACTED 0.97]
- **Intonify Azure Voice Integration Stack** — intonify_app, intonify_azure_tts, intonify_azure_pronunciation [EXTRACTED 1.00]
- **Language Learning App Projects (Intonify + Learn K)** — intonify_app, esl_pronunciation_learning, korean_language_learning [INFERRED 0.75]
- **Graphify Knowledge Graph Pipeline (AST + Semantic + Community)** — graphify_ast_extraction, graphify_subagent_extraction, graphify_community_detection [EXTRACTED 1.00]

## Communities

### Community 0 - "Drum Beat Rhythm Engine"
Cohesion: 0.07
Nodes (36): Anacrustic Pre-Primary Timing 0.5T pickup, Stress-Timed Rhythm Model, Beat Interface local, DrumBeat Component, STRESS_DUR_BOOST Duration Boost Map, STRESS_VOL Volume Map, assignFactor Inner Function, buildBeats Function (+28 more)

### Community 1 - "Azure Pronunciation Assessment"
Cohesion: 0.07
Nodes (32): Azure Pronunciation Assessment API Documentation, Azure PronunciationAssessmentConfig Parameters, Azure Pronunciation Phoneme and Syllable Granularity, Azure Prosody Assessment (stress, intonation, speed, rhythm), Azure Pronunciation Score Types (AccuracyScore, FluencyScore, ProsodyScore, PronScore), Azure Pronunciation Assessment Streaming vs Continuous Mode, ESL Pronunciation Learning, Intonify App (+24 more)

### Community 2 - "TTS API and Caching"
Cohesion: 0.13
Nodes (26): In-Memory LRU Cache TTS, API TTS Handler, VALID_ACCENTS Set, cacheGet Function, cacheSet Function, 400-Character Text Limit Constraint, RATE_MAP SSML Prosody Rate Map, SSML Prosody Template (+18 more)

### Community 3 - "Bug Tracker and Constants"
Cohesion: 0.11
Nodes (27): Negative stress shadowing, syllabify vowel cluster expansion fix, syllabify merge tie-break fix, 'to' misclassified as content word, ALWAYS_FUNCTION, INFINITIVE_GOVERNORS, NEGATIVES, PERIPHRASTIC_ONLY (+19 more)

### Community 4 - "Speech Timing Models"
Cohesion: 0.11
Nodes (26): Anacrustic Stress-Timing Model, Connected Speech Reductions, Grid Stress-Timing Model, CLAUSE_CONJUNCTIONS Set, INFINITIVE_GOVERNORS Set, REDUCTIONS Array, Reduction Interface, SPEED_LEVELS Array (+18 more)

### Community 5 - "Web Audio Playback"
Cohesion: 0.13
Nodes (23): Web Audio API, buildBeats(), clauseSilenceWeight(), clearTimers(), playBeep Audio Function, playHihat Audio Function, playKick Audio Function, playSnare Audio Function (+15 more)

### Community 6 - "Claude Code MCP Docs"
Cohesion: 0.1
Nodes (21): Claude Code Built-in Subagents (Explore, Plan, General-Purpose), Claude Code MCP Integration Documentation, Claude Code Managed MCP Configuration (managed-mcp.json, allowlists/denylists), Claude Code MCP OAuth 2.0 Authentication, Claude Code MCP Server Scopes (local, project, user), Claude Code MCP Tool Search (deferred loading, context efficiency), Claude Code Subagent Hooks (PreToolUse, PostToolUse, SubagentStart, SubagentStop), Claude Code Subagent Persistent Memory (user/project/local scope) (+13 more)

### Community 7 - "Stress Analysis Engine"
Cohesion: 0.11
Nodes (19): analyzeLocally Function, classifyWord Function, CMU Pronouncing Dictionary, contractSpeech Function, detectIntonation Function, expandContractions Function, getSyllables Function, splitIntoClauses Function (+11 more)

### Community 8 - "API Route Handlers"
Cohesion: 0.11
Nodes (19): analyzeLocally() Call, getSentenceSyllableDurations() Call, API Analyze Handler, assessPronunciation() Call, API Pronunciation Handler, parseMultipart() Internal Function, compromise NLP Library, compromise-speech Plugin (+11 more)

### Community 9 - "Clause and Speech Constants"
Cohesion: 0.16
Nodes (18): Unicode smart quotes in REDUCTIONS, CLAUSE_CONJUNCTIONS, CLAUSE_PAUSE, REDUCTIONS, SPEED_LEVELS, WEIGHT, Connected speech reductions toggle, Pre-tonic syllable acceleration (+10 more)

### Community 10 - "Pronunciation Scoring"
Cohesion: 0.22
Nodes (9): assessPronunciation Function, Azure Cognitive Services Speech SDK, parseProsodyFeedback Function, AttemptSnapshot Type, PronunciationFeedback Component, ScoreBar Sub-Component, convertToWav Function, encodeWav Function (+1 more)

### Community 11 - "TTS API Route"
Cohesion: 0.83
Nodes (3): cacheGet(), cacheSet(), handler()

### Community 12 - "Azure TTS Library"
Cohesion: 1.0
Nodes (2): azureTTS(), escapeXml()

### Community 13 - "Project Config"
Cohesion: 0.67
Nodes (3): Next.js Agent Rules (AGENTS.md), CLAUDE.md Project Config, Next.js Logo (SVG)

### Community 14 - "Skills and CLI"
Cohesion: 0.67
Nodes (3): Find Skills Skill, Skills CLI (npx skills), skills.sh Leaderboard

### Community 15 - "Claude Code Docs Map"
Cohesion: 1.0
Nodes (2): Claude Code Documentation Map (2026-04-15), Claude Code Documentation Map (2026-04-10)

### Community 16 - "Next.js Types"
Cohesion: 1.0
Nodes (1): Next.js Type Environment

### Community 17 - "Legend Component"
Cohesion: 1.0
Nodes (0): 

### Community 18 - "Toggle Component"
Cohesion: 1.0
Nodes (1): Toggle Component

### Community 19 - "Utility Scripts"
Cohesion: 1.0
Nodes (0): 

### Community 20 - "Type Definitions"
Cohesion: 1.0
Nodes (0): 

### Community 21 - "App Component"
Cohesion: 1.0
Nodes (1): App Component (_app.tsx)

### Community 22 - "Document Component"
Cohesion: 1.0
Nodes (1): Document Component (_document.tsx)

### Community 23 - "SVG Assets"
Cohesion: 1.0
Nodes (1): File/Document Icon (SVG)

### Community 24 - "SVG Assets"
Cohesion: 1.0
Nodes (1): Browser Window Icon (SVG)

### Community 25 - "Beat Type Enum"
Cohesion: 1.0
Nodes (1): BeatType Union kick snare hihat silence

### Community 26 - "TTS Accent Options"
Cohesion: 1.0
Nodes (1): ACCENTS Array 8 locales

### Community 27 - "TTS Speed Options"
Cohesion: 1.0
Nodes (1): SPEEDS Array

### Community 28 - "Obsidian Notes"
Cohesion: 1.0
Nodes (1): Obsidian Vault Stress folder

### Community 29 - "UI State Manager"
Cohesion: 1.0
Nodes (1): UIState Type

### Community 30 - "Group Distribution"
Cohesion: 1.0
Nodes (1): distributeGroup(syls, startT, endT, prevWasContent)

### Community 31 - "Word Selection Feature"
Cohesion: 1.0
Nodes (1): Word selection for subset playback

### Community 32 - "Claude Code Commands"
Cohesion: 1.0
Nodes (1): Claude Code Commands Reference

## Knowledge Gaps
- **94 isolated node(s):** `Next.js Type Environment`, `Next.js Config`, `ClauseGroup Component`, `ScoreBar Sub-Component`, `AttemptSnapshot Type` (+89 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Claude Code Docs Map`** (2 nodes): `Claude Code Documentation Map (2026-04-15)`, `Claude Code Documentation Map (2026-04-10)`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Next.js Types`** (1 nodes): `Next.js Type Environment`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Legend Component`** (1 nodes): `Legend.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Toggle Component`** (1 nodes): `Toggle Component`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Utility Scripts`** (1 nodes): `write_chunk02.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Type Definitions`** (1 nodes): `types.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `App Component`** (1 nodes): `App Component (_app.tsx)`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Document Component`** (1 nodes): `Document Component (_document.tsx)`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `SVG Assets`** (1 nodes): `File/Document Icon (SVG)`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `SVG Assets`** (1 nodes): `Browser Window Icon (SVG)`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Beat Type Enum`** (1 nodes): `BeatType Union kick snare hihat silence`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `TTS Accent Options`** (1 nodes): `ACCENTS Array 8 locales`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `TTS Speed Options`** (1 nodes): `SPEEDS Array`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Obsidian Notes`** (1 nodes): `Obsidian Vault Stress folder`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `UI State Manager`** (1 nodes): `UIState Type`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Group Distribution`** (1 nodes): `distributeGroup(syls, startT, endT, prevWasContent)`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Word Selection Feature`** (1 nodes): `Word selection for subset playback`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Claude Code Commands`** (1 nodes): `Claude Code Commands Reference`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Home Page Component` connect `Drum Beat Rhythm Engine` to `TTS API and Caching`?**
  _High betweenness centrality (0.097) - this node is a cross-community bridge._
- **Why does `tick()` connect `Web Audio Playback` to `Drum Beat Rhythm Engine`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Why does `DrumBeat Component` connect `Drum Beat Rhythm Engine` to `Web Audio Playback`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Are the 14 inferred relationships involving `app/components/StressAnalyzer.tsx` (e.g. with `Intonify` and `buildBeats(syls, T)`) actually correct?**
  _`app/components/StressAnalyzer.tsx` has 14 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Next.js Type Environment`, `Next.js Config`, `ClauseGroup Component` to the rest of the system?**
  _94 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Drum Beat Rhythm Engine` be split into smaller, more focused modules?**
  _Cohesion score 0.07 - nodes in this community are weakly interconnected._
- **Should `Azure Pronunciation Assessment` be split into smaller, more focused modules?**
  _Cohesion score 0.07 - nodes in this community are weakly interconnected._