// Presentational sections for FlowEditor, extracted from FlowEditor.tsx so the
// editor stays an orchestrator. These receive state via props and report
// changes back through callbacks; they hold no editor state themselves.
import { t, tp } from '../i18n';
import type { AiAutomationCredential, DeploymentOptions } from '../api/flows';
import BranchPicker from './BranchPicker';
import {
  stageKey,
  routeModeKind,
  routeModeBadge,
  deploymentWarningText,
  deploymentProviderName,
  type EditorStage,
} from './flow-editor-helpers';
import type {
  DeploymentConfig,
  DeploymentConfigurationWarning,
  Workflow,
} from '../lib/automation/workflow';

export type AiForm = {
  baseUrl: string;
  model: string;
  apiKey: string;
  autoGeneratePrMessage: boolean;
  autoConfirmPrCreation: boolean;
};

export function FlowEditorHeader({ repository, createMode, saving, onClose, onSave }: {
  repository: string;
  createMode: boolean;
  saving: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <section className="page-head editor-head">
      <button type="button" className="ghost" onClick={onClose}>← {t('Back')}</button>
      <div className="detail-head-main">
        <p className="detail-eyebrow">{repository || t('New flow')}</p>
        <h1>{createMode ? t('New flow') : t('Edit flow')}</h1>
      </div>
      <button
        type="button"
        className="drawer-btn primary"
        disabled={saving}
        onClick={onSave}
      >
        {saving ? t('Saving…') : t('Save')}
      </button>
    </section>
  );
}

export function PrerequisitesNotice({ missing }: { missing: string[] }) {
  if (!missing.length) return null;
  return (
    <details className="compact-notice">
      <summary>{t('Automation prerequisites unmet — automation toggles are disabled')}</summary>
      {missing.map((item, index) => <p key={index}>{item}</p>)}
    </details>
  );
}

export function FlowIdentityFields({ name, repository, repositoryInput, createMode, showSwitchNotice, onNameChange, onRepositoryChange, onSwitchRepository }: {
  name: string;
  repository: string;
  repositoryInput: string;
  createMode: boolean;
  showSwitchNotice: boolean;
  onNameChange: (name: string) => void;
  onRepositoryChange: (value: string) => void;
  onSwitchRepository: () => void;
}) {
  return (
    <section className="editor-card">
      <label className="editor-label">
        {t('Flow name')}
        <input
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
        />
      </label>
      <label className="editor-label">
        {t('Repository')}
        <input
          value={createMode ? repository : repositoryInput}
          placeholder={t('owner/repo')}
          onChange={(event) => onRepositoryChange(event.target.value)}
        />
      </label>
      {showSwitchNotice ? (
        <div className="compact-notice">
          <p>{t('A flow is bound to one repository. Changing it creates a new flow and leaves the original unchanged.')}</p>
          <button type="button" className="drawer-btn small" onClick={onSwitchRepository}>
            {t('Change repository and create a new flow')}
          </button>
        </div>
      ) : null}
    </section>
  );
}

export function RecoveryPolicySection({ maxRetries, cooldownSeconds, onMaxRetriesChange, onCooldownSecondsChange }: {
  maxRetries: number;
  cooldownSeconds: number;
  onMaxRetriesChange: (value: number) => void;
  onCooldownSecondsChange: (value: number) => void;
}) {
  return (
    <section className="editor-card">
      <span className="drawer-label">{t('Recovery policy')}</span>
      <div className="editor-recovery">
        <label>
          {t('max retries')}
          <input
            type="number"
            min={0}
            max={10}
            value={maxRetries}
            onChange={(event) => onMaxRetriesChange(Math.max(0, Number(event.target.value) || 0))}
          />
        </label>
        <label>
          {t('cooldown seconds')}
          <input
            type="number"
            min={0}
            max={86400}
            value={cooldownSeconds}
            onChange={(event) => onCooldownSecondsChange(Math.max(0, Number(event.target.value) || 0))}
          />
        </label>
      </div>
    </section>
  );
}

