export function cloneContract(c) {
    return { ...c, certainty: { ...(c.certainty || {}) } };
  }

export function createState(D) {
  // ---------- Reactive Application State ----------
  return {
    theme: 'dark',
    skin: 'neon-glass',
    act: 0,
    activeView: 'canvas', // 'canvas' | 'diff' | 'gate' (contract lives in the borderless left rail)
    contractDrawerOpen: false,
    drawerFocusGroup: null,
    cdNlOpen: false,
    cdCubeOpen: false,
    budgetPopoverOpen: false,
    globalPaused: false,
    isPlaying: false,

    // Active contract & draft on unified 目标与约束 page
    contract: cloneContract({ ...D.INITIAL_CONTRACT_V1, ...D.CONTRACT_V2_PATCH }),
    contractDraft: cloneContract({ ...D.INITIAL_CONTRACT_V1, ...D.CONTRACT_V2_PATCH }),
    contractEpochX: 7.34,
    contractHistory: [],
    contractTransitions: [],
    activeContractTransition: null,
    nlPromptText: D.DEFAULT_NL_PROMPT,
    nlEditing: false,

    // Graph & Experiments
    lanes: [],
    runs: [],
    humanAnchors: [],
    reflexionRules: [],
    auditEvents: [],
    pendingRefutation: null,

    // Progressive Disclosure Floating Inspector & Canvas Controls
    inspectorOpen: false,
    selectedRunId: '#11',
    selectedLaneId: null,
    activeExceptionId: null,
    canvasScheme: 'landscape', // 'landscape' | 'bullseye' | 'swimlane'
    landscapeLens: 'perf',     // 'perf' | 'gen' | 'mem'
    landscapeAxisFilter: null, // null | 'incore' | 'memory' | 'dispatch' | 'human'
    bullseyeGateFilter: null,  // null | 0..5
    bullseyeLayout: 'spiral',  // 'spiral' (时钟螺旋) | 'sectors' (动态扇区)
    bullseyeFocusId: '#11',
    canvasFilter: 'all', // 'all' | 'valid' | 'alerts'
    canvasZoom: 'fit',   // 'fit' | 'wide'
    lensState: 'compact', // 'compact' | 'expanded' | 'collapsed'

    // Marquee & Multi-Select Compare State
    multiSelectMode: false,
    selectedCompareIds: [],

    // Diff & Gate View States
    gateCandidateId: '#11',
    diffRunIds: ['#0', '#3', '#10', '#11'],
    openHunks: { 'hunk-dispatch': true, 'hunk-incore-fastpath': true, 'hunk-memory-precision': false },

    // Floating Bottom Agent Composer State
    threadOpen: false,
    composerCompact: false,
    attachedChips: [],
    threadMessages: [],

    nextSeq: 12,

    // v59/v60 · 共享专家决策状态机：Act 4 停滞反证 / Act 5 门禁与路线分岔。
    // viewed 只表示“已查看原因”，choice 才表示“已拍板”；查看不会自动批准。
    precisionDecision: null,
    passDecision: null,
    story: {
      refute: { viewed: false, choice: null }, // null | 'keep-incore' | 'prune-dispatch'
      gate: { viewed: false, choice: null },   // null | 'ship-v1' | 'tighten-v3'
      fork: { viewed: false, choice: null },   // null | 'rollback-base' | 'fork-fastpath'
    },
    alertDockDismissed: false,
    alertEvidenceOpen: false,
    alertHoldMode: false,
    alertDockFeedback: '',
    alertDockDraft: '',
  };
}
