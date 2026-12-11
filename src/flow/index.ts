/** REG-819 — percorso unico a passi. Vedi docs/features/percorso-unico.md. */
export { buildSteps, signupAvailabilityDue, progressOf, remainingLabel, remainingSteps, resumeIndex, resumePlan } from './steps';
export { FlowPersist, clearFlowDraft, loadFlowDraft } from './draft';
export type { FlowInput, FlowStep as FlowStepModel, FlowStepKey, ServerStepKey } from './steps';
export { FlowProvider, useFlow } from './FlowContext';
export type { FlowChrome, FlowMoment } from './FlowContext';
export { FlowShell, FlowStep, useFlowChrome, useFlowFocus } from './FlowShell';
export { FLOW, FLOW_EASE } from './motion';
export { FlowWarm, WARM_ART, WarmArt, WarmGlow, useFlowWarm } from './warm';
export type { WarmArtName } from './warm';