export function AiCredentialSection({ ai, aiForm, saving, onFieldChange, onSave, onTest, onRemove, onManageRules }: {
  ai: AiAutomationCredential;
  aiForm: AiForm;
  saving: boolean;
  onFieldChange: (patch: Partial<AiForm>) => void;
  onSave: () => void;
  onTest: () => void;
  onRemove: () => void;
  onManageRules: () => void;
}) {
  return (
    <section className="editor-card">
      <span className="drawer-label">{t('AI automation credential')}</span>
      <p className="editor-hint">{ai?.configured ? tp('configured · model {model} · key {mask}', { model: ai.model ?? '—', mask: ai.keyMask ?? '—' }) : t('not configured — required to draft auto-created PR messages')}</p>
      <div className="editor-recovery editor-grow-row">
        <label>
          {t('base URL')}
          <input
            value={aiForm.baseUrl}
            onChange={(event) => onFieldChange({ baseUrl: event.target.value })}
            placeholder="https://api.openai.com/v1"
          />
        </label>
        <label>
          {t('model')}
          <input
            value={aiForm.model}
            onChange={(event) => onFieldChange({ model: event.target.value })}
            placeholder="gpt-4o-mini"
          />
        </label>
        <label className="editor-grow">
          {t('API key')}
          <input
            type="password"
            value={aiForm.apiKey}
            onChange={(event) => onFieldChange({ apiKey: event.target.value })}
            placeholder={ai?.configured ? t('leave empty to keep the saved key') : 'sk-…'}
          />
        </label>
      </div>
      <div className="editor-automation">
        <label className="editor-toggle">
          <input
            type="checkbox"
            checked={aiForm.autoGeneratePrMessage}
            onChange={(event) => onFieldChange({ autoGeneratePrMessage: event.target.checked })}
          />
          {t('auto-generate PR message')}
        </label>
        <label className="editor-toggle">
          <input
            type="checkbox"
            checked={aiForm.autoConfirmPrCreation}
            onChange={(event) => onFieldChange({ autoConfirmPrCreation: event.target.checked })}
          />
          {t('auto-confirm PR creation')}
        </label>
        <button type="button" className="drawer-btn small" disabled={saving} onClick={onSave}>
          {t('save credential')}
        </button>
        <button type="button" className="drawer-btn small" disabled={!ai?.configured || saving} onClick={onTest}>
          {t('test saved credential')}
        </button>
        <button type="button" className="drawer-btn small" onClick={onManageRules}>
          {t('manage generation rules')}
        </button>
        {ai?.configured ? (
          <button type="button" className="drawer-btn small" disabled={saving} onClick={onRemove}>
            {t('delete credential')}
          </button>
        ) : null}
      </div>
    </section>
  );
}

