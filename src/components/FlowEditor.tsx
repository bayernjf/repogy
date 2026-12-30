// Flow editor (Phase 3, P3-4 + P3-7; P3-10/P3-11): edits an existing flow's
// identity, step routes, automation toggles, deployment gates, recovery
// policy and repository binding. The automation mutations use the ported
// pure helpers (setStageAutoCreate/AutoMerge/AutoAdvance) and the toggle
// confirmation mirrors the original confirmImmediateAutomation interaction:
// flipping a switch computes the immediate effect on the persisted projection
// and asks before it saves.
//
// Repository changes intentionally leave the existing flow untouched: a flow
// is bound to one repository, so switching turns the draft into a new flow
// (the original confirmRepositorySwitch semantics).
import { useEffect, useMemo, useState } from 'react';
import { useConfirm, useToast } from './ui';
import GenerationRulesModal from './GenerationRulesModal';
import { errorMessage } from '../lib/errors';
import {
  setStageAutoCreate,
  setStageAutoMerge,
  setStageAutoAdvance,
  setStageRouteMode,
  addStage,
  removeStage,
  reorderStages,
  addDeployment,
  removeDeployment,
  replaceDeployment,
  createWorkflow,
  deploymentConfigs,
  deploymentConfigurationWarnings,
  deploymentSuggestions,
  syncedDeployments,
  type DeploymentConfig,
  type Workflow,
} from '../lib/automation/workflow';
import { immediateAutomationEffect } from '../lib/automation/workflow';
import { projectedStageStatus } from '../lib/automation/projected-stage';
import { matchingStageProjections } from '../lib/automation/workflow';
import {
  fetchDeploymentOptions,
  saveWorkflowToServer,
  deleteAiCredential,
  fetchAiCredential,
  fetchGenerationRules,
  saveAiCredential,
  testSavedAiCredential,
  type AiAutomationCredential,
  type DeploymentOptions,
  type GenerationRuleRow,
} from '../api/flows';
import type { BoardState } from '../lib/automation/flows-board';
import { usePreferences } from '../app-state/preferences-provider';
import { useBranches } from '../hooks/use-branches';
import { t, tp } from '../i18n';
import {
  stageKey,
  automationPrerequisites,
  effectText,
  deploymentProviderName,
  defaultDeploymentFor,
  type EditorStage,
} from './flow-editor-helpers';
import {
  FlowEditorHeader,
  PrerequisitesNotice,
  FlowIdentityFields,
  StageList,
  DeploymentGatesSection,
  RecoveryPolicySection,
  AiCredentialSection,
} from './flow-editor-sections';

