/** REG-819 — percorso unico a passi. Vedi docs/features/percorso-unico.md. */
export { buildSteps, progressOf, remainingLabel, remainingSteps, resumeIndex } from './steps';
export type { FlowInput, FlowStep as FlowStepModel, FlowStepKey, ServerStepKey } from './steps';
export { FlowProvider, useFlow } from './FlowContext';
export type { FlowChrome, FlowMoment } from './FlowContext';
export { FlowShell, FlowStep, useFlowChrome, useFlowFocus } from './FlowShell';
export { FLOW, FLOW_EASE } from './motion';
