/**
 * Bazi Method Platform Slice(Stage 6-D)
 */
export { createBaziKnowledgeBase, retrieveBaziEvidence, retrieveBaziEvidenceByQuery, type BaziEvidenceBundle } from './retrieval.js';
export type { BaziEvidenceRetrievalQuery, BaziEvidenceRetrievalResult } from './retrieval.js';
export { checkBaziConsistency, BAZI_CONSISTENCY_CODES, type BaziConsistencyIssue } from './consistency.js';
export { runBaziInterpretation, loadBaziSkill, BAZI_SKILL_VERSION, BAZI_KNOWLEDGE_VERSION, BAZI_INTERPRETATION_VERSION, type BaziInterpretDeps, type BaziInterpretInput } from './interpretation.js';
export { runBaziChat, type BaziChatTurn, type BaziChatResponse } from './chat.js';
export { registerBaziRuntime } from './method-runtime.js';