export default function FlowEditor({ workflow, initialDraft, state, inbox, onClose, onSaved }: {
  /** Existing flow to edit; omit for create mode with initialDraft pre-seeded. */
  workflow?: Workflow;
  initialDraft?: Workflow;
  state: BoardState;
  inbox?: import('../api/flows').InboxPayload;
  onClose: () => void;
  onSaved: (saved: Workflow) => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const initial = useMemo(
    () => structuredClone(workflow ?? initialDraft ?? createWorkflow('', 'dev', 'main')),
    // The caller supplies one stable draft for the lifetime of the editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [draft, setDraft] = useState<Workflow>(initial);
  const [createMode, setCreateMode] = useState(workflow === undefined);
  const { pat, hasServerPat } = usePreferences();
  const branches = useBranches(pat, hasServerPat, draft.repository);
  // Existing flows open with every step form folded; a new flow keeps its
  // first step open so the user can start typing immediately (#5/#6).
  const [expandedStages, setExpandedStages] = useState<Set<string>>(() => new Set(
    workflow ? [] : initial.stages.map((stage, index) => stageKey(stage, index)),
  ));
  const [addRouteMode, setAddRouteMode] = useState<'sequential' | 'independent' | 'wait-for'>('sequential');
  const [addWaitFor, setAddWaitFor] = useState<number[]>([]);
  const [repositoryInput, setRepositoryInput] = useState(initial.repository);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [options, setOptions] = useState<DeploymentOptions | null>(null);
  const [optionsError, setOptionsError] = useState('');
  const [deploymentFormOpen, setDeploymentFormOpen] = useState(false);
  const [deploymentEditIndex, setDeploymentEditIndex] = useState<number | null>(null);
  const [deploymentDraft, setDeploymentDraft] = useState<DeploymentConfig | null>(null);
  const [ai, setAi] = useState<AiAutomationCredential>(null);
  const [rules, setRules] = useState<GenerationRuleRow[]>([]);
  const [rulesVersion, setRulesVersion] = useState(0);
  const [rulesOpen, setRulesOpen] = useState(false);
  const prerequisites = useMemo(() => automationPrerequisites(inbox, ai, rules), [inbox, ai, rules]);

  useEffect(() => {
    if (!/^[^/\s]+\/[^/\s]+$/.test(draft.repository)) {
      setOptions(null);
      setOptionsError('');
      return undefined;
    }
    let cancelled = false;
    fetchDeploymentOptions(draft.repository)
      .then((next) => {
        if (cancelled) return;
        setOptions(next);
        setOptionsError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setOptions(null);
        setOptionsError(errorMessage(err));
      });
    return () => { cancelled = true; };
  }, [draft.repository]);

  useEffect(() => {
    fetchAiCredential().then((res) => setAi(res.credential)).catch(() => setAi(null));
    fetchGenerationRules().then((res) => setRules(res.rules)).catch(() => setRules([]));
  }, [rulesVersion]);


  function patchStage(stageIndex: number, patch: (stage: EditorStage) => EditorStage) {
    setDraft((current) => ({
      ...current,
      stages: current.stages.map((stage, index) => (index === stageIndex ? patch(stage) : stage)),
    }));
  }

  function updateRouteMode(stageIndex: number, kind: 'sequential' | 'independent' | 'wait-for') {
    setDraft((current) => setStageRouteMode(
      current,
      stageIndex,
      kind === 'wait-for'
        ? { kind: 'wait-for', waitFor: [stageIndex - 1] }
        : { kind },
    ));
  }

  function toggleWaitFor(stageIndex: number, dependency: number) {
    const currentStage = draft.stages[stageIndex];
    const current = currentStage?.waitFor ?? [];
    const next = current.includes(dependency)
      ? current.filter((index) => index !== dependency)
      : [...current, dependency];
    if (!next.length) {
      toast.error(t('Select at least one route to wait for.'));
      return;
    }
    setDraft((currentDraft) => setStageRouteMode(currentDraft, stageIndex, { kind: 'wait-for', waitFor: next }));
  }

  const [aiForm, setAiForm] = useState({
    baseUrl: '',
    model: '',
    apiKey: '',
    autoGeneratePrMessage: true,
    autoConfirmPrCreation: true,
  });

  // Prefill the form from the saved credential (key stays masked server side).
  useEffect(() => {
    if (ai?.configured) {
      setAiForm((current) => ({
        ...current,
        baseUrl: ai.baseUrl ?? current.baseUrl,
        model: ai.model ?? current.model,
        autoGeneratePrMessage: ai.autoGeneratePrMessage ?? current.autoGeneratePrMessage,
        autoConfirmPrCreation: ai.autoConfirmPrCreation ?? current.autoConfirmPrCreation,
      }));
    }
  }, [ai]);

  async function saveAi() {
    setSaving(true);
    setError('');
    try {
      const res = await saveAiCredential({
        baseUrl: aiForm.baseUrl.trim(),
        model: aiForm.model.trim(),
        apiKey: aiForm.apiKey.trim(),
        autoGeneratePrMessage: aiForm.autoGeneratePrMessage,
        autoConfirmPrCreation: aiForm.autoConfirmPrCreation,
      });
      setAi(res.credential);
      setAiForm((current) => ({ ...current, apiKey: '' }));
      toast.notify(t('AI credential saved'));
    } catch (err) {
      const message = errorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function testAi() {
    setSaving(true);
    setError('');
    try {
      const res = await testSavedAiCredential();
      toast.notify(`${t('AI credential test ok')} · ${res.model ?? ''}`);
    } catch (err) {
      const message = errorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function removeAi() {
    setSaving(true);
    setError('');
    try {
      await deleteAiCredential();
      setAi(null);
      toast.notify(t('AI credential deleted'));
    } catch (err) {
      const message = errorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleAutomation(stageIndex: number, toggle: 'create' | 'merge' | 'advance', enabling: boolean) {
    const stage = draft.stages[stageIndex];
    const projection = matchingStageProjections(draft, stageIndex, state.states)[0];
    const status = projection ? projectedStageStatus({
      repository: draft.repository,
      pullState: projection.pullState ?? '',
      checksState: projection.checksState ?? '',
      pullNumber: projection.pullNumber ?? null,
      headSha: null,
      mergedAt: null,
      checksPassed: projection.checksPassed ?? 0,
      checksTotal: projection.checksTotal ?? 0,
      approvals: 0,
      requiredApprovals: 0,
      mergeable: null,
      mergeableState: null,
    }) : null;

    // P3-7: 勾选即动作确认 — compute what enabling would do right now and
    // ask before it happens.
    const effect = immediateAutomationEffect({
      toggle: toggle === 'advance' ? 'merge' : toggle,
      enabling,
      stage: { source: stage.source, target: stage.target },
      status: status ? { kind: status.kind, aheadBy: status.aheadBy, pr: status.pr ?? null } : null,
      unlocked: true,
      triggerMinCommits: stage.automation?.triggerMinCommits,
    });
    const effectCopy = effectText(effect);
    if (effectCopy) {
      // eslint-disable-next-line no-alert
      const confirmed = await confirm({ title: t('Automation immediate effect'), detail: `${effectCopy}\n\n${t('Continue?')}` });
      if (!confirmed) return;
    }

    // Automation composition goes through the ported pure helpers, which
    // build the literal-union shapes correctly. Upstream pins a generation
    // rule (name+content) on enable — the editor offers the migrated rule
    // library; without a library entry the toggle is refused (the pure
    // helper also refuses, mirroring upstream). Enabling auto-create also
    // requires the AI credential (M-E5): the message draft comes from it.
    let rule: { name: string; content: string } | undefined;
    if (toggle === 'create' && enabling) {
      const pinned = stage.automation?.generationRule;
      if (pinned?.content) {
        rule = { name: pinned.name, content: pinned.content };
      } else if (rules.length) {
        const picked = window.prompt(
          `${t('pick a generation rule for this step')}\n\n${rules.map((r, i) => `${i + 1}. ${r.label}`).join('\n')}\n\n${t('enter the number, or leave empty to cancel')}`,
          '1',
        );
        const index = Number(picked) - 1;
        if (!picked || Number.isNaN(index) || !rules[index]) return;
        rule = { name: rules[index].label, content: rules[index].content };
      } else {
        toast.error(t('no generation rules in the library — add one to pr_helper_generation_rules first'));
        return;
      }
      if (!ai?.configured) {
        toast.error(t('AI credential not configured — auto-create needs it to draft the PR message'));
        return;
      }
    }
    setDraft((current) => {
      if (toggle === 'create') {
        return setStageAutoCreate(current, stageIndex, enabling, rule, stage.automation?.triggerMinCommits || 1);
      }
      if (toggle === 'merge') return setStageAutoMerge(current, stageIndex, enabling);
      return setStageAutoAdvance(current, stageIndex, enabling);
    });
  }

  const deploymentWarnings = useMemo(
    () => deploymentConfigurationWarnings(draft, {
      actionsLoaded: options?.actionsAvailable ?? false,
      actionWorkflows: options?.workflows ?? [],
      environmentsLoaded: options?.environmentsAvailable ?? false,
      environments: options?.environments ?? [],
    }),
    [draft, options],
  );
  const configuredDeployments = useMemo(() => deploymentConfigs(draft), [draft]);
  const deploymentTargets = useMemo(
    () => [...new Set([...draft.stages.map((stage) => stage.target), ...configuredDeployments.map((deployment) => deployment.target)])],
    [draft.stages, configuredDeployments],
  );
  const suggestions = useMemo(
    () => (options?.actionsAvailable ? deploymentSuggestions(draft, options.workflows, options.environments) : []),
    [draft, options],
  );
  const generalDeploymentWarnings = deploymentWarnings.filter((warning) => warning.deploymentIndex === undefined);
  const rowDeploymentWarnings = (index: number) => deploymentWarnings.filter((warning) => warning.deploymentIndex === index);

  function openAddDeployment() {
    setDeploymentEditIndex(null);
    setDeploymentDraft(defaultDeploymentFor(draft));
    setDeploymentFormOpen(true);
  }

  function openEditDeployment(index: number) {
    setDeploymentEditIndex(index);
    setDeploymentDraft({ ...configuredDeployments[index] });
    setDeploymentFormOpen(true);
  }

  function updateDeploymentDraft(patch: Partial<DeploymentConfig>) {
    setDeploymentDraft((current) => ({ ...(current ?? defaultDeploymentFor(draft)), ...patch }));
  }

  function submitDeployment() {
    if (!deploymentDraft) return;
    const deployment: DeploymentConfig = {
      ...deploymentDraft,
      workflowName: deploymentDraft.workflowName.trim(),
      githubEnvironment: deploymentDraft.githubEnvironment?.trim() || undefined,
      healthCheckPath: deploymentDraft.healthCheckPath?.trim() || undefined,
      rollbackWorkflowName: deploymentDraft.rollbackWorkflowName?.trim() || undefined,
    };
    if (!deployment.workflowName) {
      toast.error(t('Deployment workflow name is required'));
      return;
    }
    if (deployment.healthCheckPath && !deployment.healthCheckPath.startsWith('/')) {
      toast.error(t('Health check path must start with /'));
      return;
    }
    if (configuredDeployments.some((current, index) => index !== deploymentEditIndex && current.target === deployment.target && current.provider === deployment.provider)) {
      toast.error(t('This target and provider already have a deployment gate'));
      return;
    }
    setDraft((current) => (deploymentEditIndex === null
      ? addDeployment(current, deployment)
      : replaceDeployment(current, deploymentEditIndex, deployment)));
    setDeploymentFormOpen(false);
    setDeploymentEditIndex(null);
    setDeploymentDraft(null);
    toast.notify(t(deploymentEditIndex === null ? 'Deployment gate added' : 'Deployment gate updated'));
  }

  function removeDeploymentAt(index: number) {
    const removed = configuredDeployments[index];
    setDraft((current) => removeDeployment(current, index));
    setDeploymentFormOpen(false);
    setDeploymentEditIndex(null);
    setDeploymentDraft(null);
    if (!removed) {
      toast.notify(t('Deployment gate removed'));
      return;
    }
    toast.notify(tp('Removed {provider} · {target}', { provider: deploymentProviderName(removed.provider), target: removed.target }), 'info', {
      label: t('undo'),
      onAction: () => {
        setDraft((current) => {
          const deployments = [...deploymentConfigs(current)];
          deployments.splice(Math.min(index, deployments.length), 0, removed);
          return { ...current, deployments };
        });
        toast.notify(t('Deployment gate restored'));
      },
    });
  }

  function syncDeployments() {
    if (!options?.actionsAvailable) {
      toast.error(t('Cannot sync deployment gates while GitHub Actions workflows are unavailable'));
      return;
    }
    const before = deploymentConfigs(draft);
    const next = syncedDeployments(draft, options.workflows, options.environments, true);
    const kept = next.filter((deployment) => before.some((candidate) => candidate.target === deployment.target
      && candidate.provider === deployment.provider
      && candidate.workflowName === deployment.workflowName));
    const removedCount = before.length - kept.length;
    const addedCount = next.length - kept.length;
    if (!removedCount && !addedCount) {
      toast.notify(t('Deployment gates already match the repository'));
      return;
    }
    setDraft((current) => ({ ...current, deployments: next }));
    toast.notify(tp('Synced from the repository: kept {kept}, added {added}, removed {removed}', { kept: kept.length, added: addedCount, removed: removedCount }), 'info', {
      label: t('undo'),
      onAction: () => {
        setDraft((current) => ({ ...current, deployments: before }));
        toast.notify(t('Deployment gates restored'));
      },
    });
  }

  function applySuggestion(index: number) {
    const suggestion = suggestions[index];
    if (!suggestion) return;
    setDeploymentEditIndex(null);
    setDeploymentDraft(suggestion);
    setDeploymentFormOpen(true);
  }

  async function switchRepository() {
    const repository = repositoryInput.trim();
    if (repository === draft.repository) return;
    if (!/^[^/\s]+\/[^/\s]+$/.test(repository)) {
      toast.error(t('Repository must be owner/repo'));
      return;
    }
    // A flow is bound to one repository. Replacing it in place would silently
    // move the original flow's history onto another repository, so the
    // original stays untouched and the draft becomes a new flow.
    // eslint-disable-next-line no-alert
    const confirmed = await confirm(tp('Change this flow to {repository}? A new flow will be created; the original flow stays unchanged.', { repository }));
    if (!confirmed) return;
    const next = createWorkflow(repository, draft.stages[0]?.source || 'dev', draft.stages[0]?.target || 'main', draft.name || repository, []);
    setDraft(next);
    setCreateMode(true);
    setRepositoryInput(repository);
    setDeploymentFormOpen(false);
    setDeploymentDraft(null);
    toast.notify(t('New flow started for the new repository — the original flow was left unchanged'));
  }

  async function save() {
    if (!createMode && repositoryInput.trim() !== draft.repository) {
      toast.error(t('Confirm the repository change first'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = await saveWorkflowToServer(draft);
      toast.notify(t('Workflow saved'));
      onSaved(saved);
      onClose();
    } catch (err) {
      const message = errorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flow-editor-page">
      <FlowEditorHeader
        repository={draft.repository}
        createMode={createMode}
        saving={saving}
        onClose={onClose}
        onSave={() => void save()}
      />

      {error ? <div className="drawer-error">{error}</div> : null}

      <PrerequisitesNotice missing={prerequisites.missing} />

      <FlowIdentityFields
        name={draft.name}
        repository={draft.repository}
        repositoryInput={repositoryInput}
        createMode={createMode}
        showSwitchNotice={!createMode && repositoryInput.trim() !== draft.repository}
        onNameChange={(name) => setDraft((current) => ({ ...current, name }))}
        onRepositoryChange={(value) => {
          setRepositoryInput(value);
          if (createMode) setDraft((current) => ({ ...current, repository: value }));
        }}
        onSwitchRepository={() => void switchRepository()}
      />

      <StageList
        stages={draft.stages}
        branches={branches}
        expandedStages={expandedStages}
        automationEnabled={prerequisites.ok}
        addRouteMode={addRouteMode}
        addWaitFor={addWaitFor}
        onToggleExpanded={(key) => setExpandedStages((current) => {
          const next = new Set(current);
          if (next.has(key)) next.delete(key);
          else next.add(key);
          return next;
        })}
        onPatchStage={patchStage}
        onUpdateRouteMode={updateRouteMode}
        onToggleWaitFor={toggleWaitFor}
        onToggleAutomation={(index, toggle, enabling) => void toggleAutomation(index, toggle, enabling)}
        onThresholdChange={(index, threshold) => {
          const currentStage = draft.stages[index];
          const rule = currentStage?.automation?.generationRule;
          if (!rule?.content) {
            toast.error(t('rule content not stored locally — automation editing needs the rule library (M-E)'));
            return;
          }
          setDraft((current) => setStageAutoCreate(
            current,
            index,
            current.stages[index]?.automation?.autoCreatePullRequest === true,
            { name: rule.name, content: rule.content! },
            threshold,
          ));
        }}
        onRemoveStage={(index) => setDraft((current) => removeStage(current, index))}
        onMoveStep={(index, targetIndex) => setDraft((current) => reorderStages(current, index, targetIndex))}
        onAddRouteModeChange={(mode) => {
          setAddRouteMode(mode);
          setAddWaitFor(mode === 'wait-for' ? [draft.stages.length - 1] : []);
        }}
        onAddWaitForToggle={(candidateIndex) => setAddWaitFor((current) => current.includes(candidateIndex)
          ? current.filter((index) => index !== candidateIndex)
          : [...current, candidateIndex])}
        onAddStage={() => {
          setDraft((current) => addStage(
            current,
            'feature',
            current.stages[current.stages.length - 1]?.target || 'main',
            addRouteMode === 'independent',
            addRouteMode === 'wait-for' ? addWaitFor : [],
          ));
          setAddRouteMode('sequential');
          setAddWaitFor([]);
          setExpandedStages(new Set());
        }}
      />

      <DeploymentGatesSection
        options={options}
        optionsError={optionsError}
        generalWarnings={generalDeploymentWarnings}
        deployments={configuredDeployments}
        targets={deploymentTargets}
        suggestions={suggestions}
        formOpen={deploymentFormOpen}
        editIndex={deploymentEditIndex}
        draftDeployment={deploymentDraft}
        rowWarnings={rowDeploymentWarnings}
        onOpenAdd={openAddDeployment}
        onOpenEdit={openEditDeployment}
        onUpdateDraft={updateDeploymentDraft}
        onSubmit={submitDeployment}
        onRemove={removeDeploymentAt}
        onSync={syncDeployments}
        onApplySuggestion={applySuggestion}
        onCancelForm={() => { setDeploymentFormOpen(false); setDeploymentDraft(null); setDeploymentEditIndex(null); }}
      />

      <AiCredentialSection
        ai={ai}
        aiForm={aiForm}
        saving={saving}
        onFieldChange={(patch) => setAiForm((current) => ({ ...current, ...patch }))}
        onSave={() => void saveAi()}
        onTest={() => void testAi()}
        onRemove={() => void removeAi()}
        onManageRules={() => setRulesOpen(true)}
      />

      <RecoveryPolicySection
        maxRetries={draft.recoveryPolicy?.maxRetries ?? 3}
        cooldownSeconds={draft.recoveryPolicy?.cooldownSeconds ?? 900}
        onMaxRetriesChange={(value) => setDraft((current) => ({
          ...current,
          recoveryPolicy: { ...(current.recoveryPolicy ?? { cooldownSeconds: 900 }), maxRetries: value },
        }))}
        onCooldownSecondsChange={(value) => setDraft((current) => ({
          ...current,
          recoveryPolicy: { maxRetries: current.recoveryPolicy?.maxRetries ?? 3, cooldownSeconds: value },
        }))}
      />

      {rulesOpen ? (
        <GenerationRulesModal onClose={() => setRulesVersion((v) => v + 1)} />
      ) : null}
    </div>
  );
}