export function StageList({ stages, branches, expandedStages, automationEnabled, addRouteMode, addWaitFor, onToggleExpanded, onPatchStage, onUpdateRouteMode, onToggleWaitFor, onToggleAutomation, onThresholdChange, onRemoveStage, onMoveStep, onAddRouteModeChange, onAddWaitForToggle, onAddStage }: {
  stages: Workflow['stages'];
  branches: string[] | null;
  expandedStages: Set<string>;
  automationEnabled: boolean;
  addRouteMode: 'sequential' | 'independent' | 'wait-for';
  addWaitFor: number[];
  onToggleExpanded: (key: string) => void;
  onPatchStage: (index: number, patch: (stage: EditorStage) => EditorStage) => void;
  onUpdateRouteMode: (index: number, kind: 'sequential' | 'independent' | 'wait-for') => void;
  onToggleWaitFor: (index: number, dependency: number) => void;
  onToggleAutomation: (index: number, toggle: 'create' | 'merge' | 'advance', enabling: boolean) => void;
  onThresholdChange: (index: number, threshold: number) => void;
  onRemoveStage: (index: number) => void;
  onMoveStep: (index: number, targetIndex: number) => void;
  onAddRouteModeChange: (mode: 'sequential' | 'independent' | 'wait-for') => void;
  onAddWaitForToggle: (candidateIndex: number) => void;
  onAddStage: () => void;
}) {
  return (
    <section className="editor-card">
      <span className="drawer-label">{t('Steps')}</span>
      {stages.map((stage, index) => {
        const key = stageKey(stage, index);
        const expanded = expandedStages.has(key);
        return (
        <article key={key} className={`editor-stage${expanded ? ' is-open' : ''}`}>
          <button
            type="button"
            className="editor-stage-head"
            aria-expanded={expanded}
            onClick={() => onToggleExpanded(key)}
          >
            <span className="step-index">{index + 1}</span>
            <b>{stage.source} → {stage.target}</b>
            {routeModeBadge(stage) ? <small className="editor-route-badge">{routeModeBadge(stage)}</small> : null}
            <span className="editor-stage-toggle">{t(expanded ? 'collapse' : 'expand')}</span>
          </button>
          {expanded ? (
          <div className="editor-stage-fields">
          <div className="editor-stage-body">
            <label>
              {t('source branch')}
              <BranchPicker
                value={stage.source}
                onChange={(value) => onPatchStage(index, (current) => ({ ...current, source: value }))}
                branches={branches}
                placeholder="feature/*"
                disabled={stage.source.includes('*')}
                ariaLabel={t('source branch')}
              />
            </label>
            <span className="editor-arrow">→</span>
            <label>
              {t('target branch')}
              <BranchPicker
                value={stage.target}
                onChange={(value) => onPatchStage(index, (current) => ({ ...current, target: value }))}
                branches={branches}
                ariaLabel={t('target branch')}
              />
            </label>
          </div>
          <div className="editor-route-mode">
            <label>
              {t('Route trigger condition')}
              <select
                value={routeModeKind(stage)}
                onChange={(event) => onUpdateRouteMode(index, event.target.value as 'sequential' | 'independent' | 'wait-for')}
              >
                <option value="sequential">{t('Wait for the previous step to merge')}</option>
                <option value="independent">{t('Independent route, does not wait for the previous step')}</option>
                <option value="wait-for" disabled={index === 0}>{t('Wait for selected routes')}</option>
              </select>
            </label>
            {routeModeKind(stage) === 'wait-for' ? (
              <fieldset className="editor-route-dependencies">
                <legend>{t('Release convergence gate (optional)')}</legend>
                <small>{t('This PR can be created only after every selected route merges and its post-merge Actions pass.')}</small>
                <div>
                  {stages.slice(0, index).map((candidate, candidateIndex) => (
                    <label key={candidate.stageId ?? candidateIndex}>
                      <input
                        type="checkbox"
                        checked={Boolean(stage.waitFor?.includes(candidateIndex))}
                        disabled={Boolean(stage.waitFor?.length === 1 && stage.waitFor?.includes(candidateIndex))}
                        onChange={() => onToggleWaitFor(index, candidateIndex)}
                      />
                      <span>{candidate.source} → {candidate.target}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
          </div>
          <div className="editor-automation">
            <label className="editor-toggle">
              <input
                type="checkbox"
                checked={stage.automation?.autoCreatePullRequest === true}
                disabled={!automationEnabled}
                onChange={(event) => onToggleAutomation(index, 'create', event.target.checked)}
              />
              {t('auto-create')}
              <input
                type="number"
                min={1}
                max={20}
                value={stage.automation?.triggerMinCommits || 1}
                className="editor-threshold"
                disabled={!automationEnabled || stage.automation?.autoCreatePullRequest !== true}
                onChange={(event) => onThresholdChange(index, Math.min(20, Math.max(1, Number(event.target.value) || 1)))}
              />
            </label>
            <label className="editor-toggle">
              <input
                type="checkbox"
                checked={stage.automation?.autoMergePullRequest === true}
                disabled={!automationEnabled}
                onChange={(event) => onToggleAutomation(index, 'merge', event.target.checked)}
              />
              {t('auto-merge')}
            </label>
            <label className="editor-toggle">
              <input
                type="checkbox"
                checked={(stage.automation as { autoAdvanceNext?: true } | undefined)?.autoAdvanceNext === true}
                disabled={!automationEnabled}
                onChange={(event) => onToggleAutomation(index, 'advance', event.target.checked)}
              />
              {t('auto-advance')}
            </label>
            {stages.length > 1 ? (
              <button type="button" className="drawer-btn small" onClick={() => onRemoveStage(index)}>
                {t('remove step')}
              </button>
            ) : null}
          </div>
          {stages.length > 1 ? (
            <div className="editor-stage-order">
              <span>{t('step order')}</span>
              <button type="button" className="drawer-btn small" aria-label={t('move step up')} disabled={index === 0} onClick={() => onMoveStep(index, index - 1)}>
                ↑
              </button>
              <button type="button" className="drawer-btn small" aria-label={t('move step down')} disabled={index === stages.length - 1} onClick={() => onMoveStep(index, index + 1)}>
                ↓
              </button>
            </div>
          ) : null}
          </div>
          ) : null}
        </article>
        );
      })}
      <div className="editor-add-stage">
        <label>
          {t('Route trigger condition')}
          <select
            value={addRouteMode}
            onChange={(event) => onAddRouteModeChange(event.target.value as 'sequential' | 'independent' | 'wait-for')}
          >
            <option value="sequential">{t('Wait for the previous step to merge')}</option>
            <option value="independent">{t('Independent route, does not wait for the previous step')}</option>
            <option value="wait-for" disabled={stages.length === 0}>{t('Wait for selected routes')}</option>
          </select>
        </label>
        {addRouteMode === 'wait-for' ? (
          <fieldset className="editor-route-dependencies">
            <legend>{t('Release convergence gate (optional)')}</legend>
            <small>{t('This PR can be created only after every selected route merges and its post-merge Actions pass.')}</small>
            <div>
              {stages.map((stage, candidateIndex) => (
                <label key={stage.stageId ?? candidateIndex}>
                  <input
                    type="checkbox"
                    checked={addWaitFor.includes(candidateIndex)}
                    onChange={() => onAddWaitForToggle(candidateIndex)}
                  />
                  <span>{stage.source} → {stage.target}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        <button
          type="button"
          className="drawer-btn"
          disabled={addRouteMode === 'wait-for' && !addWaitFor.length}
          onClick={onAddStage}
        >
          {t('add step')}
        </button>
      </div>
    </section>
  );
}

export function DeploymentGatesSection({ options, optionsError, generalWarnings, deployments, targets, suggestions, formOpen, editIndex, draftDeployment, rowWarnings, onOpenAdd, onOpenEdit, onUpdateDraft, onSubmit, onRemove, onSync, onApplySuggestion, onCancelForm }: {
  options: DeploymentOptions | null;
  optionsError: string;
  generalWarnings: DeploymentConfigurationWarning[];
  deployments: DeploymentConfig[];
  targets: string[];
  suggestions: DeploymentConfig[];
  formOpen: boolean;
  editIndex: number | null;
  draftDeployment: DeploymentConfig | null;
  rowWarnings: (index: number) => DeploymentConfigurationWarning[];
  onOpenAdd: () => void;
  onOpenEdit: (index: number) => void;
  onUpdateDraft: (patch: Partial<DeploymentConfig>) => void;
  onSubmit: () => void;
  onRemove: (index: number) => void;
  onSync: () => void;
  onApplySuggestion: (index: number) => void;
  onCancelForm: () => void;
}) {
  return (
    <section className="editor-card">
      <div className="editor-section-head">
        <span className="drawer-label">{t('Deployment gates')}</span>
        <button type="button" className="drawer-btn small" onClick={onOpenAdd}>
          {t('add deployment gate')}
        </button>
        <button type="button" className="drawer-btn small" disabled={!options?.actionsAvailable} onClick={onSync}>
          {t('sync gates')}
        </button>
      </div>
      <p className="editor-hint">
        {t('Track the managed repository’s GitHub Actions deployments. The provider is only a label; Repogy itself is not deployed to Vercel or Cloudflare.')}
      </p>
      {optionsError ? <p className="editor-hint error">{optionsError}</p> : null}
      {generalWarnings.length ? (
        <ul className="deployment-config-warnings">
          {generalWarnings.map((warning, index) => <li key={`general-${index}`}>{deploymentWarningText(warning)}</li>)}
        </ul>
      ) : null}
      {deployments.length ? (
        <div className="deployment-config-list">
          {deployments.map((deployment, index) => {
            const warnings = rowWarnings(index);
            return (
              <article key={`${deployment.target}:${deployment.provider}:${index}`} className={`deployment-config-row${warnings.length ? ' has-warning' : ''}`}>
                <div className="deployment-config-main">
                  <b>{deployment.target}</b>
                  <span className="deployment-chip">{deploymentProviderName(deployment.provider)}</span>
                  <span className={`deployment-chip env-${deployment.environment}`}>{t(deployment.environment === 'production' ? 'production' : 'preview')}</span>
                  <small>
                    {deployment.workflowName}
                    {deployment.githubEnvironment ? ` · ${deployment.githubEnvironment}` : ''}
                    {deployment.healthCheckPath ? ` · ♥ ${deployment.healthCheckPath}` : ''}
                  </small>
                  {deployment.rollbackWorkflowName ? <small>↩ {deployment.rollbackWorkflowName}</small> : null}
                </div>
                {warnings.length ? (
                  <ul className="deployment-row-warnings">
                    {warnings.map((warning, warningIndex) => <li key={warningIndex}>{deploymentWarningText(warning)}</li>)}
                  </ul>
                ) : null}
                <div className="deployment-row-actions">
                  <button type="button" className="drawer-btn small" onClick={() => onOpenEdit(index)}>{t('edit')}</button>
                  <button type="button" className="drawer-btn small" onClick={() => onRemove(index)}>{t('remove')}</button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="drawer-empty">{t('No deployment gates configured')}</p>
      )}
      {suggestions.length ? (
        <div className="deployment-suggestions">
          <b>{t('Suggestions from this repository')}</b>
          {suggestions.map((suggestion, index) => (
            <div key={`${suggestion.target}:${suggestion.provider}:${index}`}>
              <small>{suggestion.target} · {deploymentProviderName(suggestion.provider)} · {suggestion.workflowName}</small>
              <button type="button" className="drawer-btn small" onClick={() => onApplySuggestion(index)}>{t('use')}</button>
            </div>
          ))}
        </div>
      ) : null}
      {formOpen && draftDeployment ? (
        <div className="deployment-add-form">
          <p className="editor-hint">{editIndex === null ? t('New deployment gate') : t('Edit deployment gate')}</p>
          <label className="editor-label">
            {t('Deployment workflow')}
            <input
              list="deployment-workflow-options"
              value={draftDeployment.workflowName}
              placeholder="Deploy frontend to Vercel"
              onChange={(event) => onUpdateDraft({ workflowName: event.target.value })}
            />
            <datalist id="deployment-workflow-options">
              {(options?.workflows ?? []).map((workflow) => <option key={workflow.path} value={workflow.name}>{workflow.path}</option>)}
            </datalist>
          </label>
          <div className="editor-grow-row">
            <label>
              {t('target branch')}
              <select value={draftDeployment.target} onChange={(event) => onUpdateDraft({ target: event.target.value })}>
                {targets.map((target) => <option key={target} value={target}>{target}</option>)}
              </select>
            </label>
            <label>
              {t('provider')}
              <select value={draftDeployment.provider} onChange={(event) => onUpdateDraft({ provider: event.target.value as DeploymentConfig['provider'] })}>
                <option value="vercel">Vercel</option>
                <option value="cloudflare">Cloudflare Pages</option>
              </select>
            </label>
            <label>
              {t('environment')}
              <select value={draftDeployment.environment} onChange={(event) => onUpdateDraft({ environment: event.target.value as DeploymentConfig['environment'] })}>
                <option value="preview">{t('preview')}</option>
                <option value="production">{t('production')}</option>
              </select>
            </label>
          </div>
          <details className="deployment-advanced" open={Boolean(draftDeployment.healthCheckPath || draftDeployment.rollbackWorkflowName || draftDeployment.githubEnvironment)}>
            <summary>{t('advanced')}</summary>
            <label className="editor-label">
              {t('GitHub Environment')}
              <input
                list="deployment-environment-options"
                value={draftDeployment.githubEnvironment ?? ''}
                placeholder={!options || !options.environmentsAvailable ? 'preview-vercel' : options.environments[0] ?? ''}
                onChange={(event) => onUpdateDraft({ githubEnvironment: event.target.value })}
              />
              <datalist id="deployment-environment-options">
                {(options?.environments ?? []).map((environment) => <option key={environment} value={environment} />)}
              </datalist>
              <small>
                {!options
                  ? t('Could not load GitHub Environments — leave blank to derive the conventional name')
                  : !options.environmentsAvailable
                    ? t('Could not load GitHub Environments — leave blank to derive the conventional name')
                    : options.environments.length
                      ? t('Choose one of the repository’s GitHub Environments, or leave blank to derive the conventional name')
                      : t('This repository has no GitHub Environments — leave blank')}
              </small>
            </label>
            <label className="editor-label">
              {t('health check path')}
              <input
                value={draftDeployment.healthCheckPath ?? ''}
                placeholder="/health"
                onChange={(event) => onUpdateDraft({ healthCheckPath: event.target.value })}
              />
              <small>{t('Optional. Must start with / and is probed after a successful deployment.')}</small>
            </label>
            <label className="editor-label">
              {t('rollback workflow')}
              <input
                list="deployment-workflow-options"
                value={draftDeployment.rollbackWorkflowName ?? ''}
                placeholder="Rollback production deployment"
                onChange={(event) => onUpdateDraft({ rollbackWorkflowName: event.target.value })}
              />
              <small>{t('Optional. The managed repository must already contain this workflow; Repogy dispatches it.')}</small>
            </label>
          </details>
          <div className="editor-automation">
            <button type="button" className="drawer-btn primary small" onClick={onSubmit}>
              {editIndex === null ? t('add gate') : t('save gate')}
            </button>
            <button type="button" className="drawer-btn small" onClick={onCancelForm}>
              {t('Cancel')}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
