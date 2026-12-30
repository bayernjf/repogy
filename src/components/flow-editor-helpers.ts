// Pure helpers and copy builders for FlowEditor. Extracted from FlowEditor.tsx
// so the editor component stays focused on state and mutation; these are
// side-effect-free (aside from `t`/`tp` lookups) and can be unit-tested alone.
import { t, tp } from '../i18n';
import {
  deploymentConfigs,
  immediateAutomationEffect,
  type DeploymentConfig,
  type DeploymentConfigurationWarning,
  type Workflow,
} from '../lib/automation/workflow';
import { automationPrerequisiteCodes, type AutomationPrerequisiteCode } from '../lib/automation/editor-prerequisites';
import type { AiAutomationCredential, GenerationRuleRow } from '../api/flows';

export type EditorStage = Workflow['stages'][number];

/** Stable key for the per-stage collapse state; stageId survives reorders. */
export function stageKey(stage: EditorStage, index: number): string {
  return stage.stageId ?? `index:${index}`;
}

/** Three mutually exclusive route triggers, mirrored from the upstream editor. */
export function routeModeKind(stage: EditorStage): 'sequential' | 'independent' | 'wait-for' {
  if (stage.waitFor?.length) return 'wait-for';
  return stage.independent ? 'independent' : 'sequential';
}

export function routeModeBadge(stage: EditorStage): string | null {
  if (stage.waitFor?.length) return tp('Waits for {count} steps', { count: stage.waitFor.length });
  return stage.independent ? t('Independent') : null;
}

/**
 * The four prerequisites upstream requires before automation toggles may be
 * flipped: server AI credential, auto-generate, auto-confirm and at least one
 * generation rule. The local build mirrors the original disable behaviour
 * instead of merely warning.
 */
export function automationPrerequisites(
  inbox?: { readWarnings?: Array<{ source: string; message: string }> } | null,
  ai?: AiAutomationCredential | null,
  rules: GenerationRuleRow[] = [],
): { ok: boolean; missing: string[] } {
  const labels: Record<AutomationPrerequisiteCode, string> = {
    projection: t('projection unavailable'),
    credential: t('server AI credential not configured'),
    'auto-generate': t('auto-generate PR message is off'),
    'auto-confirm': t('auto-confirm PR creation is off'),
    rules: t('no generation rules in the library'),
  };
  const codes = automationPrerequisiteCodes({
    projectionAvailable: Boolean(inbox),
    credentialConfigured: Boolean(ai?.configured),
    autoGeneratePrMessage: Boolean(ai?.autoGeneratePrMessage),
    autoConfirmPrCreation: Boolean(ai?.autoConfirmPrCreation),
    generationRuleCount: rules.length,
  });
  return { ok: codes.length === 0, missing: codes.map((code) => labels[code]) };
}

/** Immediate effect confirmation copy, mirroring the original dialog. */
export function effectText(effect: ReturnType<typeof immediateAutomationEffect>): string | null {
  if (effect.kind === 'none') return null;
  if (effect.kind === 'merge-pr') {
    return tp('Enabling auto-merge will merge PR #{number} immediately once gates pass.', { number: effect.pullNumber });
  }
  return tp('Enabling auto-create will create the PR immediately ({count} new commits).', { count: effect.aheadBy });
}

/** Deployment warning copy. The codes come from the ported pure validator. */
export function deploymentWarningText(warning: DeploymentConfigurationWarning): string {
  switch (warning.code) {
    case 'no-deployments':
      return t('No deployment gates — the deployment gate is not holding this stage');
    case 'actions-unavailable':
      return t('Could not read GitHub Actions workflows — existing gates are kept as configured');
    case 'workflow-not-found':
      return tp('Workflow not found in this repository: {value}', { value: warning.value ?? '' });
    case 'environment-missing':
      return t('GitHub Environment is empty — leave it blank only when the repository has none');
    case 'environment-not-found':
      return tp('GitHub Environment not found in this repository: {value}', { value: warning.value ?? '' });
    case 'health-path-invalid':
      return t('Health check path must start with /');
    case 'rollback-workflow-not-found':
      return tp('Rollback workflow not found in this repository: {value}', { value: warning.value ?? '' });
    default:
      return warning.code;
  }
}

export function deploymentProviderName(provider: DeploymentConfig['provider']): string {
  return provider === 'vercel' ? 'Vercel' : 'Cloudflare Pages';
}

export function defaultDeploymentFor(workflow: Workflow): DeploymentConfig {
  const target = workflow.stages[workflow.stages.length - 1]?.target || 'main';
  const existing = deploymentConfigs(workflow).filter((deployment) => deployment.target === target);
  const provider: DeploymentConfig['provider'] = existing.some((deployment) => deployment.provider === 'vercel') ? 'cloudflare' : 'vercel';
  return {
    target,
    provider,
    workflowName: provider === 'vercel' ? 'Deploy frontend to Vercel' : 'Deploy frontend to Cloudflare Pages',
    environment: target === 'main' ? 'production' : 'preview',
  };
}
