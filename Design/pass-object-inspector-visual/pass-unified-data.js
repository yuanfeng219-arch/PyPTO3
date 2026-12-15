window.__PASS_UNIFIED_DATA__ = { graph: {
  "schemaVersion": "csa-pass-field.graph.v1",
  "scenarioId": "l3_decode_csa.qk_pv",
  "entryPassId": "frontend",
  "nodes": [
    {
      "id": "scope.qk-pv",
      "semanticKind": "scope",
      "renderKind": "scope",
      "label": "qk_pv · mixed InCore scope",
      "role": "CSA callable scope",
      "attributes": {
        "level": "InCore",
        "collapsedCount": 8
      },
      "identity": {
        "lineageRoot": "scope.qk-pv",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/00_frontend.py",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "value.q",
      "semanticKind": "tensor_value",
      "renderKind": "tensor",
      "label": "Q",
      "role": "query activation",
      "attributes": {
        "shape": [
          "T_HEADS",
          512
        ],
        "dtype": "BF16",
        "tensorRole": "i"
      },
      "identity": {
        "lineageRoot": "value.q",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "value.kv",
      "semanticKind": "tensor_value",
      "renderKind": "tensor",
      "label": "KV blocks",
      "role": "key/value cache blocks",
      "attributes": {
        "shape": [
          32,
          512
        ],
        "dtype": "BF16",
        "tensorRole": "i"
      },
      "identity": {
        "lineageRoot": "value.kv",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "op.qk",
      "semanticKind": "op",
      "renderKind": "op",
      "label": "tensor.matmul · QKᵀ",
      "role": "QK score projection",
      "attributes": {
        "domain": "Tensor"
      },
      "identity": {
        "lineageRoot": "op.qk",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "value.scores",
      "semanticKind": "tensor_value",
      "renderKind": "tensor",
      "label": "QK scores",
      "role": "score tile",
      "attributes": {
        "shape": [
          32,
          128
        ],
        "dtype": "FP32",
        "tensorRole": "i"
      },
      "identity": {
        "lineageRoot": "value.scores",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "op.rowmax",
      "semanticKind": "op",
      "renderKind": "op",
      "label": "tensor.row_max",
      "role": "online softmax row maximum",
      "attributes": {
        "domain": "Tensor"
      },
      "identity": {
        "lineageRoot": "op.rowmax",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "value.max",
      "semanticKind": "tensor_value",
      "renderKind": "tensor",
      "label": "mᵢ",
      "role": "row maximum accumulator",
      "attributes": {
        "shape": [
          32,
          1
        ],
        "dtype": "FP32",
        "tensorRole": "a"
      },
      "identity": {
        "lineageRoot": "value.max",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "op.exp",
      "semanticKind": "op",
      "renderKind": "op",
      "label": "tensor.exp",
      "role": "shift and exponentiate",
      "attributes": {
        "domain": "Tensor"
      },
      "identity": {
        "lineageRoot": "op.exp",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "value.prob",
      "semanticKind": "tensor_value",
      "renderKind": "tensor",
      "label": "exp(score − mᵢ)",
      "role": "softmax numerator",
      "attributes": {
        "shape": [
          32,
          128
        ],
        "dtype": "BF16",
        "tensorRole": "i"
      },
      "identity": {
        "lineageRoot": "value.prob",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "op.rowsum",
      "semanticKind": "op",
      "renderKind": "op",
      "label": "tensor.row_sum",
      "role": "online softmax row sum",
      "attributes": {
        "domain": "Tensor"
      },
      "identity": {
        "lineageRoot": "op.rowsum",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "value.sum",
      "semanticKind": "tensor_value",
      "renderKind": "tensor",
      "label": "ℓᵢ",
      "role": "row sum accumulator",
      "attributes": {
        "shape": [
          32,
          1
        ],
        "dtype": "FP32",
        "tensorRole": "a"
      },
      "identity": {
        "lineageRoot": "value.sum",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "op.pv",
      "semanticKind": "op",
      "renderKind": "op",
      "label": "tensor.matmul · PV",
      "role": "probability-value accumulation",
      "attributes": {
        "domain": "Tensor"
      },
      "identity": {
        "lineageRoot": "op.pv",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "value.out",
      "semanticKind": "tensor_value",
      "renderKind": "tensor",
      "label": "Oᵢ",
      "role": "partial attention output",
      "attributes": {
        "shape": [
          16,
          512
        ],
        "dtype": "FP32",
        "tensorRole": "i"
      },
      "identity": {
        "lineageRoot": "value.out",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "kernel.aic",
      "semanticKind": "kernel",
      "renderKind": "kernel",
      "label": "qk_pv_aic",
      "role": "Cube kernel",
      "attributes": {
        "target": "AIC",
        "detail": "QK + PV matmul"
      },
      "identity": {
        "lineageRoot": "kernel.aic",
        "aliases": []
      },
      "provenance": "observed",
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
          "line": 1714,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "kernel.aiv",
      "semanticKind": "kernel",
      "renderKind": "kernel",
      "label": "qk_pv_aiv",
      "role": "Vector kernel",
      "attributes": {
        "target": "AIV",
        "detail": "online softmax"
      },
      "identity": {
        "lineageRoot": "kernel.aiv",
        "aliases": []
      },
      "provenance": "observed",
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
          "line": 1851,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "handoff.c2v-push",
      "semanticKind": "op",
      "renderKind": "handoff",
      "label": "C2V · push",
      "role": "Cube to Vector transfer",
      "attributes": {
        "direction": "AIC → AIV",
        "slots": 2
      },
      "identity": {
        "lineageRoot": "handoff.c2v-push",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "handoff.c2v-pop",
      "semanticKind": "op",
      "renderKind": "handoff",
      "label": "C2V · pop",
      "role": "Vector receives scores",
      "attributes": {
        "direction": "AIC → AIV",
        "slots": 2
      },
      "identity": {
        "lineageRoot": "handoff.c2v-pop",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "handoff.v2c-push",
      "semanticKind": "op",
      "renderKind": "handoff",
      "label": "V2C · push",
      "role": "Vector to Cube transfer",
      "attributes": {
        "direction": "AIV → AIC",
        "slots": 2
      },
      "identity": {
        "lineageRoot": "handoff.v2c-push",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "handoff.v2c-pop",
      "semanticKind": "op",
      "renderKind": "handoff",
      "label": "V2C · pop",
      "role": "Cube receives probabilities",
      "attributes": {
        "direction": "AIV → AIC",
        "slots": 2
      },
      "identity": {
        "lineageRoot": "handoff.v2c-pop",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "memory.qk-pv",
      "semanticKind": "memref",
      "renderKind": "memory",
      "label": "qk_pv buffers · 分空间展开",
      "role": "pre-reuse local buffers",
      "attributes": {
        "space": "Mat / Left / Right / Acc / Vec",
        "buffers": 53,
        "bytes": 944128
      },
      "identity": {
        "lineageRoot": "memory.qk-pv",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "memory.pipe",
      "semanticKind": "memref",
      "renderKind": "memory",
      "label": "GM pipe buffer · symbolic",
      "role": "cross-core pipeline backing",
      "attributes": {
        "space": "GM",
        "offset": null
      },
      "identity": {
        "lineageRoot": "memory.pipe",
        "aliases": []
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "task.plan",
      "semanticKind": "scope",
      "renderKind": "task",
      "label": "valid-qk-plan scope",
      "role": "prepares sparse QK plan",
      "attributes": {
        "target": "CORE_GROUP",
        "form": "scope",
        "dependencyOrder": 1
      },
      "identity": {
        "lineageRoot": "task.plan",
        "aliases": []
      },
      "provenance": "observed",
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/00_frontend.py",
          "line": 1464,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "task.qk-pv",
      "semanticKind": "scope",
      "renderKind": "task",
      "label": "qk_pv · SPMD scope",
      "role": "SPMD scope with task dependencies",
      "attributes": {
        "target": "SPMD",
        "form": "scope",
        "dependencyOrder": 2
      },
      "identity": {
        "lineageRoot": "task.qk-pv",
        "aliases": []
      },
      "provenance": "observed",
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/00_frontend.py",
          "line": 1510,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "isa.load",
      "semanticKind": "isa_group",
      "renderKind": "isa",
      "label": "TLOAD ×12",
      "role": "tile loads",
      "attributes": {
        "executionUnit": "mixed",
        "api": "TLOAD",
        "detailLevel": "isa"
      },
      "identity": {
        "lineageRoot": "isa.load",
        "aliases": []
      },
      "provenance": "observed",
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/next_levels/decode_csa_test/ptoas/qk_pv.pto",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "isa.matmul",
      "semanticKind": "isa_group",
      "renderKind": "isa",
      "label": "TMATMUL ×8 · ACC ×8",
      "role": "Cube matrix instructions",
      "attributes": {
        "executionUnit": "AIC",
        "api": "TMATMUL",
        "detailLevel": "isa"
      },
      "identity": {
        "lineageRoot": "isa.matmul",
        "aliases": []
      },
      "provenance": "observed",
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/next_levels/decode_csa_test/ptoas/qk_pv.pto",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "isa.c2v",
      "semanticKind": "isa_group",
      "renderKind": "isa",
      "label": "TPUSH→AIV ×2",
      "role": "Cube to Vector ISA protocol",
      "attributes": {
        "executionUnit": "cross-core",
        "api": "TPUSH / TPOP / TFREE",
        "detailLevel": "isa"
      },
      "identity": {
        "lineageRoot": "isa.c2v",
        "aliases": []
      },
      "provenance": "observed",
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/next_levels/decode_csa_test/ptoas/qk_pv.pto",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "isa.softmax",
      "semanticKind": "isa_group",
      "renderKind": "isa",
      "label": "TROWMAX · TEXP · TROWSUM ×2",
      "role": "Vector softmax instructions",
      "attributes": {
        "executionUnit": "AIV",
        "api": "TROWMAX / TEXP / TROWSUM",
        "detailLevel": "isa"
      },
      "identity": {
        "lineageRoot": "isa.softmax",
        "aliases": []
      },
      "provenance": "observed",
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/next_levels/decode_csa_test/ptoas/qk_pv.pto",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "isa.v2c",
      "semanticKind": "isa_group",
      "renderKind": "isa",
      "label": "TPUSH→AIC ×2",
      "role": "Vector to Cube ISA protocol",
      "attributes": {
        "executionUnit": "cross-core",
        "api": "TPUSH / TPOP / TFREE",
        "detailLevel": "isa"
      },
      "identity": {
        "lineageRoot": "isa.v2c",
        "aliases": []
      },
      "provenance": "observed",
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/next_levels/decode_csa_test/ptoas/qk_pv.pto",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "isa.store",
      "semanticKind": "isa_group",
      "renderKind": "isa",
      "label": "TSTORE ×11",
      "role": "tile stores",
      "attributes": {
        "executionUnit": "mixed",
        "api": "TSTORE",
        "detailLevel": "isa"
      },
      "identity": {
        "lineageRoot": "isa.store",
        "aliases": []
      },
      "provenance": "observed",
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/next_levels/decode_csa_test/ptoas/qk_pv.pto",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "control.qk",
      "semanticKind": "control_context",
      "renderKind": "context",
      "label": "控制流与作用域",
      "role": "从相邻快照提取的 CSA 控制结构；计算主干是提炼视图",
      "attributes": {
        "rows": []
      },
      "identity": {
        "lineageRoot": "control.qk",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "region.iter",
      "semanticKind": "control_scope",
      "renderKind": "loop",
      "label": "for qk_it",
      "role": "CSA control region",
      "attributes": {},
      "identity": {
        "lineageRoot": "region.iter",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "region.guard",
      "semanticKind": "control_scope",
      "renderKind": "loop",
      "label": "if qk_block_valid > 0",
      "role": "CSA control region",
      "attributes": {},
      "identity": {
        "lineageRoot": "region.guard",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "region.runs",
      "semanticKind": "control_scope",
      "renderKind": "loop",
      "label": "for qk_run · unroll(5)",
      "role": "CSA control region",
      "attributes": {},
      "identity": {
        "lineageRoot": "region.runs",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "gather.0",
      "semanticKind": "op",
      "renderKind": "op",
      "label": "gather_row · 0",
      "role": "unrolled original-KV gather",
      "attributes": {
        "auxiliary": true
      },
      "identity": {
        "lineageRoot": "gather.0",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "gather.1",
      "semanticKind": "op",
      "renderKind": "op",
      "label": "gather_row · 1",
      "role": "unrolled original-KV gather",
      "attributes": {
        "auxiliary": true
      },
      "identity": {
        "lineageRoot": "gather.1",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "gather.2",
      "semanticKind": "op",
      "renderKind": "op",
      "label": "gather_row · 2",
      "role": "unrolled original-KV gather",
      "attributes": {
        "auxiliary": true
      },
      "identity": {
        "lineageRoot": "gather.2",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "gather.3",
      "semanticKind": "op",
      "renderKind": "op",
      "label": "gather_row · 3",
      "role": "unrolled original-KV gather",
      "attributes": {
        "auxiliary": true
      },
      "identity": {
        "lineageRoot": "gather.3",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "gather.4",
      "semanticKind": "op",
      "renderKind": "op",
      "label": "gather_row · 4",
      "role": "unrolled original-KV gather",
      "attributes": {
        "auxiliary": true
      },
      "identity": {
        "lineageRoot": "gather.4",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "region.aic.iter",
      "semanticKind": "control_scope",
      "renderKind": "loop",
      "label": "for qk_it · qk_lane_iters",
      "role": "kernel-local loop",
      "attributes": {
        "kernel": "kernel.aic",
        "controlKind": "loop"
      },
      "identity": {
        "lineageRoot": "region.aic.iter",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "region.aic.guard",
      "semanticKind": "control_scope",
      "renderKind": "loop",
      "label": "if 0 < qk_block_valid",
      "role": "kernel-local condition",
      "attributes": {
        "kernel": "kernel.aic",
        "controlKind": "condition"
      },
      "identity": {
        "lineageRoot": "region.aic.guard",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "region.aiv.iter",
      "semanticKind": "control_scope",
      "renderKind": "loop",
      "label": "for qk_it · qk_lane_iters",
      "role": "kernel-local loop",
      "attributes": {
        "kernel": "kernel.aiv",
        "controlKind": "loop"
      },
      "identity": {
        "lineageRoot": "region.aiv.iter",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    },
    {
      "id": "region.aiv.guard",
      "semanticKind": "control_scope",
      "renderKind": "loop",
      "label": "if 0 < qk_block_valid",
      "role": "kernel-local condition",
      "attributes": {
        "kernel": "kernel.aiv",
        "controlKind": "condition"
      },
      "identity": {
        "lineageRoot": "region.aiv.guard",
        "aliases": []
      },
      "provenance": "derived",
      "sourceRefs": []
    }
  ],
  "edges": [
    {
      "id": "data.q-qk",
      "semanticKind": "data",
      "source": "value.q",
      "target": "op.qk",
      "sourcePort": "out",
      "targetPort": "lhs",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.kv-qk",
      "semanticKind": "data",
      "source": "value.kv",
      "target": "op.qk",
      "sourcePort": "out",
      "targetPort": "rhs",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.qk-scores",
      "semanticKind": "data",
      "source": "op.qk",
      "target": "value.scores",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.scores-rowmax",
      "semanticKind": "data",
      "source": "value.scores",
      "target": "op.rowmax",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.rowmax-max",
      "semanticKind": "data",
      "source": "op.rowmax",
      "target": "value.max",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.scores-exp",
      "semanticKind": "data",
      "source": "value.scores",
      "target": "op.exp",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.max-exp",
      "semanticKind": "data",
      "source": "value.max",
      "target": "op.exp",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.exp-prob",
      "semanticKind": "data",
      "source": "op.exp",
      "target": "value.prob",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.prob-rowsum",
      "semanticKind": "data",
      "source": "value.prob",
      "target": "op.rowsum",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.rowsum-sum",
      "semanticKind": "data",
      "source": "op.rowsum",
      "target": "value.sum",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.prob-pv",
      "semanticKind": "data",
      "source": "value.prob",
      "target": "op.pv",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.kv-pv",
      "semanticKind": "data",
      "source": "value.kv",
      "target": "op.pv",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.pv-out",
      "semanticKind": "data",
      "source": "op.pv",
      "target": "value.out",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.qk-c2v-push",
      "semanticKind": "data",
      "source": "op.qk",
      "target": "handoff.c2v-push",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "control.c2v",
      "semanticKind": "control",
      "source": "handoff.c2v-push",
      "target": "handoff.c2v-pop",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {
        "label": "slot 0/1"
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.c2v-scores",
      "semanticKind": "data",
      "source": "handoff.c2v-pop",
      "target": "value.scores",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.prob-v2c-push",
      "semanticKind": "data",
      "source": "value.prob",
      "target": "handoff.v2c-push",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "control.v2c",
      "semanticKind": "control",
      "source": "handoff.v2c-push",
      "target": "handoff.v2c-pop",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {
        "label": "slot 0/1"
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "data.v2c-pv",
      "semanticKind": "data",
      "source": "handoff.v2c-pop",
      "target": "op.pv",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "binding.qk-memory",
      "semanticKind": "memoryBinding",
      "source": "op.qk",
      "target": "memory.qk-pv",
      "sourcePort": "memory",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "binding.softmax-memory",
      "semanticKind": "memoryBinding",
      "source": "op.exp",
      "target": "memory.qk-pv",
      "sourcePort": "memory",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "binding.pipe",
      "semanticKind": "memoryBinding",
      "source": "handoff.c2v-push",
      "target": "memory.pipe",
      "sourcePort": "memory",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "task.qk-aic",
      "semanticKind": "lowering",
      "source": "task.qk-pv",
      "target": "kernel.aic",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {
        "label": "kernel family"
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "task.qk-aiv",
      "semanticKind": "lowering",
      "source": "task.qk-pv",
      "target": "kernel.aiv",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {
        "label": "kernel family"
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "task.plan-qk",
      "semanticKind": "taskDependency",
      "source": "task.plan",
      "target": "task.qk-pv",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {
        "label": "依赖 QK 计划",
        "detail": "deps=[qk_plan_tid, cache_ready_dep]；缓存就绪依赖未绘制为节点"
      },
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "lower.qk-load",
      "semanticKind": "lowering",
      "source": "op.qk",
      "target": "isa.load",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "lower.qk-matmul",
      "semanticKind": "lowering",
      "source": "op.qk",
      "target": "isa.matmul",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "lower.c2v",
      "semanticKind": "lowering",
      "source": "handoff.c2v-push",
      "target": "isa.c2v",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "lower.softmax",
      "semanticKind": "lowering",
      "source": "op.exp",
      "target": "isa.softmax",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "lower.v2c",
      "semanticKind": "lowering",
      "source": "handoff.v2c-push",
      "target": "isa.v2c",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "lower.store",
      "semanticKind": "lowering",
      "source": "op.pv",
      "target": "isa.store",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "gather.next.0",
      "semanticKind": "data",
      "source": "gather.0",
      "target": "gather.1",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "gather.next.1",
      "semanticKind": "data",
      "source": "gather.1",
      "target": "gather.2",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "gather.next.2",
      "semanticKind": "data",
      "source": "gather.2",
      "target": "gather.3",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "gather.next.3",
      "semanticKind": "data",
      "source": "gather.3",
      "target": "gather.4",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "gather.next.4",
      "semanticKind": "data",
      "source": "gather.4",
      "target": "value.kv",
      "sourcePort": "memory",
      "targetPort": "memory",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "gather.folded-kv",
      "semanticKind": "data",
      "source": "gather.0",
      "target": "value.kv",
      "sourcePort": "memory",
      "targetPort": "memory",
      "attributes": {},
      "provenance": "curated",
      "sourceRefs": []
    },
    {
      "id": "control.valid-gather",
      "semanticKind": "control",
      "source": "region.guard",
      "target": "gather.0",
      "sourcePort": "out",
      "targetPort": "in",
      "attributes": {
        "label": "有效块"
      },
      "provenance": "curated",
      "sourceRefs": []
    }
  ],
  "initialState": {
    "nodeIds": [
      "scope.qk-pv",
      "value.q",
      "value.kv",
      "op.qk",
      "value.scores",
      "op.rowmax",
      "value.max",
      "op.exp",
      "value.prob",
      "op.rowsum",
      "value.sum",
      "op.pv",
      "value.out",
      "task.plan",
      "task.qk-pv",
      "control.qk",
      "region.iter",
      "region.guard",
      "region.runs",
      "gather.0"
    ],
    "edgeIds": [
      "data.q-qk",
      "data.kv-qk",
      "data.qk-scores",
      "data.scores-rowmax",
      "data.rowmax-max",
      "data.scores-exp",
      "data.max-exp",
      "data.exp-prob",
      "data.prob-rowsum",
      "data.rowsum-sum",
      "data.prob-pv",
      "data.kv-pv",
      "data.pv-out",
      "task.plan-qk",
      "gather.folded-kv",
      "control.valid-gather"
    ]
  },
  "projections": {
    "isa": {
      "nodeIds": [
        "isa.load",
        "isa.matmul",
        "isa.c2v",
        "isa.softmax",
        "isa.v2c",
        "isa.store"
      ],
      "edgeIds": [
        "lower.qk-load",
        "lower.qk-matmul",
        "lower.c2v",
        "lower.softmax",
        "lower.v2c",
        "lower.store"
      ],
      "availableAfterPass": 51,
      "provenance": "post-Pass PTOAS projection; not a MaterializeValidShapeSymbols delta"
    }
  },
  "notes": {
    "topology": "contains relations are expressed by scope/kernel glyph boundaries; overlays do not participate in the primary DAG",
    "provenance": "the compact compute spine is curated from qk_pv; Pass order, changed/no-op status, memory counts and ISA names are source-backed"
  }
}
, passes: {
  "schemaVersion": "csa-pass-field.passes.v1",
  "scenarioId": "l3_decode_csa.qk_pv",
  "phases": [
    {
      "id": "frontend",
      "label": "前端规范化",
      "hint": "内联、展开、结构化控制流、SSA 化，把用户写法收敛成规范 IR"
    },
    {
      "id": "outline",
      "label": "作用域外提",
      "hint": "把层级 / 核内 / Cluster 作用域抽成独立函数，分出编排与计算"
    },
    {
      "id": "lowering",
      "label": "Tensor → Tile 下降",
      "hint": "张量语义下降到 Tile 语义，选 layout、定内存空间、拆分算子"
    },
    {
      "id": "pipeline",
      "label": "核与流水线成形",
      "hint": "拆分 AIC/AIV 核、注入缓冲、错位跨核流水、展开流水循环"
    },
    {
      "id": "memory",
      "label": "内存实体化",
      "hint": "补 stride、建 MemRef、生命周期复用、分配片上地址"
    },
    {
      "id": "task",
      "label": "任务与依赖",
      "hint": "推导参数方向与任务依赖，生成 task DAG"
    },
    {
      "id": "dist",
      "label": "分布式与通信",
      "hint": "集合通信下降、通信域作用域、信号与栅栏"
    },
    {
      "id": "runtime",
      "label": "运行时收尾",
      "hint": "图边界合法化、运行时作用域与动态 shape 符号"
    }
  ],
  "baseline": {
    "id": "frontend",
    "index": 0,
    "sourceRefs": []
  },
  "passes": [
    {
      "id": "pass.01.InlineFunctions",
      "index": 1,
      "name": "InlineFunctions",
      "phase": "frontend",
      "lens": "call",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "整份程序 IR 有变化；qk_pv family 保持不变",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份程序 IR 有变化；qk_pv family 保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "control.qk",
        "region.iter",
        "region.guard",
        "region.runs",
        "gather.0"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "control.qk",
          "before": {
            "attributes": {
              "rows": []
            }
          },
          "after": {
            "attributes": {
              "rows": [
                {
                  "line": 1503,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387, cache_ready_dep_inline1304], allow_early_resolve=True) as qk_tid_inline2349:"
                },
                {
                  "line": 1506,
                  "text": "for qk_it_inline2413 in pl.range(qk_lane_iters_inline2408):"
                },
                {
                  "line": 1516,
                  "text": "if pl.cast(qk_block_valid_inline2422, pl.INDEX) > 0:"
                },
                {
                  "line": 1525,
                  "text": "for qk_run_inline2331 in pl.unroll(5):"
                },
                {
                  "line": 1552,
                  "text": "qk_raw_inline2397: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338, qk_kv_inline2415, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1510,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid, cache_ready_dep], allow_early_resolve=True) as qk_tid:"
                },
                {
                  "line": 1513,
                  "text": "for qk_it in pl.range(qk_lane_iters):"
                },
                {
                  "line": 1523,
                  "text": "if pl.cast(qk_block_valid, pl.INDEX) > 0:"
                },
                {
                  "line": 1532,
                  "text": "for qk_run in pl.unroll(5):"
                },
                {
                  "line": 1559,
                  "text": "qk_raw: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile, qk_kv, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "函数内联：CSA 计算进入调用者，保留 SPMD 与条件分支",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/01_after_InlineFunctions.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/00_frontend.py"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.iter",
          "before": {
            "label": "for qk_it"
          },
          "after": {
            "label": "for qk_it · qk_lane_iters",
            "sourceFacts": {
              "ssa": false,
              "inline": true
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.guard",
          "before": {
            "label": "if qk_block_valid > 0"
          },
          "after": {
            "label": "if qk_block_valid > 0",
            "sourceFacts": {
              "flattened": false
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.runs",
          "before": {
            "label": "for qk_run · unroll(5)"
          },
          "after": {
            "label": "for qk_run · unroll(5)",
            "sourceFacts": {
              "expanded": false,
              "lowerBound": "max(qk_run * 32 - qk_head, 0)"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "gather.0",
          "before": {
            "label": "gather_row · 0",
            "sourceRefs": []
          },
          "after": {
            "label": "gather_row · qk_run",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/01_after_InlineFunctions.py",
                "line": 1531,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/01_after_InlineFunctions.py",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.02.UnrollLoops",
      "index": 2,
      "name": "UnrollLoops",
      "phase": "frontend",
      "lens": "control",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "整份程序 IR 有变化；qk_pv family 保持不变",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份程序 IR 有变化；qk_pv family 保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "control.qk",
        "region.runs",
        "gather.0",
        "gather.1",
        "gather.2",
        "gather.3",
        "gather.4",
        "gather.folded-kv",
        "gather.next.0",
        "gather.next.1",
        "gather.next.2",
        "gather.next.3",
        "gather.next.4"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "control.qk",
          "before": {
            "attributes": {
              "rows": [
                {
                  "line": 1503,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387, cache_ready_dep_inline1304], allow_early_resolve=True) as qk_tid_inline2349:"
                },
                {
                  "line": 1506,
                  "text": "for qk_it_inline2413 in pl.range(qk_lane_iters_inline2408):"
                },
                {
                  "line": 1516,
                  "text": "if pl.cast(qk_block_valid_inline2422, pl.INDEX) > 0:"
                },
                {
                  "line": 1525,
                  "text": "for qk_run_inline2331 in pl.unroll(5):"
                },
                {
                  "line": 1552,
                  "text": "qk_raw_inline2397: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338, qk_kv_inline2415, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1510,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid, cache_ready_dep], allow_early_resolve=True) as qk_tid:"
                },
                {
                  "line": 1513,
                  "text": "for qk_it in pl.range(qk_lane_iters):"
                },
                {
                  "line": 1523,
                  "text": "if pl.cast(qk_block_valid, pl.INDEX) > 0:"
                },
                {
                  "line": 1532,
                  "text": "for qk_run in pl.unroll(5):"
                },
                {
                  "line": 1559,
                  "text": "qk_raw: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile, qk_kv, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "函数内联：CSA 计算进入调用者，保留 SPMD 与条件分支",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/01_after_InlineFunctions.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/00_frontend.py"
            }
          },
          "after": {
            "attributes": {
              "rows": [
                {
                  "line": 1520,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387, cache_ready_dep_inline1304], allow_early_resolve=True) as qk_tid_inline2349:"
                },
                {
                  "line": 1523,
                  "text": "for qk_it_inline2413 in pl.range(qk_lane_iters_inline2408):"
                },
                {
                  "line": 1533,
                  "text": "if pl.cast(qk_block_valid_inline2422, pl.INDEX) > 0:"
                },
                {
                  "line": 1542,
                  "text": "qk_run_lo_inline2372: pl.Scalar[pl.INDEX] = pl.max(pl.const(0, pl.INDEX) * pl.const(32, pl.INDEX) - qk_head_inline2353, 0)"
                },
                {
                  "line": 1592,
                  "text": "qk_raw_inline2397: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338, qk_kv_inline2415, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1503,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387, cache_ready_dep_inline1304], allow_early_resolve=True) as qk_tid_inline2349:"
                },
                {
                  "line": 1506,
                  "text": "for qk_it_inline2413 in pl.range(qk_lane_iters_inline2408):"
                },
                {
                  "line": 1516,
                  "text": "if pl.cast(qk_block_valid_inline2422, pl.INDEX) > 0:"
                },
                {
                  "line": 1525,
                  "text": "for qk_run_inline2331 in pl.unroll(5):"
                },
                {
                  "line": 1552,
                  "text": "qk_raw_inline2397: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338, qk_kv_inline2415, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "循环展开：qk_run 的 unroll 循环变成展开语句",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/01_after_InlineFunctions.py"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.runs",
          "before": {
            "label": "for qk_run · unroll(5)",
            "sourceFacts": {
              "expanded": false,
              "lowerBound": "max(qk_run * 32 - qk_head, 0)"
            }
          },
          "after": {
            "label": "qk_run · 5 处条件 gather",
            "sourceFacts": {
              "expanded": true,
              "lowerBound": "max(0 * 32 - qk_head, 0)"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "gather.0",
          "before": {
            "label": "gather_row · qk_run",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/01_after_InlineFunctions.py",
                "line": 1531,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 0",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
                "line": 1547,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.1",
          "before": {
            "label": "gather_row · 1",
            "sourceRefs": []
          },
          "after": {
            "label": "gather_row · 1",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
                "line": 1553,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.2",
          "before": {
            "label": "gather_row · 2",
            "sourceRefs": []
          },
          "after": {
            "label": "gather_row · 2",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
                "line": 1559,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.3",
          "before": {
            "label": "gather_row · 3",
            "sourceRefs": []
          },
          "after": {
            "label": "gather_row · 3",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
                "line": 1565,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.4",
          "before": {
            "label": "gather_row · 4",
            "sourceRefs": []
          },
          "after": {
            "label": "gather_row · 4",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
                "line": 1571,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "removeEdge",
          "id": "gather.folded-kv",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "addNode",
          "id": "gather.1",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "gather.2",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "gather.3",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "gather.4",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "gather.next.0",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "gather.next.1",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "gather.next.2",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "gather.next.3",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "gather.next.4",
          "before": null,
          "after": {
            "active": true
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.03.CtrlFlowTransform",
      "index": 3,
      "name": "CtrlFlowTransform",
      "phase": "frontend",
      "lens": "control",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/03_after_CtrlFlowTransform.py",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.04.ConvertToSSA",
      "index": 4,
      "name": "ConvertToSSA",
      "phase": "frontend",
      "lens": "control",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "整份程序 IR 有变化；qk_pv family 保持不变",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份程序 IR 有变化；qk_pv family 保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "control.qk",
        "region.iter",
        "region.runs",
        "gather.0",
        "gather.1",
        "gather.2",
        "gather.3",
        "gather.4"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "control.qk",
          "before": {
            "attributes": {
              "rows": [
                {
                  "line": 1520,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387, cache_ready_dep_inline1304], allow_early_resolve=True) as qk_tid_inline2349:"
                },
                {
                  "line": 1523,
                  "text": "for qk_it_inline2413 in pl.range(qk_lane_iters_inline2408):"
                },
                {
                  "line": 1533,
                  "text": "if pl.cast(qk_block_valid_inline2422, pl.INDEX) > 0:"
                },
                {
                  "line": 1542,
                  "text": "qk_run_lo_inline2372: pl.Scalar[pl.INDEX] = pl.max(pl.const(0, pl.INDEX) * pl.const(32, pl.INDEX) - qk_head_inline2353, 0)"
                },
                {
                  "line": 1592,
                  "text": "qk_raw_inline2397: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338, qk_kv_inline2415, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1503,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387, cache_ready_dep_inline1304], allow_early_resolve=True) as qk_tid_inline2349:"
                },
                {
                  "line": 1506,
                  "text": "for qk_it_inline2413 in pl.range(qk_lane_iters_inline2408):"
                },
                {
                  "line": 1516,
                  "text": "if pl.cast(qk_block_valid_inline2422, pl.INDEX) > 0:"
                },
                {
                  "line": 1525,
                  "text": "for qk_run_inline2331 in pl.unroll(5):"
                },
                {
                  "line": 1552,
                  "text": "qk_raw_inline2397: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338, qk_kv_inline2415, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "循环展开：qk_run 的 unroll 循环变成展开语句",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/01_after_InlineFunctions.py"
            }
          },
          "after": {
            "attributes": {
              "rows": [
                {
                  "line": 1628,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1631,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1641,
                  "text": "if pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX) > 0:"
                },
                {
                  "line": 1650,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = pl.max(pl.const(0, pl.INDEX) * pl.const(32, pl.INDEX) - qk_head_inline2353__ssa_v0, 0)"
                },
                {
                  "line": 1726,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1520,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387, cache_ready_dep_inline1304], allow_early_resolve=True) as qk_tid_inline2349:"
                },
                {
                  "line": 1523,
                  "text": "for qk_it_inline2413 in pl.range(qk_lane_iters_inline2408):"
                },
                {
                  "line": 1533,
                  "text": "if pl.cast(qk_block_valid_inline2422, pl.INDEX) > 0:"
                },
                {
                  "line": 1542,
                  "text": "qk_run_lo_inline2372: pl.Scalar[pl.INDEX] = pl.max(pl.const(0, pl.INDEX) * pl.const(32, pl.INDEX) - qk_head_inline2353, 0)"
                },
                {
                  "line": 1592,
                  "text": "qk_raw_inline2397: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338, qk_kv_inline2415, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "SSA 转换：变量定义与使用显式版本化",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/03_after_CtrlFlowTransform.py"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.iter",
          "before": {
            "label": "for qk_it · qk_lane_iters",
            "sourceFacts": {
              "ssa": false,
              "inline": true
            }
          },
          "after": {
            "label": "for qk_it · SSA iter_args (ℓ, m, O)",
            "sourceFacts": {
              "ssa": true,
              "inline": true
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.runs",
          "before": {
            "label": "qk_run · 5 处条件 gather",
            "sourceFacts": {
              "expanded": true,
              "lowerBound": "max(0 * 32 - qk_head, 0)"
            }
          },
          "after": {
            "label": "qk_run · 5 处条件 gather",
            "sourceFacts": {
              "expanded": true,
              "lowerBound": "max(0 * 32 - qk_head__ssa_v0, 0)"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "gather.0",
          "before": {
            "label": "gather_row · 0",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
                "line": 1547,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 0",
            "sourceFacts": {
              "version": "qk_kv__ssa_v1"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
                "line": 1655,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.1",
          "before": {
            "label": "gather_row · 1",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
                "line": 1553,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 1",
            "sourceFacts": {
              "version": "qk_kv__ssa_v3"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
                "line": 1664,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.2",
          "before": {
            "label": "gather_row · 2",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
                "line": 1559,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 2",
            "sourceFacts": {
              "version": "qk_kv__ssa_v5"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
                "line": 1673,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.3",
          "before": {
            "label": "gather_row · 3",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
                "line": 1565,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 3",
            "sourceFacts": {
              "version": "qk_kv__ssa_v7"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
                "line": 1682,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.4",
          "before": {
            "label": "gather_row · 4",
            "sourceFacts": {
              "version": "qk_kv"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/02_after_UnrollLoops.py",
                "line": 1571,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 4",
            "sourceFacts": {
              "version": "qk_kv__ssa_v9"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
                "line": 1691,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.05.Simplify",
      "index": 5,
      "name": "Simplify",
      "phase": "frontend",
      "lens": "dataflow",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "整份程序 IR 有变化；qk_pv family 保持不变",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份程序 IR 有变化；qk_pv family 保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "control.qk",
        "region.guard",
        "region.runs",
        "gather.0",
        "gather.1",
        "gather.2",
        "gather.3",
        "gather.4"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "control.qk",
          "before": {
            "attributes": {
              "rows": [
                {
                  "line": 1628,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1631,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1641,
                  "text": "if pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX) > 0:"
                },
                {
                  "line": 1650,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = pl.max(pl.const(0, pl.INDEX) * pl.const(32, pl.INDEX) - qk_head_inline2353__ssa_v0, 0)"
                },
                {
                  "line": 1726,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1520,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387, cache_ready_dep_inline1304], allow_early_resolve=True) as qk_tid_inline2349:"
                },
                {
                  "line": 1523,
                  "text": "for qk_it_inline2413 in pl.range(qk_lane_iters_inline2408):"
                },
                {
                  "line": 1533,
                  "text": "if pl.cast(qk_block_valid_inline2422, pl.INDEX) > 0:"
                },
                {
                  "line": 1542,
                  "text": "qk_run_lo_inline2372: pl.Scalar[pl.INDEX] = pl.max(pl.const(0, pl.INDEX) * pl.const(32, pl.INDEX) - qk_head_inline2353, 0)"
                },
                {
                  "line": 1592,
                  "text": "qk_raw_inline2397: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338, qk_kv_inline2415, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "SSA 转换：变量定义与使用显式版本化",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/03_after_CtrlFlowTransform.py"
            }
          },
          "after": {
            "attributes": {
              "rows": [
                {
                  "line": 1609,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1612,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1622,
                  "text": "if 0 < pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX):"
                },
                {
                  "line": 1631,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = 0"
                },
                {
                  "line": 1707,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1628,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1631,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1641,
                  "text": "if pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX) > 0:"
                },
                {
                  "line": 1650,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = pl.max(pl.const(0, pl.INDEX) * pl.const(32, pl.INDEX) - qk_head_inline2353__ssa_v0, 0)"
                },
                {
                  "line": 1726,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "表达式简化：保留控制结构，简化标量表达式",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.guard",
          "before": {
            "label": "if qk_block_valid > 0",
            "sourceFacts": {
              "flattened": false
            }
          },
          "after": {
            "label": "if 0 < qk_block_valid",
            "sourceFacts": {
              "flattened": false
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.runs",
          "before": {
            "label": "qk_run · 5 处条件 gather",
            "sourceFacts": {
              "expanded": true,
              "lowerBound": "max(0 * 32 - qk_head__ssa_v0, 0)"
            }
          },
          "after": {
            "label": "qk_run · 5 处条件 gather",
            "sourceFacts": {
              "expanded": true,
              "lowerBound": "0"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "gather.0",
          "before": {
            "label": "gather_row · 0",
            "sourceFacts": {
              "version": "qk_kv__ssa_v1"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
                "line": 1655,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 0",
            "sourceFacts": {
              "version": "qk_kv__ssa_v1"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
                "line": 1636,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.1",
          "before": {
            "label": "gather_row · 1",
            "sourceFacts": {
              "version": "qk_kv__ssa_v3"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
                "line": 1664,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 1",
            "sourceFacts": {
              "version": "qk_kv__ssa_v3"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
                "line": 1645,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.2",
          "before": {
            "label": "gather_row · 2",
            "sourceFacts": {
              "version": "qk_kv__ssa_v5"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
                "line": 1673,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 2",
            "sourceFacts": {
              "version": "qk_kv__ssa_v5"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
                "line": 1654,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.3",
          "before": {
            "label": "gather_row · 3",
            "sourceFacts": {
              "version": "qk_kv__ssa_v7"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
                "line": 1682,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 3",
            "sourceFacts": {
              "version": "qk_kv__ssa_v7"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
                "line": 1663,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.4",
          "before": {
            "label": "gather_row · 4",
            "sourceFacts": {
              "version": "qk_kv__ssa_v9"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py",
                "line": 1691,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 4",
            "sourceFacts": {
              "version": "qk_kv__ssa_v9"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
                "line": 1672,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.06.NormalizeStmtStructure",
      "index": 6,
      "name": "NormalizeStmtStructure",
      "phase": "frontend",
      "lens": "control",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/06_after_NormalizeStmtStructure.py",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.07.FlattenCallExpr",
      "index": 7,
      "name": "FlattenCallExpr",
      "phase": "frontend",
      "lens": "call",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "整份程序 IR 有变化；qk_pv family 保持不变",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份程序 IR 有变化；qk_pv family 保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "control.qk",
        "region.guard",
        "gather.0",
        "gather.1",
        "gather.2",
        "gather.3",
        "gather.4"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "control.qk",
          "before": {
            "attributes": {
              "rows": [
                {
                  "line": 1609,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1612,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1622,
                  "text": "if 0 < pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX):"
                },
                {
                  "line": 1631,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = 0"
                },
                {
                  "line": 1707,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1628,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1631,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1641,
                  "text": "if pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX) > 0:"
                },
                {
                  "line": 1650,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = pl.max(pl.const(0, pl.INDEX) * pl.const(32, pl.INDEX) - qk_head_inline2353__ssa_v0, 0)"
                },
                {
                  "line": 1726,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "表达式简化：保留控制结构，简化标量表达式",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/04_after_ConvertToSSA.py"
            }
          },
          "after": {
            "attributes": {
              "rows": [
                {
                  "line": 1948,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1951,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1962,
                  "text": "if 0 < pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX):"
                },
                {
                  "line": 1972,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = 0"
                },
                {
                  "line": 2049,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1609,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1612,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1622,
                  "text": "if 0 < pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX):"
                },
                {
                  "line": 1631,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = 0"
                },
                {
                  "line": 1707,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "调用表达式展开：嵌套调用拆为临时值",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/06_after_NormalizeStmtStructure.py"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.guard",
          "before": {
            "label": "if 0 < qk_block_valid",
            "sourceFacts": {
              "flattened": false
            }
          },
          "after": {
            "label": "if 0 < qk_block_valid",
            "sourceFacts": {
              "flattened": true
            }
          }
        },
        {
          "op": "updateNode",
          "id": "gather.0",
          "before": {
            "label": "gather_row · 0",
            "sourceFacts": {
              "version": "qk_kv__ssa_v1"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
                "line": 1636,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 0",
            "sourceFacts": {
              "version": "qk_kv__ssa_v1"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
                "line": 1977,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.1",
          "before": {
            "label": "gather_row · 1",
            "sourceFacts": {
              "version": "qk_kv__ssa_v3"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
                "line": 1645,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 1",
            "sourceFacts": {
              "version": "qk_kv__ssa_v3"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
                "line": 1986,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.2",
          "before": {
            "label": "gather_row · 2",
            "sourceFacts": {
              "version": "qk_kv__ssa_v5"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
                "line": 1654,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 2",
            "sourceFacts": {
              "version": "qk_kv__ssa_v5"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
                "line": 1995,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.3",
          "before": {
            "label": "gather_row · 3",
            "sourceFacts": {
              "version": "qk_kv__ssa_v7"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
                "line": 1663,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 3",
            "sourceFacts": {
              "version": "qk_kv__ssa_v7"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
                "line": 2004,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.4",
          "before": {
            "label": "gather_row · 4",
            "sourceFacts": {
              "version": "qk_kv__ssa_v9"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/05_after_Simplify.py",
                "line": 1672,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 4",
            "sourceFacts": {
              "version": "qk_kv__ssa_v9"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
                "line": 2013,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.08.OutlineHierarchyScopes",
      "index": 8,
      "name": "OutlineHierarchyScopes",
      "phase": "outline",
      "lens": "call",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/08_after_OutlineHierarchyScopes.py",
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.09.OutlineIncoreScopes",
      "index": 9,
      "name": "OutlineIncoreScopes",
      "phase": "outline",
      "lens": "call",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "独立 InCore callable",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "独立 InCore callable",
        "precondition": "层级作用域仍嵌在主函数中",
        "produces": "独立 InCore callable",
        "invalidates": "原嵌套作用域身份",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 0,
          "statements": 0,
          "loops": 0,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 1,
          "statements": 134,
          "loops": 5,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "task.plan",
        "scope.qk-pv",
        "control.qk",
        "gather.0",
        "gather.1",
        "gather.2",
        "gather.3",
        "gather.4"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "task.plan",
          "before": {
            "label": "valid-qk-plan scope",
            "semanticKind": "scope",
            "attributes": {
              "target": "CORE_GROUP",
              "form": "scope",
              "dependencyOrder": 1
            }
          },
          "after": {
            "label": "valid-qk-plan task",
            "semanticKind": "task",
            "attributes": {
              "target": "AIV",
              "form": "submit",
              "dependencyOrder": 1
            }
          }
        },
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "label": "qk_pv · mixed InCore scope",
            "attributes": {
              "level": "InCore",
              "collapsedCount": 8
            }
          },
          "after": {
            "label": "qk_pv · outlined InCore callable",
            "attributes": {
              "level": "InCore",
              "collapsedCount": 8
            }
          }
        },
        {
          "op": "updateNode",
          "id": "control.qk",
          "before": {
            "attributes": {
              "rows": [
                {
                  "line": 1948,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1951,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1962,
                  "text": "if 0 < pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX):"
                },
                {
                  "line": 1972,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = 0"
                },
                {
                  "line": 2049,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1609,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1612,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1622,
                  "text": "if 0 < pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX):"
                },
                {
                  "line": 1631,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = 0"
                },
                {
                  "line": 1707,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "调用表达式展开：嵌套调用拆为临时值",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/06_after_NormalizeStmtStructure.py"
            }
          },
          "after": {
            "attributes": {
              "rows": [
                {
                  "line": 2739,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1338,
                  "text": "def qk_pv(qk_items_inline2347__ssa_v0: pl.Scalar[pl.INDEX], sparse_blk_li_inline2405__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], sparse_blk_mi_inline2404__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], sparse_blk_oi_inline2398__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32], qk_order_inline2351__ssa_v0: pl.Tensor[[1280], pl.INT32], sparse_bias_inline2381__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32], valid_block_mask_inline2385__ssa_v0: pl.Tensor[[t_dim_inline2369__ssa_v0, 5], pl.INT32], position_ids_t1_inline1288__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 1], pl.INT32], window_swa_indices__ssa_v0: pl.Tensor[[T_DYN, 128], pl.INT32], ori_kv_flat_inline2344__ssa_v1: pl.Tensor[[ori_block_num_inline2362__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16], cmp_sparse_indices_inline2383__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32], cmp_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32], cmp_kv_flat_inline2401__ssa_v0: pl.Tensor[[cmp_block_num_inline2376__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16], q_flat_inline2355__ssa_v0: pl.Tensor[[t_heads_inline2364__ssa_v0, 512], pl.BF16]) -> tuple[pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32]]:"
                },
                {
                  "line": 2729,
                  "text": "ret__tmp_v0_15: pl.Tuple[pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32], pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.submit(self.csa_slots_build_valid_qk_plan, cmp_sparse_indices_inline2383__ssa_v0, sparse_bias_inline2381__ssa_v0, t_dim_inline2369__ssa_v0, idx_topk_inline1280__ssa_v2, position_ids_t1_inline1288__ssa_v0, valid_block_mask_inline2385__ssa_v0, window_swa_indices__ssa_v0, qk_wcur_inline2412__ssa_v0, qk_order_inline2351__ssa_v0)"
                },
                {
                  "line": 2740,
                  "text": "ret__tmp_v0_16: pl.Tuple[pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32]] = self.qk_pv(qk_items_inline2347__ssa_v0, sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0, qk_order_inline2351__ssa_v0, sparse_bias_inline2381__rv_v2, valid_block_mask_inline2385__ssa_v0, position_ids_t1_inline1288__ssa_v0, window_swa_indices__ssa_v0, ori_kv_flat_inline2344__ssa_v1, cmp_sparse_indices_inline2383__rv_v2, cmp_block_table__ssa_v0, cmp_kv_flat_inline2401__ssa_v0, q_flat_inline2355__ssa_v0)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1948,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1951,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1962,
                  "text": "if 0 < pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX):"
                },
                {
                  "line": 1972,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = 0"
                },
                {
                  "line": 2049,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "InCore 抽取：计算体成为独立 qk_pv callable；计划作用域变为 submit",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/08_after_OutlineHierarchyScopes.py"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "gather.0",
          "before": {
            "label": "gather_row · 0",
            "sourceFacts": {
              "version": "qk_kv__ssa_v1"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
                "line": 1977,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 0",
            "sourceFacts": {
              "version": "qk_kv__ssa_v1"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
                "line": 1367,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.1",
          "before": {
            "label": "gather_row · 1",
            "sourceFacts": {
              "version": "qk_kv__ssa_v3"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
                "line": 1986,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 1",
            "sourceFacts": {
              "version": "qk_kv__ssa_v3"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
                "line": 1376,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.2",
          "before": {
            "label": "gather_row · 2",
            "sourceFacts": {
              "version": "qk_kv__ssa_v5"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
                "line": 1995,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 2",
            "sourceFacts": {
              "version": "qk_kv__ssa_v5"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
                "line": 1385,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.3",
          "before": {
            "label": "gather_row · 3",
            "sourceFacts": {
              "version": "qk_kv__ssa_v7"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
                "line": 2004,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 3",
            "sourceFacts": {
              "version": "qk_kv__ssa_v7"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
                "line": 1394,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.4",
          "before": {
            "label": "gather_row · 4",
            "sourceFacts": {
              "version": "qk_kv__ssa_v9"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/07_after_FlattenCallExpr.py",
                "line": 2013,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 4",
            "sourceFacts": {
              "version": "qk_kv__ssa_v9"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
                "line": 1403,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {},
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_hr__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "16):"
                }
              ],
              "spaces": [],
              "split": [],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": []
            }
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
          "line": 1338,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.10.OutlineClusterScopes",
      "index": 10,
      "name": "OutlineClusterScopes",
      "phase": "outline",
      "lens": "call",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "抽取 qk_pv_spmd 并以 spmd_submit 提交，保留依赖",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "抽取 qk_pv_spmd 并以 spmd_submit 提交，保留依赖",
        "precondition": "SPMD 作用域及其已有显式依赖",
        "produces": "抽取 qk_pv_spmd 并以 spmd_submit 提交，保留依赖",
        "invalidates": "内联 SPMD 作用域",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 1,
          "statements": 134,
          "loops": 5,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 139,
          "loops": 5,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "task.qk-pv",
        "control.qk",
        "gather.0",
        "gather.1",
        "gather.2",
        "gather.3",
        "gather.4"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "task.qk-pv",
          "before": {
            "label": "qk_pv · SPMD scope",
            "semanticKind": "scope",
            "attributes": {
              "target": "SPMD",
              "form": "scope",
              "dependencyOrder": 2
            }
          },
          "after": {
            "label": "qk_pv_spmd task",
            "semanticKind": "task",
            "attributes": {
              "target": "SPMD",
              "form": "spmd_submit",
              "dependencyOrder": 2
            }
          }
        },
        {
          "op": "updateNode",
          "id": "control.qk",
          "before": {
            "attributes": {
              "rows": [
                {
                  "line": 2739,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1338,
                  "text": "def qk_pv(qk_items_inline2347__ssa_v0: pl.Scalar[pl.INDEX], sparse_blk_li_inline2405__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], sparse_blk_mi_inline2404__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], sparse_blk_oi_inline2398__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32], qk_order_inline2351__ssa_v0: pl.Tensor[[1280], pl.INT32], sparse_bias_inline2381__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32], valid_block_mask_inline2385__ssa_v0: pl.Tensor[[t_dim_inline2369__ssa_v0, 5], pl.INT32], position_ids_t1_inline1288__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 1], pl.INT32], window_swa_indices__ssa_v0: pl.Tensor[[T_DYN, 128], pl.INT32], ori_kv_flat_inline2344__ssa_v1: pl.Tensor[[ori_block_num_inline2362__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16], cmp_sparse_indices_inline2383__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32], cmp_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32], cmp_kv_flat_inline2401__ssa_v0: pl.Tensor[[cmp_block_num_inline2376__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16], q_flat_inline2355__ssa_v0: pl.Tensor[[t_heads_inline2364__ssa_v0, 512], pl.BF16]) -> tuple[pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32]]:"
                },
                {
                  "line": 2729,
                  "text": "ret__tmp_v0_15: pl.Tuple[pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32], pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.submit(self.csa_slots_build_valid_qk_plan, cmp_sparse_indices_inline2383__ssa_v0, sparse_bias_inline2381__ssa_v0, t_dim_inline2369__ssa_v0, idx_topk_inline1280__ssa_v2, position_ids_t1_inline1288__ssa_v0, valid_block_mask_inline2385__ssa_v0, window_swa_indices__ssa_v0, qk_wcur_inline2412__ssa_v0, qk_order_inline2351__ssa_v0)"
                },
                {
                  "line": 2740,
                  "text": "ret__tmp_v0_16: pl.Tuple[pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32]] = self.qk_pv(qk_items_inline2347__ssa_v0, sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0, qk_order_inline2351__ssa_v0, sparse_bias_inline2381__rv_v2, valid_block_mask_inline2385__ssa_v0, position_ids_t1_inline1288__ssa_v0, window_swa_indices__ssa_v0, ori_kv_flat_inline2344__ssa_v1, cmp_sparse_indices_inline2383__rv_v2, cmp_block_table__ssa_v0, cmp_kv_flat_inline2401__ssa_v0, q_flat_inline2355__ssa_v0)"
                }
              ],
              "beforeRows": [
                {
                  "line": 1948,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1951,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1962,
                  "text": "if 0 < pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX):"
                },
                {
                  "line": 1972,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = 0"
                },
                {
                  "line": 2049,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                }
              ],
              "description": "InCore 抽取：计算体成为独立 qk_pv callable；计划作用域变为 submit",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/08_after_OutlineHierarchyScopes.py"
            }
          },
          "after": {
            "attributes": {
              "rows": [
                {
                  "line": 1445,
                  "text": "for qk_it_inline2413__idx_v0, (sparse_blk_li_inline2405__iter_v1, sparse_blk_mi_inline2404__iter_v1, sparse_blk_oi_inline2398__iter_v1) in pl.range(qk_lane_iters_inline2408__ssa_v0, init_values=(sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0)):"
                },
                {
                  "line": 1456,
                  "text": "if 0 < pl.cast(qk_block_valid_inline2422__ssa_v0, pl.INDEX):"
                },
                {
                  "line": 1466,
                  "text": "qk_run_lo_inline2372__ssa_v0: pl.Scalar[pl.INDEX] = 0"
                },
                {
                  "line": 1543,
                  "text": "qk_raw_inline2397__ssa_v0: pl.Tensor[[32, 128], pl.FP32] = pl.tensor.matmul(qk_q_tile_inline2338__ssa_v0, qk_kv_inline2415__rv_v15, a_trans=False, b_trans=True, c_matrix_nz=False, out_dtype=pl.FP32)"
                },
                {
                  "line": 2950,
                  "text": "ret__tmp_v0_43: pl.Tuple[pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qk_pv_spmd, qk_items_inline2347__ssa_v0, sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0, qk_order_inline2351__ssa_v0, sparse_bias_inline2381__rv_v2, valid_block_mask_inline2385__ssa_v0, position_ids_t1_inline1288__ssa_v0, window_swa_indices__ssa_v0, ori_kv_flat_inline2344__ssa_v1, cmp_sparse_indices_inline2383__rv_v2, cmp_block_table__ssa_v0, cmp_kv_flat_inline2401__ssa_v0, q_flat_inline2355__ssa_v0, deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], core_num=24, allow_early_resolve=True)"
                },
                {
                  "line": 1442,
                  "text": "def qk_pv(qk_items_inline2347__ssa_v0: pl.Scalar[pl.INDEX], sparse_blk_li_inline2405__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], sparse_blk_mi_inline2404__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], sparse_blk_oi_inline2398__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32], qk_order_inline2351__ssa_v0: pl.Tensor[[1280], pl.INT32], sparse_bias_inline2381__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32], valid_block_mask_inline2385__ssa_v0: pl.Tensor[[t_dim_inline2369__ssa_v0, 5], pl.INT32], position_ids_t1_inline1288__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 1], pl.INT32], window_swa_indices__ssa_v0: pl.Tensor[[T_DYN, 128], pl.INT32], ori_kv_flat_inline2344__ssa_v1: pl.Tensor[[ori_block_num_inline2362__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16], cmp_sparse_indices_inline2383__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32], cmp_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32], cmp_kv_flat_inline2401__ssa_v0: pl.Tensor[[cmp_block_num_inline2376__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16], q_flat_inline2355__ssa_v0: pl.Tensor[[t_heads_inline2364__ssa_v0, 512], pl.BF16]) -> tuple[pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32]]:"
                }
              ],
              "beforeRows": [
                {
                  "line": 2739,
                  "text": "with pl.spmd(24, name_hint=\"qk_pv_spmd\", deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], allow_early_resolve=True) as qk_tid_inline2349__ssa_v0:"
                },
                {
                  "line": 1338,
                  "text": "def qk_pv(qk_items_inline2347__ssa_v0: pl.Scalar[pl.INDEX], sparse_blk_li_inline2405__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], sparse_blk_mi_inline2404__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], sparse_blk_oi_inline2398__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32], qk_order_inline2351__ssa_v0: pl.Tensor[[1280], pl.INT32], sparse_bias_inline2381__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32], valid_block_mask_inline2385__ssa_v0: pl.Tensor[[t_dim_inline2369__ssa_v0, 5], pl.INT32], position_ids_t1_inline1288__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 1], pl.INT32], window_swa_indices__ssa_v0: pl.Tensor[[T_DYN, 128], pl.INT32], ori_kv_flat_inline2344__ssa_v1: pl.Tensor[[ori_block_num_inline2362__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16], cmp_sparse_indices_inline2383__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32], cmp_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32], cmp_kv_flat_inline2401__ssa_v0: pl.Tensor[[cmp_block_num_inline2376__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16], q_flat_inline2355__ssa_v0: pl.Tensor[[t_heads_inline2364__ssa_v0, 512], pl.BF16]) -> tuple[pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32]]:"
                },
                {
                  "line": 2729,
                  "text": "ret__tmp_v0_15: pl.Tuple[pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32], pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.submit(self.csa_slots_build_valid_qk_plan, cmp_sparse_indices_inline2383__ssa_v0, sparse_bias_inline2381__ssa_v0, t_dim_inline2369__ssa_v0, idx_topk_inline1280__ssa_v2, position_ids_t1_inline1288__ssa_v0, valid_block_mask_inline2385__ssa_v0, window_swa_indices__ssa_v0, qk_wcur_inline2412__ssa_v0, qk_order_inline2351__ssa_v0)"
                },
                {
                  "line": 2740,
                  "text": "ret__tmp_v0_16: pl.Tuple[pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32]] = self.qk_pv(qk_items_inline2347__ssa_v0, sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0, qk_order_inline2351__ssa_v0, sparse_bias_inline2381__rv_v2, valid_block_mask_inline2385__ssa_v0, position_ids_t1_inline1288__ssa_v0, window_swa_indices__ssa_v0, ori_kv_flat_inline2344__ssa_v1, cmp_sparse_indices_inline2383__rv_v2, cmp_block_table__ssa_v0, cmp_kv_flat_inline2401__ssa_v0, q_flat_inline2355__ssa_v0)"
                }
              ],
              "description": "Cluster 抽取：SPMD 作用域变为 qk_pv_spmd 的 spmd_submit",
              "source": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/10_after_OutlineClusterScopes.py",
              "beforeSource": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "gather.0",
          "before": {
            "label": "gather_row · 0",
            "sourceFacts": {
              "version": "qk_kv__ssa_v1"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
                "line": 1367,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 0",
            "sourceFacts": {
              "version": "qk_kv__ssa_v1"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/10_after_OutlineClusterScopes.py",
                "line": 1471,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.1",
          "before": {
            "label": "gather_row · 1",
            "sourceFacts": {
              "version": "qk_kv__ssa_v3"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
                "line": 1376,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 1",
            "sourceFacts": {
              "version": "qk_kv__ssa_v3"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/10_after_OutlineClusterScopes.py",
                "line": 1480,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.2",
          "before": {
            "label": "gather_row · 2",
            "sourceFacts": {
              "version": "qk_kv__ssa_v5"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
                "line": 1385,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 2",
            "sourceFacts": {
              "version": "qk_kv__ssa_v5"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/10_after_OutlineClusterScopes.py",
                "line": 1489,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.3",
          "before": {
            "label": "gather_row · 3",
            "sourceFacts": {
              "version": "qk_kv__ssa_v7"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
                "line": 1394,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 3",
            "sourceFacts": {
              "version": "qk_kv__ssa_v7"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/10_after_OutlineClusterScopes.py",
                "line": 1498,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "gather.4",
          "before": {
            "label": "gather_row · 4",
            "sourceFacts": {
              "version": "qk_kv__ssa_v9"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/09_after_OutlineIncoreScopes.py",
                "line": 1403,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "label": "gather_row · 4",
            "sourceFacts": {
              "version": "qk_kv__ssa_v9"
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/10_after_OutlineClusterScopes.py",
                "line": 1507,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/10_after_OutlineClusterScopes.py",
          "line": 1442,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/10_after_OutlineClusterScopes.py",
          "line": 1588,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.11.ConvertTensorToTileOps",
      "index": 11,
      "name": "ConvertTensorToTileOps",
      "phase": "lowering",
      "lens": "dataflow",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "Tile 值、显式 load/store 与 Tile 算子",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "Tile 值、显式 load/store 与 Tile 算子",
        "precondition": "Tensor 域算子已规范化",
        "produces": "Tile 值、显式 load/store 与 Tile 算子",
        "invalidates": "Tensor 域局部数据流",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 139,
          "loops": 5,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "control.qk",
        "value.q",
        "value.kv",
        "value.scores",
        "value.max",
        "value.prob",
        "value.sum",
        "value.out",
        "op.qk",
        "op.rowmax",
        "op.exp",
        "op.rowsum",
        "op.pv",
        "region.runs",
        "gather.0",
        "gather.1",
        "gather.2",
        "gather.3",
        "gather.4",
        "control.valid-gather",
        "gather.next.0",
        "gather.next.1",
        "gather.next.2",
        "gather.next.3",
        "gather.next.4",
        "scope.qk-pv"
      ],
      "delta": [
        {
          "op": "removeNode",
          "id": "control.qk",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "updateNode",
          "id": "value.q",
          "before": {
            "semanticKind": "tensor_value"
          },
          "after": {
            "semanticKind": "tile_value"
          }
        },
        {
          "op": "updateNode",
          "id": "value.kv",
          "before": {
            "semanticKind": "tensor_value"
          },
          "after": {
            "semanticKind": "tile_value"
          }
        },
        {
          "op": "updateNode",
          "id": "value.scores",
          "before": {
            "semanticKind": "tensor_value"
          },
          "after": {
            "semanticKind": "tile_value"
          }
        },
        {
          "op": "updateNode",
          "id": "value.max",
          "before": {
            "semanticKind": "tensor_value"
          },
          "after": {
            "semanticKind": "tile_value"
          }
        },
        {
          "op": "updateNode",
          "id": "value.prob",
          "before": {
            "semanticKind": "tensor_value"
          },
          "after": {
            "semanticKind": "tile_value"
          }
        },
        {
          "op": "updateNode",
          "id": "value.sum",
          "before": {
            "semanticKind": "tensor_value"
          },
          "after": {
            "semanticKind": "tile_value"
          }
        },
        {
          "op": "updateNode",
          "id": "value.out",
          "before": {
            "semanticKind": "tensor_value"
          },
          "after": {
            "semanticKind": "tile_value"
          }
        },
        {
          "op": "updateNode",
          "id": "op.qk",
          "before": {
            "label": "tensor.matmul · QKᵀ",
            "attributes": {
              "domain": "Tensor"
            }
          },
          "after": {
            "label": "tile.matmul · QKᵀ",
            "attributes": {
              "domain": "Tile"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "op.rowmax",
          "before": {
            "label": "tensor.row_max",
            "attributes": {
              "domain": "Tensor"
            }
          },
          "after": {
            "label": "tile.row_max",
            "attributes": {
              "domain": "Tile"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "op.exp",
          "before": {
            "label": "tensor.exp",
            "attributes": {
              "domain": "Tensor"
            }
          },
          "after": {
            "label": "tile.exp",
            "attributes": {
              "domain": "Tile"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "op.rowsum",
          "before": {
            "label": "tensor.row_sum",
            "attributes": {
              "domain": "Tensor"
            }
          },
          "after": {
            "label": "tile.row_sum",
            "attributes": {
              "domain": "Tile"
            }
          }
        },
        {
          "op": "updateNode",
          "id": "op.pv",
          "before": {
            "label": "tensor.matmul · PV",
            "attributes": {
              "domain": "Tensor"
            }
          },
          "after": {
            "label": "tile.matmul · PV",
            "attributes": {
              "domain": "Tile"
            }
          }
        },
        {
          "op": "removeNode",
          "id": "region.runs",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeNode",
          "id": "gather.0",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeNode",
          "id": "gather.1",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeNode",
          "id": "gather.2",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeNode",
          "id": "gather.3",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeNode",
          "id": "gather.4",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeEdge",
          "id": "control.valid-gather",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeEdge",
          "id": "gather.next.0",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeEdge",
          "id": "gather.next.1",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeEdge",
          "id": "gather.next.2",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeEdge",
          "id": "gather.next.3",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeEdge",
          "id": "gather.next.4",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_hr__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "16):"
                }
              ],
              "spaces": [],
              "split": [],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": []
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Mat",
                "Vec"
              ],
              "split": [],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": []
            }
          }
        },
        {
          "op": "updateNode",
          "id": "value.q",
          "before": {},
          "after": {
            "sourceFacts": {
              "spaces": [
                "Mat"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "value.kv",
          "before": {},
          "after": {
            "sourceFacts": {
              "spaces": [
                "Mat"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "value.scores",
          "before": {},
          "after": {
            "sourceFacts": {
              "spaces": [
                "Acc"
              ]
            }
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/11_after_ConvertTensorToTileOps.py",
          "line": 1559,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/11_after_ConvertTensorToTileOps.py",
          "line": 1711,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.12.OptimizeOrchTensors",
      "index": 12,
      "name": "OptimizeOrchTensors",
      "phase": "lowering",
      "lens": "dataflow",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/12_after_OptimizeOrchTensors.py",
          "line": 1559,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/12_after_OptimizeOrchTensors.py",
          "line": 1711,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.13.LowerCompositeOps",
      "index": 13,
      "name": "LowerCompositeOps",
      "phase": "lowering",
      "lens": "dataflow",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/13_after_LowerCompositeOps.py",
          "line": 1559,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/13_after_LowerCompositeOps.py",
          "line": 1711,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.14.FlattenTileNdTo2D",
      "index": 14,
      "name": "FlattenTileNdTo2D",
      "phase": "lowering",
      "lens": "dataflow",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "program-source-only",
      "summary": "整份程序 IR 有变化；qk_pv family 与提炼 DAG 保持不变。",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": {
        "before": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/13_after_LowerCompositeOps.py",
          "text": "643:                     pl.tile.store(t__tmp_v12, [scratch_base__ssa_v0 + 1, 0], pair_arena__ssa_v0)\n644:                     # Merge two arena rows and store their exact Top-512 pair row.\n645:                     left_inline141__ssa_v0: pl.Tile[[1, 1024], pl.FP32] = pl.tile.load(pair_arena__ssa_v0, [scratch_base__ssa_v0, 0], [1, 1024], [1, 1024])\n682:                     if right_slot_inline6__ssa_v0 < arena_base__ssa_v0 + group_count__ssa_v0:\n683:                         # Merge two arena rows and store their exact Top-512 pair row.\n684:                         left_inline1329__ssa_v0: pl.Tile[[1, 1024], pl.FP32] = pl.tile.load(pair_arena__ssa_v0, [left_slot_inline8__ssa_v0, 0], [1, 1024], [1, 1024])\n701:                         if right_slot_inline12__ssa_v0 < arena_base__ssa_v0 + level1_count__ssa_v0:\n702:                             # Merge two arena rows and store their exact Top-512 pair row.\n703:                             left_inline1334__ssa_v0: pl.Tile[[1, 1024], pl.FP32] = pl.tile.load(pair_arena__ssa_v0, [left_slot_inline14__ssa_v0, 0], [1, 1024], [1, 1024])\n720:                             if right_slot_inline18__ssa_v0 < arena_base__ssa_v0 + level2_count__ssa_v0:\n721:                                 # Merge two arena rows and store their exact Top-512 pair row.\n722:                                 left_inline1339__ssa_v0: pl.Tile[[1, 1024], pl.FP32] = pl.tile.load(pair_arena__ssa_v0, [left_slot_inline20__ssa_v0, 0], [1, 1024], [1, 1024])\n735:                             if right_slot_inline24__ssa_v0 < arena_base__ssa_v0 + level3_count__ssa_v0:\n736:                                 # Merge two arena rows and store their exact Top-512 pair row.\n737:                                 left_inline1344__ssa_v0: pl.Tile[[1, 1024], pl.FP32] = pl.tile.load(pair_arena__ssa_v0, [left_slot_inline26__ssa_v0, 0], [1, 1024], [1, 1024])\n1197:             kv_row_grid_inline1893__ssa_v0: pl.Tile[[64, 16], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(t__tmp_v181, kv_row_seed_inline1966__ssa_v0)\n1198:             kv_row_offset_inline1892__ssa_v0: pl.Tile[[16, 64], pl.FP32, pl.Mem.Vec] = pl.tile.transpose(kv_row_grid_inline1893__ssa_v0, 0, 1)\n1199:             t__tmp_v182: pl.Tile[[16, 64], pl.FP32, pl.Mem.Vec] = pl.tile.add(kv_swap_f_inline1895__ssa_v0, kv_row_offset_inline1892__ssa_v0)\n1294:         t__tile: pl.Tile[[8, 8], pl.FP32, pl.Mem.Vec] = pl.tile.load(pre_val_store_inline1529__ssa_v1, [t0_inline1476__ssa_v4, 0], [8, 8], [8, 8], target_memory=pl.Mem.Vec)\n1295:         pre_tile_t_inline1443__tile: pl.Tile[[8, 8], pl.FP32, pl.Mem.Vec] = pl.tile.transpose(t__tile, 0, 1)\n1296:         t__tile_1: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.slice(pre_tile_t_inline1443__tile, [1, 8], [0, 0])\n1439:             qrp_row_grid_inline1656__ssa_v0: pl.Tile[[64, 8], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(t__tmp_v99, qrp_row_seed_inline1664__ssa_v0)\n1440:             qrp_row_offset_inline1655__ssa_v0: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.transpose(qrp_row_grid_inline1656__ssa_v0, 0, 1)\n1441:             t__tmp_v100: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.add(qrp_tail_dup_f_inline1657__ssa_v0, qrp_row_offset_inline1655__ssa_v0)\n1532:             qrp_row_grid_inline1702__ssa_v0: pl.Tile[[64, 8], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(t__tmp_v120, qrp_row_seed_inline1710__ssa_v0)\n1533:             qrp_row_offset_inline1701__ssa_v0: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.transpose(qrp_row_grid_inline1702__ssa_v0, 0, 1)\n1534:             t__tmp_v121: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.add(qrp_tail_dup_f_inline1703__ssa_v0, qrp_row_offset_inline1701__ssa_v0)\n1789:                 q_row_grid_inline1820__ssa_v0: pl.Tile[[64, 8], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(t__tmp_v150, q_row_seed_inline1759__ssa_v0)\n1790:                 q_row_offset_inline1885__ssa_v0: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.transpose(q_row_grid_inline1820__ssa_v0, 0, 1)\n1791:                 t__tmp_v151: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.add(q_swap_f_inline1803__ssa_v0, q_row_offset_inline1885__ssa_v0)"
        },
        "after": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/14_after_FlattenTileNdTo2D.py",
          "text": "1192:             kv_row_grid_inline1893__ssa_v0: pl.Tile[[64, 16], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(t__tmp_v181, kv_row_seed_inline1966__ssa_v0)\n1193:             transpose_tmp: pl.Tile[[64, 16], pl.FP32, pl.Mem.Vec] = pl.tile.create([64, 16], dtype=pl.FP32, target_memory=pl.Mem.Vec)\n1194:             kv_row_offset_inline1892__ssa_v0: pl.Tile[[16, 64], pl.FP32, pl.Mem.Vec] = pl.tile.transpose(kv_row_grid_inline1893__ssa_v0, 0, 1, transpose_tmp)\n1195:             t__tmp_v182: pl.Tile[[16, 64], pl.FP32, pl.Mem.Vec] = pl.tile.add(kv_swap_f_inline1895__ssa_v0, kv_row_offset_inline1892__ssa_v0)\n1290:         t__tile: pl.Tile[[8, 8], pl.FP32, pl.Mem.Vec] = pl.tile.load(pre_val_store_inline1529__ssa_v1, [t0_inline1476__ssa_v4, 0], [8, 8], [8, 8], target_memory=pl.Mem.Vec)\n1291:         transpose_tmp: pl.Tile[[8, 8], pl.FP32, pl.Mem.Vec] = pl.tile.create([8, 8], dtype=pl.FP32, target_memory=pl.Mem.Vec)\n1292:         pre_tile_t_inline1443__tile: pl.Tile[[8, 8], pl.FP32, pl.Mem.Vec] = pl.tile.transpose(t__tile, 0, 1, transpose_tmp)\n1293:         t__tile_1: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.slice(pre_tile_t_inline1443__tile, [1, 8], [0, 0])\n1436:             qrp_row_grid_inline1656__ssa_v0: pl.Tile[[64, 8], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(t__tmp_v99, qrp_row_seed_inline1664__ssa_v0)\n1437:             transpose_tmp: pl.Tile[[64, 8], pl.FP32, pl.Mem.Vec] = pl.tile.create([64, 8], dtype=pl.FP32, target_memory=pl.Mem.Vec)\n1438:             qrp_row_offset_inline1655__ssa_v0: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.transpose(qrp_row_grid_inline1656__ssa_v0, 0, 1, transpose_tmp)\n1439:             t__tmp_v100: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.add(qrp_tail_dup_f_inline1657__ssa_v0, qrp_row_offset_inline1655__ssa_v0)\n1530:             qrp_row_grid_inline1702__ssa_v0: pl.Tile[[64, 8], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(t__tmp_v120, qrp_row_seed_inline1710__ssa_v0)\n1531:             transpose_tmp: pl.Tile[[64, 8], pl.FP32, pl.Mem.Vec] = pl.tile.create([64, 8], dtype=pl.FP32, target_memory=pl.Mem.Vec)\n1532:             qrp_row_offset_inline1701__ssa_v0: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.transpose(qrp_row_grid_inline1702__ssa_v0, 0, 1, transpose_tmp)\n1533:             t__tmp_v121: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.add(qrp_tail_dup_f_inline1703__ssa_v0, qrp_row_offset_inline1701__ssa_v0)\n1788:                 q_row_grid_inline1820__ssa_v0: pl.Tile[[64, 8], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(t__tmp_v150, q_row_seed_inline1759__ssa_v0)\n1789:                 transpose_tmp: pl.Tile[[64, 8], pl.FP32, pl.Mem.Vec] = pl.tile.create([64, 8], dtype=pl.FP32, target_memory=pl.Mem.Vec)\n1790:                 q_row_offset_inline1885__ssa_v0: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.transpose(q_row_grid_inline1820__ssa_v0, 0, 1, transpose_tmp)\n1791:                 t__tmp_v151: pl.Tile[[8, 64], pl.FP32, pl.Mem.Vec] = pl.tile.add(q_swap_f_inline1803__ssa_v0, q_row_offset_inline1885__ssa_v0)"
        }
      },
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "变化在 qk_pv 场景之外；当前图保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/14_after_FlattenTileNdTo2D.py",
          "line": 1558,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/14_after_FlattenTileNdTo2D.py",
          "line": 1710,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.15.BlockNzTensorViews",
      "index": 15,
      "name": "BlockNzTensorViews",
      "phase": "lowering",
      "lens": "dataflow",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/15_after_BlockNzTensorViews.py",
          "line": 1558,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/15_after_BlockNzTensorViews.py",
          "line": 1710,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.16.LegalizeTileCast",
      "index": 16,
      "name": "LegalizeTileCast",
      "phase": "lowering",
      "lens": "dataflow",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/16_after_LegalizeTileCast.py",
          "line": 1558,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/16_after_LegalizeTileCast.py",
          "line": 1710,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.17.AutoTileMatmulL0",
      "index": 17,
      "name": "AutoTileMatmulL0",
      "phase": "lowering",
      "lens": "dataflow",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "QK/PV 的 L0 matmul 循环结构",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "QK/PV 的 L0 matmul 循环结构",
        "precondition": "Tile matmul 尚未落到 L0 分块结构",
        "produces": "QK/PV 的 L0 matmul 循环结构",
        "invalidates": "未分块的 matmul 形态",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 145,
          "loops": 4,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 156,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "op.qk",
        "op.pv",
        "scope.qk-pv"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "op.qk",
          "before": {
            "label": "tile.matmul · QKᵀ"
          },
          "after": {
            "label": "tile.matmul · QKᵀ · L0"
          }
        },
        {
          "op": "updateNode",
          "id": "op.pv",
          "before": {
            "label": "tile.matmul · PV"
          },
          "after": {
            "label": "tile.matmul · PV · L0"
          }
        },
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Mat",
                "Vec"
              ],
              "split": [],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": []
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": []
            }
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/17_after_AutoTileMatmulL0.py",
          "line": 1598,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/17_after_AutoTileMatmulL0.py",
          "line": 1761,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.18.CanonicalizeTileSlice",
      "index": 18,
      "name": "CanonicalizeTileSlice",
      "phase": "lowering",
      "lens": "dataflow",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "program-source-only",
      "summary": "整份程序 IR 有变化；qk_pv family 与提炼 DAG 保持不变。",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": {
        "before": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/17_after_AutoTileMatmulL0.py",
          "text": "329:                 m_swapped_inline1207__tile: pl.Tile[[16, 64], pl.FP32, pl.Mem.Vec] = gather_rv\n330:                 t__tile_12: pl.Tile[[16, 64], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(m_rope_inline1208__tile, m_cos_il_inline1286__tile)\n331:                 t__tile_13: pl.Tile[[16, 64], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(m_swapped_inline1207__tile, m_sin_signed_inline1225__tile)"
        },
        "after": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/18_after_CanonicalizeTileSlice.py",
          "text": "329:                 m_swapped_inline1207__tile: pl.Tile[[16, 64], pl.FP32, pl.Mem.Vec] = gather_rv\n330:                 m_rope_inline1208__tile_textract: pl.Tile[[16, 64], pl.FP32, pl.Mem.Vec] = pl.tile.extract(t__tile_10, 0, 448, [16, 64], target_memory=pl.Mem.Vec)\n331:                 t__tile_12: pl.Tile[[16, 64], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(m_rope_inline1208__tile_textract, m_cos_il_inline1286__tile)\n332:                 t__tile_13: pl.Tile[[16, 64], pl.FP32, pl.Mem.Vec] = pl.tile.col_expand_mul(m_swapped_inline1207__tile, m_sin_signed_inline1225__tile)"
        }
      },
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "变化在 qk_pv 场景之外；当前图保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 156,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 156,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/18_after_CanonicalizeTileSlice.py",
          "line": 1599,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/18_after_CanonicalizeTileSlice.py",
          "line": 1762,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.19.InferTileMemorySpace",
      "index": 19,
      "name": "InferTileMemorySpace",
      "phase": "lowering",
      "lens": "memory",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "qk_pv 源 IR 发生可观测改写",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "qk_pv 源 IR 发生可观测改写",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "qk_pv 源 IR 发生可观测改写",
        "invalidates": "被替换的局部 IR 形态",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 156,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 157,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "value.scores"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "value.scores",
          "before": {
            "sourceFacts": {
              "spaces": [
                "Acc"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "spaces": [
                "Acc",
                "Vec"
              ]
            }
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/19_after_InferTileMemorySpace.py",
          "line": 1614,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/19_after_InferTileMemorySpace.py",
          "line": 1778,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.20.InsertMxScaleAddr",
      "index": 20,
      "name": "InsertMxScaleAddr",
      "phase": "lowering",
      "lens": "memory",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 157,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 157,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/20_after_InsertMxScaleAddr.py",
          "line": 1614,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/20_after_InsertMxScaleAddr.py",
          "line": 1778,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.21.ResolveBackendOpLayouts",
      "index": 21,
      "name": "ResolveBackendOpLayouts",
      "phase": "lowering",
      "lens": "dataflow",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "program-source-only",
      "summary": "整份程序 IR 有变化；qk_pv family 与提炼 DAG 保持不变。",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": {
        "before": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/20_after_InsertMxScaleAddr.py",
          "text": "96:             t__tmp_v41: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(row0_cur_inline1565__iter_v1, row_sum_tmp_iter_inline1562__ssa_v0)\n97:             row0_rowsum_inline1571__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.adds(t__tmp_v41, 9.9999999999999995e-07)\n98:             t__tmp_v42: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(row1_cur_inline1449__iter_v1, row_sum_tmp_iter_inline1562__ssa_v0)\n99:             row1_rowsum_inline1469__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.adds(t__tmp_v42, 9.9999999999999995e-07)\n100:             t__tmp_v43: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(row2_cur_inline1566__iter_v1, row_sum_tmp_iter_inline1562__ssa_v0)\n101:             row2_rowsum_inline1573__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.adds(t__tmp_v43, 9.9999999999999995e-07)\n102:             t__tmp_v44: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(row3_cur_inline1569__iter_v1, row_sum_tmp_iter_inline1562__ssa_v0)\n103:             row3_rowsum_inline1574__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.adds(t__tmp_v44, 9.9999999999999995e-07)\n104:             row0_norm_inline1576__ssa_v0: pl.Tile[[8, 8], pl.FP32, pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.row_expand_div(row0_cur_inline1565__iter_v1, row0_rowsum_inline1571__ssa_v0)\n293:                     m_cur_oi_inline1216__tile: pl.Tile[[16, 512], pl.FP32, pl.Mem.Vec] = pl.tile.load(sparse_blk_oi_inline1233__ssa_v0, [m_row_inline1218__ssa_v0, 0], [16, 512], [16, 512], target_memory=pl.Mem.Vec)\n294:                     m_mi_new_inline1215__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.maximum(m_mi_inline1221__iter_v1, m_cur_mi_inline1217__tile)\n295:                     t__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.sub(m_mi_inline1221__iter_v1, m_mi_new_inline1215__tile)\n296:                     m_alpha_inline1214__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.exp(t__tile)\n297:                     t__tile_1: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.sub(m_cur_mi_inline1217__tile, m_mi_new_inline1215__tile)\n298:                     m_beta_inline1213__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.exp(t__tile_1)\n299:                     t__tile_2: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.mul(m_alpha_inline1214__tile, m_li_inline1302__iter_v1)\n300:                     t__tile_3: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.mul(m_beta_inline1213__tile, m_cur_li_inline1293__tile)\n301:                     m_li_inline1302__tile_1: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.add(t__tile_2, t__tile_3)\n302:                     t__tile_4: pl.Tile[[16, 512], pl.FP32, pl.Mem.Vec] = pl.tile.row_expand_mul(m_oi_inline1220__iter_v1, m_alpha_inline1214__tile)\n308:                 n_sink_bias_inline1266__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_6, [16, 1])\n309:                 t__tile_7: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.sub(m_mi_inline1221__rv_v2, m_mi_inline1221__rv_v2)\n310:                 n_sink_tile_inline1212__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.add(t__tile_7, n_sink_bias_inline1266__tile)\n311:                 t__tile_8: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.sub(n_sink_tile_inline1212__tile, m_mi_inline1221__rv_v2)\n312:                 t__tile_9: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.exp(t__tile_8)\n313:                 n_denom_inline1254__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.add(m_li_inline1302__rv_v2, t__tile_9)\n314:                 t__tile_10: pl.Tile[[16, 512], pl.FP32, pl.Mem.Vec] = pl.tile.row_expand_div(m_oi_inline1220__rv_v2, n_denom_inline1254__tile)\n508:             t__tile_1: pl.Tile[[8, 1], pl.INT32, pl.Mem.Vec] = pl.tile.load(position_ids_t1_inline1288__ssa_v0, [bias_t0_inline2361__idx_v0, 0], [8, 1], [8, 1], target_memory=pl.Mem.Vec)\n509:             c_pos_inline2359__tile: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.cast(t__tile_1, target_type=pl.FP32, mode='round')\n510:             t__tile_2: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.adds(c_pos_inline2359__tile, 1.0)\n511:             c_pos_scaled_inline2417__tile: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.muls(t__tile_2, 0.25)\n512:             c_pos_i32_inline2358__tile: pl.Tile[[8, 1], pl.INT32, pl.Mem.Vec] = pl.tile.cast(c_pos_scaled_inline2417__tile, target_type=pl.INT32, mode='trunc')\n513:             c_pos_q_inline2367__tile: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.cast(c_pos_i32_inline2358__tile, target_type=pl.FP32, mode='round')\n514:             t__tile_3: pl.Tile[[8, 512], pl.FP32, pl.Mem.Vec] = pl.tile.full([8, 512], dtype=pl.FP32, value=1.0)\n997:                     t__tile_3: pl.Tile[[32, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(score_fp32_v3_inline33_inline2187__tile, tmp_tile)\n998:                     score_inline58_inline2180__tile: pl.Tile[[32, 1], pl.FP32, pl.Mem.Vec] = pl.tile.mul(t__tile_3, kv_scale_inline32_inline2184__tile)\n999:                     score_row_inline31_inline2296__tile: pl.Tile[[1, 32], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(score_inline58_inline2180__tile, [1, 32])\n1873:                     q_head_sq_sum_tail_inline1752__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(q_head_sq_tail_inline1753__ssa_v0, q_head_reduce_tmp_inline1760__ssa_v0)\n1874:                     t__tmp_v152: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.muls(q_head_sq_sum_tail_inline1752__ssa_v0, 0.001953125)\n1875:                     t__tmp_v153: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.adds(t__tmp_v152, 9.9999999999999995e-07)\n1876:                     t__tmp_v154: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.sqrt(t__tmp_v153)\n1877:                     q_head_inv_rms_tail_inline1783__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.recip(t__tmp_v154)\n1878:                     t__tmp_v155: pl.Tile[[8, 448], pl.FP32, pl.Mem.Vec] = pl.tile.slice(q_head_dq_tail_inline1806__ssa_v0, [8, 448], [0, 0])\n2278:         variance_inline1990__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_2, [16, 1])\n2279:         t__tile_3: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.sqrt(variance_inline1990__tile)\n2280:         inv_rms_inline1984__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.recip(t__tile_3)\n2281:         for k0_inline1983__idx_v0, (normed_kv_inline2016__iter_v1,) in pl.range(0, 448, 64, init_values=(normed_kv_inline2016__ssa_v0,)):\n2355:         variance_inline2082__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_2, [16, 1])\n2356:         t__tile_3: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.sqrt(variance_inline2082__tile)\n2357:         inv_rms_inline2122__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.recip(t__tile_3)\n2358:         for k0_inline2081__idx_v0, (normed_kv_inline2164__iter_v1,) in pl.pipeline(0, 64, 64, stage=2, init_values=(normed_kv_inline2164__ssa_v0,)):"
        },
        "after": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/21_after_ResolveBackendOpLayouts.py",
          "text": "96:             t__tmp_v41: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(row0_cur_inline1565__iter_v1, row_sum_tmp_iter_inline1562__ssa_v0)\n97:             row0_rowsum_inline1571__rm_a0_tmp_v0: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tmp_v41, [1, 8])\n98:             row0_rowsum_inline1571__row_major_tmp_v1: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.adds(row0_rowsum_inline1571__rm_a0_tmp_v0, 9.9999999999999995e-07)\n99:             row0_rowsum_inline1571__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(row0_rowsum_inline1571__row_major_tmp_v1, [8, 1])\n100:             t__tmp_v42: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(row1_cur_inline1449__iter_v1, row_sum_tmp_iter_inline1562__ssa_v0)\n101:             row1_rowsum_inline1469__rm_a0_tmp_v2: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tmp_v42, [1, 8])\n102:             row1_rowsum_inline1469__row_major_tmp_v3: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.adds(row1_rowsum_inline1469__rm_a0_tmp_v2, 9.9999999999999995e-07)\n103:             row1_rowsum_inline1469__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(row1_rowsum_inline1469__row_major_tmp_v3, [8, 1])\n104:             t__tmp_v43: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(row2_cur_inline1566__iter_v1, row_sum_tmp_iter_inline1562__ssa_v0)\n105:             row2_rowsum_inline1573__rm_a0_tmp_v4: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tmp_v43, [1, 8])\n106:             row2_rowsum_inline1573__row_major_tmp_v5: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.adds(row2_rowsum_inline1573__rm_a0_tmp_v4, 9.9999999999999995e-07)\n107:             row2_rowsum_inline1573__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(row2_rowsum_inline1573__row_major_tmp_v5, [8, 1])\n108:             t__tmp_v44: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(row3_cur_inline1569__iter_v1, row_sum_tmp_iter_inline1562__ssa_v0)\n109:             row3_rowsum_inline1574__rm_a0_tmp_v6: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tmp_v44, [1, 8])\n110:             row3_rowsum_inline1574__row_major_tmp_v7: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.adds(row3_rowsum_inline1574__rm_a0_tmp_v6, 9.9999999999999995e-07)\n111:             row3_rowsum_inline1574__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(row3_rowsum_inline1574__row_major_tmp_v7, [8, 1])\n112:             row0_norm_inline1576__ssa_v0: pl.Tile[[8, 8], pl.FP32, pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.row_expand_div(row0_cur_inline1565__iter_v1, row0_rowsum_inline1571__ssa_v0)\n301:                     m_cur_oi_inline1216__tile: pl.Tile[[16, 512], pl.FP32, pl.Mem.Vec] = pl.tile.load(sparse_blk_oi_inline1233__ssa_v0, [m_row_inline1218__ssa_v0, 0], [16, 512], [16, 512], target_memory=pl.Mem.Vec)\n302:                     m_mi_new_inline1215__rm_a0_tmp_v0: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_mi_inline1221__iter_v1, [1, 16])\n303:                     m_mi_new_inline1215__rm_a1_tmp_v1: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_cur_mi_inline1217__tile, [1, 16])\n304:                     m_mi_new_inline1215__row_major_tmp_v2: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.maximum(m_mi_new_inline1215__rm_a0_tmp_v0, m_mi_new_inline1215__rm_a1_tmp_v1)\n305:                     m_mi_new_inline1215__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_mi_new_inline1215__row_major_tmp_v2, [16, 1])\n306:                     t__rm_a0_tmp_v3: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_mi_inline1221__iter_v1, [1, 16])\n307:                     t__rm_a1_tmp_v4: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_mi_new_inline1215__tile, [1, 16])\n308:                     t__row_major_tmp_v5: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.sub(t__rm_a0_tmp_v3, t__rm_a1_tmp_v4)\n309:                     t__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v5, [16, 1])\n310:                     m_alpha_inline1214__rm_a0_tmp_v6: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile, [1, 16])\n311:                     m_alpha_inline1214__row_major_tmp_v7: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.exp(m_alpha_inline1214__rm_a0_tmp_v6)\n312:                     m_alpha_inline1214__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_alpha_inline1214__row_major_tmp_v7, [16, 1])\n313:                     t__rm_a0_tmp_v8: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_cur_mi_inline1217__tile, [1, 16])\n314:                     t__rm_a1_tmp_v9: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_mi_new_inline1215__tile, [1, 16])\n315:                     t__row_major_tmp_v10: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.sub(t__rm_a0_tmp_v8, t__rm_a1_tmp_v9)\n316:                     t__tile_1: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v10, [16, 1])\n317:                     m_beta_inline1213__rm_a0_tmp_v11: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_1, [1, 16])\n318:                     m_beta_inline1213__row_major_tmp_v12: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.exp(m_beta_inline1213__rm_a0_tmp_v11)\n319:                     m_beta_inline1213__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_beta_inline1213__row_major_tmp_v12, [16, 1])\n320:                     t__rm_a0_tmp_v13: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_alpha_inline1214__tile, [1, 16])\n321:                     t__rm_a1_tmp_v14: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_li_inline1302__iter_v1, [1, 16])\n322:                     t__row_major_tmp_v15: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.mul(t__rm_a0_tmp_v13, t__rm_a1_tmp_v14)\n323:                     t__tile_2: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v15, [16, 1])\n324:                     t__rm_a0_tmp_v16: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_beta_inline1213__tile, [1, 16])\n325:                     t__rm_a1_tmp_v17: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_cur_li_inline1293__tile, [1, 16])\n326:                     t__row_major_tmp_v18: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.mul(t__rm_a0_tmp_v16, t__rm_a1_tmp_v17)\n327:                     t__tile_3: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v18, [16, 1])\n328:                     m_li_inline1302__rm_a0_tmp_v19: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_2, [1, 16])\n329:                     m_li_inline1302__rm_a1_tmp_v20: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_3, [1, 16])\n330:                     m_li_inline1302__row_major_tmp_v21: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.add(m_li_inline1302__rm_a0_tmp_v19, m_li_inline1302__rm_a1_tmp_v20)\n331:                     m_li_inline1302__tile_1: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_li_inline1302__row_major_tmp_v21, [16, 1])\n332:                     t__tile_4: pl.Tile[[16, 512], pl.FP32, pl.Mem.Vec] = pl.tile.row_expand_mul(m_oi_inline1220__iter_v1, m_alpha_inline1214__tile)\n338:                 n_sink_bias_inline1266__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_6, [16, 1])\n339:                 t__rm_a0_tmp_v22: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_mi_inline1221__rv_v2, [1, 16])\n340:                 t__rm_a1_tmp_v23: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_mi_inline1221__rv_v2, [1, 16])\n341:                 t__row_major_tmp_v24: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.sub(t__rm_a0_tmp_v22, t__rm_a1_tmp_v23)\n342:                 t__tile_7: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v24, [16, 1])\n343:                 n_sink_tile_inline1212__rm_a0_tmp_v25: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_7, [1, 16])\n344:                 n_sink_tile_inline1212__rm_a1_tmp_v26: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(n_sink_bias_inline1266__tile, [1, 16])\n345:                 n_sink_tile_inline1212__row_major_tmp_v27: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.add(n_sink_tile_inline1212__rm_a0_tmp_v25, n_sink_tile_inline1212__rm_a1_tmp_v26)\n346:                 n_sink_tile_inline1212__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(n_sink_tile_inline1212__row_major_tmp_v27, [16, 1])\n347:                 t__rm_a0_tmp_v28: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(n_sink_tile_inline1212__tile, [1, 16])\n348:                 t__rm_a1_tmp_v29: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_mi_inline1221__rv_v2, [1, 16])\n349:                 t__row_major_tmp_v30: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.sub(t__rm_a0_tmp_v28, t__rm_a1_tmp_v29)\n350:                 t__tile_8: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v30, [16, 1])\n351:                 t__rm_a0_tmp_v31: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_8, [1, 16])\n352:                 t__row_major_tmp_v32: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.exp(t__rm_a0_tmp_v31)\n353:                 t__tile_9: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v32, [16, 1])\n354:                 n_denom_inline1254__rm_a0_tmp_v33: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(m_li_inline1302__rv_v2, [1, 16])\n355:                 n_denom_inline1254__rm_a1_tmp_v34: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_9, [1, 16])\n356:                 n_denom_inline1254__row_major_tmp_v35: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.add(n_denom_inline1254__rm_a0_tmp_v33, n_denom_inline1254__rm_a1_tmp_v34)\n357:                 n_denom_inline1254__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(n_denom_inline1254__row_major_tmp_v35, [16, 1])\n358:                 t__tile_10: pl.Tile[[16, 512], pl.FP32, pl.Mem.Vec] = pl.tile.row_expand_div(m_oi_inline1220__rv_v2, n_denom_inline1254__tile)\n552:             t__tile_1: pl.Tile[[8, 1], pl.INT32, pl.Mem.Vec] = pl.tile.load(position_ids_t1_inline1288__ssa_v0, [bias_t0_inline2361__idx_v0, 0], [8, 1], [8, 1], target_memory=pl.Mem.Vec)\n553:             c_pos_inline2359__rm_a0_tmp_v0: pl.Tile[[1, 8], pl.INT32, pl.Mem.Vec] = pl.tile.reshape(t__tile_1, [1, 8])\n554:             c_pos_inline2359__row_major_tmp_v1: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.cast(c_pos_inline2359__rm_a0_tmp_v0, target_type=pl.FP32, mode='round')\n555:             c_pos_inline2359__tile: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(c_pos_inline2359__row_major_tmp_v1, [8, 1])\n556:             t__rm_a0_tmp_v2: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(c_pos_inline2359__tile, [1, 8])\n557:             t__row_major_tmp_v3: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.adds(t__rm_a0_tmp_v2, 1.0)\n558:             t__tile_2: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v3, [8, 1])\n559:             c_pos_scaled_inline2417__rm_a0_tmp_v4: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_2, [1, 8])\n560:             c_pos_scaled_inline2417__row_major_tmp_v5: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.muls(c_pos_scaled_inline2417__rm_a0_tmp_v4, 0.25)\n561:             c_pos_scaled_inline2417__tile: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(c_pos_scaled_inline2417__row_major_tmp_v5, [8, 1])\n562:             c_pos_i32_inline2358__rm_a0_tmp_v6: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(c_pos_scaled_inline2417__tile, [1, 8])\n563:             c_pos_i32_inline2358__row_major_tmp_v7: pl.Tile[[1, 8], pl.INT32, pl.Mem.Vec] = pl.tile.cast(c_pos_i32_inline2358__rm_a0_tmp_v6, target_type=pl.INT32, mode='trunc')\n564:             c_pos_i32_inline2358__tile: pl.Tile[[8, 1], pl.INT32, pl.Mem.Vec] = pl.tile.reshape(c_pos_i32_inline2358__row_major_tmp_v7, [8, 1])\n565:             c_pos_q_inline2367__rm_a0_tmp_v8: pl.Tile[[1, 8], pl.INT32, pl.Mem.Vec] = pl.tile.reshape(c_pos_i32_inline2358__tile, [1, 8])\n566:             c_pos_q_inline2367__row_major_tmp_v9: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.cast(c_pos_q_inline2367__rm_a0_tmp_v8, target_type=pl.FP32, mode='round')\n567:             c_pos_q_inline2367__tile: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(c_pos_q_inline2367__row_major_tmp_v9, [8, 1])\n568:             t__tile_3: pl.Tile[[8, 512], pl.FP32, pl.Mem.Vec] = pl.tile.full([8, 512], dtype=pl.FP32, value=1.0)\n1051:                     t__tile_3: pl.Tile[[32, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(score_fp32_v3_inline33_inline2187__tile, tmp_tile)\n1052:                     score_inline58_inline2180__rm_a0_tmp_v0: pl.Tile[[1, 32], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_3, [1, 32])\n1053:                     score_inline58_inline2180__rm_a1_tmp_v1: pl.Tile[[1, 32], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(kv_scale_inline32_inline2184__tile, [1, 32])\n1054:                     score_inline58_inline2180__row_major_tmp_v2: pl.Tile[[1, 32], pl.FP32, pl.Mem.Vec] = pl.tile.mul(score_inline58_inline2180__rm_a0_tmp_v0, score_inline58_inline2180__rm_a1_tmp_v1)\n1055:                     score_inline58_inline2180__tile: pl.Tile[[32, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(score_inline58_inline2180__row_major_tmp_v2, [32, 1])\n1056:                     score_row_inline31_inline2296__tile: pl.Tile[[1, 32], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(score_inline58_inline2180__tile, [1, 32])\n1930:                     q_head_sq_sum_tail_inline1752__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(q_head_sq_tail_inline1753__ssa_v0, q_head_reduce_tmp_inline1760__ssa_v0)\n1931:                     t__rm_a0_tmp_v0: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(q_head_sq_sum_tail_inline1752__ssa_v0, [1, 8])\n1932:                     t__row_major_tmp_v1: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.muls(t__rm_a0_tmp_v0, 0.001953125)\n1933:                     t__tmp_v152: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v1, [8, 1])\n1934:                     t__rm_a0_tmp_v2: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tmp_v152, [1, 8])\n1935:                     t__row_major_tmp_v3: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.adds(t__rm_a0_tmp_v2, 9.9999999999999995e-07)\n1936:                     t__tmp_v153: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v3, [8, 1])\n1937:                     t__rm_a0_tmp_v4: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tmp_v153, [1, 8])\n1938:                     t__row_major_tmp_v5: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.sqrt(t__rm_a0_tmp_v4)\n1939:                     t__tmp_v154: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v5, [8, 1])\n1940:                     q_head_inv_rms_tail_inline1783__rm_a0_tmp_v6: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tmp_v154, [1, 8])\n1941:                     q_head_inv_rms_tail_inline1783__row_major_tmp_v7: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.recip(q_head_inv_rms_tail_inline1783__rm_a0_tmp_v6)\n1942:                     q_head_inv_rms_tail_inline1783__ssa_v0: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(q_head_inv_rms_tail_inline1783__row_major_tmp_v7, [8, 1])\n1943:                     t__tmp_v155: pl.Tile[[8, 448], pl.FP32, pl.Mem.Vec] = pl.tile.slice(q_head_dq_tail_inline1806__ssa_v0, [8, 448], [0, 0])\n2343:         variance_inline1990__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_2, [16, 1])\n2344:         t__rm_a0_tmp_v0: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(variance_inline1990__tile, [1, 16])\n2345:         t__row_major_tmp_v1: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.sqrt(t__rm_a0_tmp_v0)\n2346:         t__tile_3: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v1, [16, 1])\n2347:         inv_rms_inline1984__rm_a0_tmp_v2: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_3, [1, 16])\n2348:         inv_rms_inline1984__row_major_tmp_v3: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.recip(inv_rms_inline1984__rm_a0_tmp_v2)\n2349:         inv_rms_inline1984__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(inv_rms_inline1984__row_major_tmp_v3, [16, 1])\n2350:         for k0_inline1983__idx_v0, (normed_kv_inline2016__iter_v1,) in pl.range(0, 448, 64, init_values=(normed_kv_inline2016__ssa_v0,)):\n2424:         variance_inline2082__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_2, [16, 1])\n2425:         t__rm_a0_tmp_v0: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(variance_inline2082__tile, [1, 16])\n2426:         t__row_major_tmp_v1: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.sqrt(t__rm_a0_tmp_v0)\n2427:         t__tile_3: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__row_major_tmp_v1, [16, 1])\n2428:         inv_rms_inline2122__rm_a0_tmp_v2: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(t__tile_3, [1, 16])\n2429:         inv_rms_inline2122__row_major_tmp_v3: pl.Tile[[1, 16], pl.FP32, pl.Mem.Vec] = pl.tile.recip(inv_rms_inline2122__rm_a0_tmp_v2)\n2430:         inv_rms_inline2122__tile: pl.Tile[[16, 1], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(inv_rms_inline2122__row_major_tmp_v3, [16, 1])\n2431:         for k0_inline2081__idx_v0, (normed_kv_inline2164__iter_v1,) in pl.pipeline(0, 64, 64, stage=2, init_values=(normed_kv_inline2164__ssa_v0,)):"
        }
      },
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "变化在 qk_pv 场景之外；当前图保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 157,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 157,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/21_after_ResolveBackendOpLayouts.py",
          "line": 1671,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/21_after_ResolveBackendOpLayouts.py",
          "line": 1835,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.22.LowerAutoVectorSplit",
      "index": 22,
      "name": "LowerAutoVectorSplit",
      "phase": "lowering",
      "lens": "call",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 157,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 2,
          "statements": 157,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/22_after_LowerAutoVectorSplit.py",
          "line": 1671,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/22_after_LowerAutoVectorSplit.py",
          "line": 1835,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.23.ExpandMixedKernel",
      "index": 23,
      "name": "ExpandMixedKernel",
      "phase": "pipeline",
      "lens": "call",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "AIC/AIV kernel family 与双向交接",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "AIC/AIV kernel family 与双向交接",
        "precondition": "mixed InCore 同时包含 Cube 与 Vector 运算",
        "produces": "AIC/AIV kernel family 与双向交接",
        "invalidates": "单一 mixed kernel 身份",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 2,
          "statements": 157,
          "loops": 6,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 196,
          "loops": 8,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "kernel.aic",
        "kernel.aiv",
        "handoff.c2v-push",
        "handoff.c2v-pop",
        "handoff.v2c-push",
        "handoff.v2c-pop",
        "data.qk-scores",
        "data.prob-pv",
        "data.qk-c2v-push",
        "control.c2v",
        "data.c2v-scores",
        "data.prob-v2c-push",
        "control.v2c",
        "data.v2c-pv",
        "task.qk-aic",
        "task.qk-aiv",
        "region.iter",
        "region.guard",
        "region.aic.iter",
        "region.aic.guard",
        "region.aiv.iter",
        "region.aiv.guard",
        "scope.qk-pv"
      ],
      "delta": [
        {
          "op": "addNode",
          "id": "kernel.aic",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "kernel.aiv",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "handoff.c2v-push",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "handoff.c2v-pop",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "handoff.v2c-push",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "handoff.v2c-pop",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "removeEdge",
          "id": "data.qk-scores",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeEdge",
          "id": "data.prob-pv",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "addEdge",
          "id": "data.qk-c2v-push",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "control.c2v",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "data.c2v-scores",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "data.prob-v2c-push",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "control.v2c",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "data.v2c-pv",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "task.qk-aic",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "task.qk-aiv",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "removeNode",
          "id": "region.iter",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "removeNode",
          "id": "region.guard",
          "before": {
            "active": true
          },
          "after": null
        },
        {
          "op": "addNode",
          "id": "region.aic.iter",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "region.aic.guard",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "region.aiv.iter",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "region.aiv.guard",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": []
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": [
                null,
                null
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aic",
          "before": {},
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": [
                null
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop"
            },
            "sourceRefs": []
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
                "line": 1720,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition"
            },
            "sourceRefs": []
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
                "line": 1730,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aiv",
          "before": {},
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": [
                null
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop"
            },
            "sourceRefs": []
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
                "line": 1858,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition"
            },
            "sourceRefs": []
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
                "line": 1868,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
          "line": 1917,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
          "line": 1714,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
          "line": 1851,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
          "line": 1922,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.24.InjectGMPipeBuffer",
      "index": 24,
      "name": "InjectGMPipeBuffer",
      "phase": "pipeline",
      "lens": "memory",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "qk_pv 源 IR 发生可观测改写",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "qk_pv 源 IR 发生可观测改写",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "qk_pv 源 IR 发生可观测改写",
        "invalidates": "被替换的局部 IR 形态",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 196,
          "loops": 8,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 196,
          "loops": 8,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "scope.qk-pv",
        "kernel.aic",
        "region.aic.iter",
        "region.aic.guard",
        "kernel.aiv",
        "region.aiv.iter",
        "region.aiv.guard"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": [
                null,
                null
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                null,
                null
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aic",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": [
                null
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                null
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
                "line": 1720,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
                "line": 1720,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
                "line": 1730,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
                "line": 1730,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aiv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": false,
              "freeSplits": [
                null
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                null
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
                "line": 1858,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
                "line": 1858,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/23_after_ExpandMixedKernel.py",
                "line": 1868,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
                "line": 1868,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
          "line": 1917,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
          "line": 1714,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
          "line": 1851,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
          "line": 1922,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.25.SplitVectorKernel",
      "index": 25,
      "name": "SplitVectorKernel",
      "phase": "pipeline",
      "lens": "call",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "qk_pv 源 IR 发生可观测改写",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "qk_pv 源 IR 发生可观测改写",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "qk_pv 源 IR 发生可观测改写",
        "invalidates": "被替换的局部 IR 形态",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 196,
          "loops": 8,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 255,
          "loops": 11,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "scope.qk-pv",
        "region.aic.iter",
        "region.aic.guard",
        "kernel.aiv",
        "region.aiv.iter",
        "region.aiv.guard"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                null,
                null
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                null,
                null,
                null
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
                "line": 1720,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
                "line": 1773,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
                "line": 1730,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
                "line": 1783,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aiv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                null
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                null,
                null
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
                "line": 1858,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
                "line": 1913,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/24_after_InjectGMPipeBuffer.py",
                "line": 1868,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
                "line": 1923,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
          "line": 2031,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
          "line": 1767,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
          "line": 1904,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
          "line": 2036,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.26.StampTfreeSplit",
      "index": 26,
      "name": "StampTfreeSplit",
      "phase": "pipeline",
      "lens": "control",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "qk_pv 源 IR 发生可观测改写",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "qk_pv 源 IR 发生可观测改写",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "qk_pv 源 IR 发生可观测改写",
        "invalidates": "被替换的局部 IR 形态",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 255,
          "loops": 11,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 255,
          "loops": 11,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "scope.qk-pv",
        "kernel.aic",
        "region.aic.iter",
        "region.aic.guard",
        "kernel.aiv",
        "region.aiv.iter",
        "region.aiv.guard"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                null,
                null,
                null
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aic",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                null
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
                "line": 1773,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
                "line": 1773,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
                "line": 1783,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
                "line": 1783,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aiv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                null,
                null
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
                "line": 1913,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
                "line": 1913,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/25_after_SplitVectorKernel.py",
                "line": 1923,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
                "line": 1923,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
          "line": 2031,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
          "line": 1767,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
          "line": 1904,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
          "line": 2036,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.27.NormalizeReturnOrder",
      "index": 27,
      "name": "NormalizeReturnOrder",
      "phase": "pipeline",
      "lens": "dataflow",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "program-source-only",
      "summary": "整份程序 IR 有变化；qk_pv family 与提炼 DAG 保持不变。",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": {
        "before": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
          "text": "2948:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n2949:     def tp_o_a_quant(own_a_i8_inline2497__iter_v1: pl.Out[pl.Tensor[[256, 4096], pl.INT8]], own_scale_inline2494__iter_v1: pl.Out[pl.Tensor[[4, 256], pl.FP32]], own_a_fp32_inline2500__ssa_v3: pl.Tensor[[256, 4096], pl.FP32], o_a_col_inline2496__ssa_v0: pl.Scalar[pl.INDEX], local_group_inline2514__idx_v0: pl.Scalar[pl.INDEX]) -> tuple[pl.Tensor[[4, 256], pl.FP32], pl.Tensor[[256, 4096], pl.INT8]]:\n2950:         qz_worker_inline2544__ssa_v0: pl.Scalar[pl.INDEX] = pl.tile.get_block_idx()\n2978:         ret__tmp_v0: pl.Tuple[pl.Tensor[[4, 256], pl.FP32], pl.Tensor[[256, 4096], pl.INT8]] = self.tp_o_a_quant(own_a_i8_inline2497__iter_v1, own_scale_inline2494__iter_v1, own_a_fp32_inline2500__ssa_v3, o_a_col_inline2496__ssa_v0, local_group_inline2514__idx_v0)\n2979:         own_scale_inline2494__rv_v4: pl.Tensor[[4, 256], pl.FP32] = ret__tmp_v0[0]\n2980:         own_a_i8_inline2497__rv_v7: pl.Tensor[[256, 4096], pl.INT8] = ret__tmp_v0[1]\n2981:         return own_scale_inline2494__iter_v1, own_a_i8_inline2497__iter_v1"
        },
        "after": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/27_after_NormalizeReturnOrder.py",
          "text": "2948:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n2949:     def tp_o_a_quant(own_a_i8_inline2497__iter_v1: pl.Out[pl.Tensor[[256, 4096], pl.INT8]], own_scale_inline2494__iter_v1: pl.Out[pl.Tensor[[4, 256], pl.FP32]], own_a_fp32_inline2500__ssa_v3: pl.Tensor[[256, 4096], pl.FP32], o_a_col_inline2496__ssa_v0: pl.Scalar[pl.INDEX], local_group_inline2514__idx_v0: pl.Scalar[pl.INDEX]) -> tuple[pl.Tensor[[256, 4096], pl.INT8], pl.Tensor[[4, 256], pl.FP32]]:\n2950:         qz_worker_inline2544__ssa_v0: pl.Scalar[pl.INDEX] = pl.tile.get_block_idx()\n2974:         own_a_i8_inline2497__rv_v7: pl.Tensor[[256, 4096], pl.INT8] = own_a_i8_inline2497__rv_v4\n2975:         return own_a_i8_inline2497__iter_v1, own_scale_inline2494__iter_v1\n2976:     @pl.function(type=pl.FunctionType.Spmd)\n2978:         ret__tmp_v0: pl.Tuple[pl.Tensor[[4, 256], pl.FP32], pl.Tensor[[256, 4096], pl.INT8]] = self.tp_o_a_quant(own_a_i8_inline2497__iter_v1, own_scale_inline2494__iter_v1, own_a_fp32_inline2500__ssa_v3, o_a_col_inline2496__ssa_v0, local_group_inline2514__idx_v0)\n2979:         own_scale_inline2494__rv_v4: pl.Tensor[[4, 256], pl.FP32] = ret__tmp_v0[1]\n2980:         own_a_i8_inline2497__rv_v7: pl.Tensor[[256, 4096], pl.INT8] = ret__tmp_v0[0]\n2981:         return own_scale_inline2494__iter_v1, own_a_i8_inline2497__iter_v1"
        }
      },
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "变化在 qk_pv 场景之外；当前图保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 255,
          "loops": 11,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 255,
          "loops": 11,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/27_after_NormalizeReturnOrder.py",
          "line": 2031,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/27_after_NormalizeReturnOrder.py",
          "line": 1767,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/27_after_NormalizeReturnOrder.py",
          "line": 1904,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/27_after_NormalizeReturnOrder.py",
          "line": 2036,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.28.SkewCrossCorePipeline",
      "index": 28,
      "name": "SkewCrossCorePipeline",
      "phase": "pipeline",
      "lens": "control",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "slot 化错位流水依赖",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "slot 化错位流水依赖",
        "precondition": "跨核生产与消费已显式",
        "produces": "slot 化错位流水依赖",
        "invalidates": "未错位的生产消费顺序",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 255,
          "loops": 11,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 289,
          "loops": 13,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "handoff.c2v-push",
        "handoff.v2c-push",
        "scope.qk-pv",
        "kernel.aic",
        "region.aic.iter",
        "region.aic.guard",
        "kernel.aiv",
        "region.aiv.iter",
        "region.aiv.guard"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "handoff.c2v-push",
          "before": {
            "label": "C2V · push"
          },
          "after": {
            "label": "C2V · push · slot 0/1"
          }
        },
        {
          "op": "updateNode",
          "id": "handoff.v2c-push",
          "before": {
            "label": "V2C · push"
          },
          "after": {
            "label": "V2C · push · slot 0/1"
          }
        },
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aic",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
                "line": 1773,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
                "line": 1773,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
                "line": 1783,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
                "line": 1783,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aiv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
                "line": 1913,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
                "line": 1947,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/26_after_StampTfreeSplit.py",
                "line": 1923,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
                "line": 1957,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
          "line": 2065,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
          "line": 1767,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
          "line": 1938,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
          "line": 2070,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.29.LowerPipelineToSlots",
      "index": 29,
      "name": "LowerPipelineToSlots",
      "phase": "pipeline",
      "lens": "control",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 289,
          "loops": 13,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 289,
          "loops": 13,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/29_after_LowerPipelineToSlots.py",
          "line": 2065,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/29_after_LowerPipelineToSlots.py",
          "line": 1767,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/29_after_LowerPipelineToSlots.py",
          "line": 1938,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/29_after_LowerPipelineToSlots.py",
          "line": 2070,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.30.LowerPipelineLoops",
      "index": 30,
      "name": "LowerPipelineLoops",
      "phase": "pipeline",
      "lens": "control",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "qk_pv 源 IR 发生可观测改写",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "qk_pv 源 IR 发生可观测改写",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "qk_pv 源 IR 发生可观测改写",
        "invalidates": "被替换的局部 IR 形态",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 289,
          "loops": 13,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 301,
          "loops": 13,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "scope.qk-pv",
        "kernel.aic",
        "region.aic.iter",
        "region.aic.guard",
        "region.aiv.iter",
        "region.aiv.guard"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0",
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aic",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 512, 128"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 2,
                  "bounds": "0, 128, 32"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 128, 64"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
                "line": 1773,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
                "line": 2569,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
                "line": 1783,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
                "line": 2579,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
                "line": 1947,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
                "line": 2755,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/28_after_SkewCrossCorePipeline.py",
                "line": 1957,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
                "line": 2765,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
          "line": 2873,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
          "line": 2563,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
          "line": 2746,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
          "line": 2878,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.31.CanonicalizeIOOrder",
      "index": 31,
      "name": "CanonicalizeIOOrder",
      "phase": "pipeline",
      "lens": "dataflow",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "qk_pv 源 IR 发生可观测改写",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "qk_pv 源 IR 发生可观测改写",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "qk_pv 源 IR 发生可观测改写",
        "invalidates": "被替换的局部 IR 形态",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 301,
          "loops": 13,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 301,
          "loops": 13,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "scope.qk-pv",
        "kernel.aic",
        "region.aic.iter",
        "region.aic.guard",
        "region.aiv.iter",
        "region.aiv.guard"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0",
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aic",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "pipeline",
                  "stage": 1,
                  "bounds": "0, 128, 64"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
                "line": 2569,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
                "line": 2569,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
                "line": 2579,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
                "line": 2579,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
                "line": 2755,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
                "line": 2755,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/30_after_LowerPipelineLoops.py",
                "line": 2765,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
                "line": 2765,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
          "line": 2873,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
          "line": 2563,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
          "line": 2746,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
          "line": 2878,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.32.MaterializeTensorStrides",
      "index": 32,
      "name": "MaterializeTensorStrides",
      "phase": "memory",
      "lens": "memory",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 301,
          "loops": 13,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 301,
          "loops": 13,
          "allocations": 0,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/32_after_MaterializeTensorStrides.py",
          "line": 2873,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/32_after_MaterializeTensorStrides.py",
          "line": 2563,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/32_after_MaterializeTensorStrides.py",
          "line": 2746,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/32_after_MaterializeTensorStrides.py",
          "line": 2878,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.33.InitMemRef",
      "index": 33,
      "name": "InitMemRef",
      "phase": "memory",
      "lens": "memory",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "MemRef 与底层 buffer 身份",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "MemRef 与底层 buffer 身份",
        "precondition": "Tile 已有 memory space/stride",
        "produces": "MemRef 与底层 buffer 身份",
        "invalidates": "纯值语义的存储未决状态",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 301,
          "loops": 13,
          "allocations": 0,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 354,
          "loops": 13,
          "allocations": 53,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "memory.qk-pv",
        "memory.pipe",
        "binding.qk-memory",
        "binding.softmax-memory",
        "binding.pipe",
        "region.aic.iter",
        "region.aic.guard",
        "region.aiv.iter",
        "region.aiv.guard"
      ],
      "delta": [
        {
          "op": "addNode",
          "id": "memory.qk-pv",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addNode",
          "id": "memory.pipe",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "binding.qk-memory",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "binding.softmax-memory",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "addEdge",
          "id": "binding.pipe",
          "before": null,
          "after": {
            "active": true
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
                "line": 2569,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
                "line": 3612,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
                "line": 2579,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
                "line": 3622,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
                "line": 2755,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
                "line": 3828,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/31_after_CanonicalizeIOOrder.py",
                "line": 2765,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
                "line": 3838,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
          "line": 3946,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
          "line": 3583,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
          "line": 3789,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
          "line": 3951,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.34.MaterializeSemanticAliases",
      "index": 34,
      "name": "MaterializeSemanticAliases",
      "phase": "memory",
      "lens": "memory",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "program-source-only",
      "summary": "整份程序 IR 有变化；qk_pv family 与提炼 DAG 保持不变。",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": {
        "before": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
          "text": "278:             col_sum_v1_inline1564__ssa_v3_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_107, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.add(t__tmp_v45_1, t__tmp_v46_1, attrs={\"pipeline_membership\": \"0:1\"})\n279:             col_sum_v1_inline1564__ssa_v4_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_108, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.adds(col_sum_v1_inline1564__ssa_v3_1, 9.9999999999999995e-07, attrs={\"pipeline_membership\": \"0:1\"})\n280:             row0_cur_inline1565__ssa_v3_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_109, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.div(row0_norm_inline1576__ssa_v0_1, col_sum_v1_inline1564__ssa_v4_1, attrs={\"pipeline_membership\": \"0:1\"})\n281:             row1_cur_inline1449__ssa_v3_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_110, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.div(row1_norm_inline1504__ssa_v0_1, col_sum_v1_inline1564__ssa_v4_1, attrs={\"pipeline_membership\": \"0:1\"})\n282:             row2_cur_inline1566__ssa_v3_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_111, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.div(row2_norm_inline1466__ssa_v0_1, col_sum_v1_inline1564__ssa_v4_1, attrs={\"pipeline_membership\": \"0:1\"})\n283:             row3_cur_inline1569__ssa_v3_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_112, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.div(row3_norm_inline1577__ssa_v0_1, col_sum_v1_inline1564__ssa_v4_1, attrs={\"pipeline_membership\": \"0:1\"})\n284:             col_sum_v1_inline1564__rv_v2_main, row0_cur_inline1565__rv_v2_main, row1_cur_inline1449__rv_v2_main, row2_cur_inline1566__rv_v2_main, row3_cur_inline1569__rv_v2_main = pl.yield_(col_sum_v1_inline1564__ssa_v4_1, row0_cur_inline1565__ssa_v3_1, row1_cur_inline1449__ssa_v3_1, row2_cur_inline1566__ssa_v3_1, row3_cur_inline1569__ssa_v3_1)\n631:                     t__tile_11: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_39, pl.const(0, pl.INT64), 32768), pl.Mem.Vec] = pl.tile.row_expand_mul(m_cur_oi_inline1216__tile_1, m_beta_inline1213__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n632:                     m_oi_inline1220__tile_2: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_40, pl.const(0, pl.INT64), 32768), pl.Mem.Vec] = pl.tile.add(t__tile_10, t__tile_11, attrs={\"pipeline_membership\": \"0:1\"})\n633:                     m_li_inline1302__rv_v2, m_mi_inline1221__rv_v2, m_oi_inline1220__rv_v2 = pl.yield_(m_li_inline1302__tile_2, m_mi_inline1221__ssa_v3_1, m_oi_inline1220__tile_2)\n1424:                     weighted_inline2564__tile_3: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_18, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_3, comb_w_inline2579__tile_3, attrs={\"pipeline_membership\": \"0:3;4:0\"})\n1425:                     y_row_inline2569__tile_4: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_19, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_3, weighted_inline2564__tile_3, attrs={\"pipeline_membership\": \"0:3;4:0\"})\n1426:                     y_row_inline2569__rv_v2: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_7, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_4)\n1448:                     weighted_inline2564__tile_7: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_32, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_7, comb_w_inline2579__tile_7, attrs={\"pipeline_membership\": \"1:3;4:0\"})\n1449:                     y_row_inline2569__tile_9: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_33, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_8, weighted_inline2564__tile_7, attrs={\"pipeline_membership\": \"1:3;4:0\"})\n1450:                     y_row_inline2569__rv_v6: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_21, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_9)\n1472:                     weighted_inline2564__tile_11: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_46, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_11, comb_w_inline2579__tile_11, attrs={\"pipeline_membership\": \"2:3;4:0\"})\n1473:                     y_row_inline2569__tile_14: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_47, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_13, weighted_inline2564__tile_11, attrs={\"pipeline_membership\": \"2:3;4:0\"})\n1474:                     y_row_inline2569__rv_v10: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_35, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_14)\n1496:                     weighted_inline2564__tile_15: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_60, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_15, comb_w_inline2579__tile_15, attrs={\"pipeline_membership\": \"3:3;4:0\"})\n1497:                     y_row_inline2569__tile_19: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_61, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_18, weighted_inline2564__tile_15, attrs={\"pipeline_membership\": \"3:3;4:0\"})\n1498:                     y_row_inline2569__rv_v14: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_49, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_19)\n1530:                     weighted_inline2564__tile_19: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_77, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_19, comb_w_inline2579__tile_19, attrs={\"pipeline_membership\": \"0:3;4:1\"})\n1531:                     y_row_inline2569__tile_24: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_78, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_23, weighted_inline2564__tile_19, attrs={\"pipeline_membership\": \"0:3;4:1\"})\n1532:                     y_row_inline2569__rv_v2_1: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_66, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_24)\n1554:                     weighted_inline2564__tile_23: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_91, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_23, comb_w_inline2579__tile_23, attrs={\"pipeline_membership\": \"1:3;4:1\"})\n1555:                     y_row_inline2569__tile_29: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_92, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_28, weighted_inline2564__tile_23, attrs={\"pipeline_membership\": \"1:3;4:1\"})\n1556:                     y_row_inline2569__rv_v6_1: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_80, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_29)\n1578:                     weighted_inline2564__tile_27: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_105, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_27, comb_w_inline2579__tile_27, attrs={\"pipeline_membership\": \"2:3;4:1\"})\n1579:                     y_row_inline2569__tile_34: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_106, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_33, weighted_inline2564__tile_27, attrs={\"pipeline_membership\": \"2:3;4:1\"})\n1580:                     y_row_inline2569__rv_v10_1: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_94, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_34)\n1602:                     weighted_inline2564__tile_31: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_119, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_31, comb_w_inline2579__tile_31, attrs={\"pipeline_membership\": \"3:3;4:1\"})\n1603:                     y_row_inline2569__tile_39: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_120, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_38, weighted_inline2564__tile_31, attrs={\"pipeline_membership\": \"3:3;4:1\"})\n1604:                     y_row_inline2569__rv_v14_1: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_108, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_39)\n1636:                     weighted_inline2564__tile_35: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_137, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_35, comb_w_inline2579__tile_35, attrs={\"pipeline_membership\": \"0:3;5:0\"})\n1637:                     y_row_inline2569__tile_44: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_138, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_43, weighted_inline2564__tile_35, attrs={\"pipeline_membership\": \"0:3;5:0\"})\n1638:                     y_row_inline2569__rv_v2_2: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_126, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_44)\n1661:                     weighted_inline2564__tile_39: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_151, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_39, comb_w_inline2579__tile_39, attrs={\"pipeline_membership\": \"1:3;5:0\"})\n1662:                     y_row_inline2569__tile_49: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_152, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_48, weighted_inline2564__tile_39, attrs={\"pipeline_membership\": \"1:3;5:0\"})\n1663:                     y_row_inline2569__rv_v6_2: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_140, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_49)\n1686:                     weighted_inline2564__tile_43: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_165, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_43, comb_w_inline2579__tile_43, attrs={\"pipeline_membership\": \"2:3;5:0\"})\n1687:                     y_row_inline2569__tile_54: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_166, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_53, weighted_inline2564__tile_43, attrs={\"pipeline_membership\": \"2:3;5:0\"})\n1688:                     y_row_inline2569__rv_v10_2: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_154, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_54)\n1711:                     weighted_inline2564__tile_47: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_179, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_47, comb_w_inline2579__tile_47, attrs={\"pipeline_membership\": \"3:3;5:0\"})\n1712:                     y_row_inline2569__tile_59: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_180, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_58, weighted_inline2564__tile_47, attrs={\"pipeline_membership\": \"3:3;5:0\"})\n1713:                     y_row_inline2569__rv_v14_2: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_168, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_59)\n1735:             partial_tile_inline1561__tile: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_vec_3, pl.const(0, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.load(mixes_partials_inline1475__ssa_v1, [partial_t0_inline1464__ssa_v0, 0], [16, 32], [16, 32], target_memory=pl.Mem.Vec)\n1736:             mixes_total_inline1570__tile_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_vec_4, pl.const(0, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.add(mixes_total_inline1570__iter_v1, partial_tile_inline1561__tile)\n1737:             mixes_total_inline1570__rv_v2: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_vec_2, pl.const(0, pl.INT64), 2048), pl.Mem.Vec] = pl.yield_(mixes_total_inline1570__tile_1)\n1777:                 w_chunk_inline1519__tile_t_Right: pl.Tile[[256, 32], pl.FP32, pl.MemRef(mem_right_9, pl.const(0, pl.INT64), 32768), pl.Mem.Right, pl.TileView(valid_shape=[256, 24])] = pl.tile.move(w_chunk_inline1519__tile_t, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:0\"})\n1778:                 acc_inline1524__tile_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_10, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_linear_chunk_inline1459__tile_Left, w_chunk_inline1519__tile_t_Right)\n1779:                 acc_inline1524__phi_v5: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_10, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.yield_(acc_inline1524__tile_1)\n1780:             else:\n1784:                 acc_inline1524__tile_2: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 2048), pl.Mem.Acc] = pl.tile.matmul_acc(acc_inline1524__iter_v1, x_linear_chunk_inline1459__tile_Left_1, w_chunk_inline1519__tile_t_Right_1)\n1785:                 acc_inline1524__phi_v5: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_10, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.yield_(acc_inline1524__tile_2)\n1786:             if kb_inline1488__idx_v0 + 1 == 0:\n1789:                 w_chunk_inline1519__tile_t_Right_2: pl.Tile[[256, 32], pl.FP32, pl.MemRef(mem_right_15, pl.const(0, pl.INT64), 32768), pl.Mem.Right, pl.TileView(valid_shape=[256, 24])] = pl.tile.move(w_chunk_inline1519__tile_t_2, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n1790:                 acc_inline1524__tile_3: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_16, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_linear_chunk_inline1459__tile_Left_2, w_chunk_inline1519__tile_t_Right_2)\n1791:                 acc_inline1524__phi_v5_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_16, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.yield_(acc_inline1524__tile_3)\n1792:             else:\n1795:                 w_chunk_inline1519__tile_t_Right_3: pl.Tile[[256, 32], pl.FP32, pl.MemRef(mem_right_18, pl.const(0, pl.INT64), 32768), pl.Mem.Right, pl.TileView(valid_shape=[256, 24])] = pl.tile.move(w_chunk_inline1519__tile_t_3, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n1796:                 acc_inline1524__tile_4: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_10, pl.const(0, pl.INT64), 2048), pl.Mem.Acc] = pl.tile.matmul_acc(acc_inline1524__phi_v5, x_linear_chunk_inline1459__tile_Left_3, w_chunk_inline1519__tile_t_Right_3)\n1797:                 acc_inline1524__phi_v5_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_16, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.yield_(acc_inline1524__tile_4)\n1798:             acc_inline1524__rv_v2: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 2048), pl.Mem.Acc] = pl.yield_(acc_inline1524__phi_v5_1)\n1915:                 x_sq_row_full_inline1511__tile_3: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_39, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.reshape(t__tile_6, [1, 8], attrs={\"pipeline_membership\": \"0:3\"})\n1916:                 sq_sum_inline1490__tile_7: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_40, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.add(sq_sum_inline1490__phi_v5_2, x_sq_row_full_inline1511__tile_3, attrs={\"pipeline_membership\": \"0:3\"})\n1917:                 sq_sum_inline1490__phi_v5_3: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_40, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.yield_(sq_sum_inline1490__tile_7)\n1918:             else:\n1923:                 x_sq_row_tail_inline1537__tile_3: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_44, pl.const(0, pl.INT64), 32), pl.Mem.Vec, pl.TileView(valid_shape=[1, valid_rows_inline1507__ssa_v0])] = pl.tile.reshape(t__tile_7, [1, 8], attrs={\"pipeline_membership\": \"0:3\"})\n1924:                 sq_sum_inline1490__tile_8: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_45, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.add(sq_sum_inline1490__phi_v5_2, x_sq_row_tail_inline1537__tile_3, attrs={\"pipeline_membership\": \"0:3\"})\n1925:                 sq_sum_inline1490__phi_v5_3: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_40, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.yield_(sq_sum_inline1490__tile_8)\n1926:             sq_sum_inline1490__rv_v2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_2, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.yield_(sq_sum_inline1490__phi_v5_3)\n2003:                 if q0_inline2232__ssa_v0 == 0:\n2004:                     qr_acc_inline2212__tile_l0_init_storage: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:0\"})\n2005:                     qr_acc_inline2212__tile_l0_init: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(qr_acc_inline2212__tile_l0_init_storage, qr_rows_inline2208__ssa_v0, 512, attrs={\"pipeline_membership\": \"2:0\"})\n2006:                     for qr_acc_inline2212__tile_l0_ko, (qr_acc_inline2212__tile_l0_c,) in pl.range(0, 256, 128, init_values=(qr_acc_inline2212__tile_l0_init,)):\n2010:                         qr_acc_inline2212__tile_l0_b_1: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_12, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tile_inline2230__tile, qr_acc_inline2212__tile_l0_ko + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:0\"})\n2011:                         qr_acc_inline2212__tile_l0_c_acc: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c, qr_acc_inline2212__tile_l0_a, qr_acc_inline2212__tile_l0_b, qr_acc_inline2212__tile_l0_ko == 0)\n2012:                         qr_acc_inline2212__tile_l0_c_acc_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c_acc, qr_acc_inline2212__tile_l0_a_1, qr_acc_inline2212__tile_l0_b_1, qr_acc_inline2212__tile_l0_ko + 64 == 0)\n2013:                         qr_acc_inline2212__tile_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_l0_c_acc_1)\n2014:                     qr_acc_inline2212__phi_v5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_1)\n2015:                 else:\n2023:                         qr_acc_inline2212__tile_2: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(qr_acc_inline2212__tile_l0_c_acc_3)\n2024:                     qr_acc_inline2212__phi_v5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_2)\n2025:                 if q0_inline2232__ssa_v0_1 == 0:\n2026:                     qr_acc_inline2212__tile_l0_init_storage_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:1\"})\n2027:                     qr_acc_inline2212__tile_l0_init_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(qr_acc_inline2212__tile_l0_init_storage_1, qr_rows_inline2208__ssa_v0, 512, attrs={\"pipeline_membership\": \"2:1\"})\n2028:                     for qr_acc_inline2212__tile_l0_ko_2, (qr_acc_inline2212__tile_l0_c_2,) in pl.range(0, 256, 128, init_values=(qr_acc_inline2212__tile_l0_init_1,)):\n2032:                         qr_acc_inline2212__tile_l0_b_5: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_24, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tile_inline2230__tile_1, qr_acc_inline2212__tile_l0_ko_2 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:1\"})\n2033:                         qr_acc_inline2212__tile_l0_c_acc_4: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c_2, qr_acc_inline2212__tile_l0_a_4, qr_acc_inline2212__tile_l0_b_4, qr_acc_inline2212__tile_l0_ko_2 == 0)\n2034:                         qr_acc_inline2212__tile_l0_c_acc_5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c_acc_4, qr_acc_inline2212__tile_l0_a_5, qr_acc_inline2212__tile_l0_b_5, qr_acc_inline2212__tile_l0_ko_2 + 64 == 0)\n2035:                         qr_acc_inline2212__tile_3: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_l0_c_acc_5)\n2036:                     qr_acc_inline2212__phi_v5_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_3)\n2037:                 else:\n2042:                         qr_acc_inline2212__tile_l0_b_7: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_29, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tile_inline2230__tile_1, qr_acc_inline2212__tile_l0_ko_3 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;2:1\"})\n2043:                         qr_acc_inline2212__tile_l0_c_acc_6: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c_3, qr_acc_inline2212__tile_l0_a_6, qr_acc_inline2212__tile_l0_b_6)\n2044:                         qr_acc_inline2212__tile_l0_c_acc_7: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c_acc_6, qr_acc_inline2212__tile_l0_a_7, qr_acc_inline2212__tile_l0_b_7)\n2045:                         qr_acc_inline2212__tile_4: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(qr_acc_inline2212__tile_l0_c_acc_7)\n2046:                     qr_acc_inline2212__phi_v5_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_4)\n2047:                 qr_acc_inline2212__rv_v2: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(qr_acc_inline2212__phi_v5_1)\n2544:                 if db_inline1932__idx_v0 == 0:\n2545:                     kv_acc_inline1938__tile_l0_init_storage: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 128], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:0\"})\n2546:                     kv_acc_inline1938__tile_l0_init: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(kv_acc_inline1938__tile_l0_init_storage, kv_rows_inline1911__ssa_v0, 128, attrs={\"pipeline_membership\": \"2:0\"})\n2547:                     for kv_acc_inline1938__tile_l0_ko, (kv_acc_inline1938__tile_l0_c,) in pl.range(0, 256, 256, init_values=(kv_acc_inline1938__tile_l0_init,)):\n2551:                         kv_acc_inline1938__tile_l0_b_1: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_12, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_chunk_inline1933__tile, kv_acc_inline1938__tile_l0_ko + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:0\"})\n2552:                         kv_acc_inline1938__tile_l0_c_acc: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c, kv_acc_inline1938__tile_l0_a, kv_acc_inline1938__tile_l0_b, kv_acc_inline1938__tile_l0_ko == 0)\n2553:                         kv_acc_inline1938__tile_l0_c_acc_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c_acc, kv_acc_inline1938__tile_l0_a_1, kv_acc_inline1938__tile_l0_b_1, kv_acc_inline1938__tile_l0_ko + 128 == 0)\n2554:                         kv_acc_inline1938__tile_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_l0_c_acc_1)\n2555:                     kv_acc_inline1938__phi_v5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_1)\n2556:                 else:\n2564:                         kv_acc_inline1938__tile_2: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(kv_acc_inline1938__tile_l0_c_acc_3)\n2565:                     kv_acc_inline1938__phi_v5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_2)\n2566:                 if db_inline1932__idx_v0 + 1 == 0:\n2567:                     kv_acc_inline1938__tile_l0_init_storage_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 128], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:1\"})\n2568:                     kv_acc_inline1938__tile_l0_init_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(kv_acc_inline1938__tile_l0_init_storage_1, kv_rows_inline1911__ssa_v0_1, 128, attrs={\"pipeline_membership\": \"2:1\"})\n2569:                     for kv_acc_inline1938__tile_l0_ko_2, (kv_acc_inline1938__tile_l0_c_2,) in pl.range(0, 256, 256, init_values=(kv_acc_inline1938__tile_l0_init_1,)):\n2573:                         kv_acc_inline1938__tile_l0_b_5: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_24, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_chunk_inline1933__tile_1, kv_acc_inline1938__tile_l0_ko_2 + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:1\"})\n2574:                         kv_acc_inline1938__tile_l0_c_acc_4: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c_2, kv_acc_inline1938__tile_l0_a_4, kv_acc_inline1938__tile_l0_b_4, kv_acc_inline1938__tile_l0_ko_2 == 0)\n2575:                         kv_acc_inline1938__tile_l0_c_acc_5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c_acc_4, kv_acc_inline1938__tile_l0_a_5, kv_acc_inline1938__tile_l0_b_5, kv_acc_inline1938__tile_l0_ko_2 + 128 == 0)\n2576:                         kv_acc_inline1938__tile_3: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_l0_c_acc_5)\n2577:                     kv_acc_inline1938__phi_v5_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_3)\n2578:                 else:\n2583:                         kv_acc_inline1938__tile_l0_b_7: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_29, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_chunk_inline1933__tile_1, kv_acc_inline1938__tile_l0_ko_3 + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;2:1\"})\n2584:                         kv_acc_inline1938__tile_l0_c_acc_6: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c_3, kv_acc_inline1938__tile_l0_a_6, kv_acc_inline1938__tile_l0_b_6)\n2585:                         kv_acc_inline1938__tile_l0_c_acc_7: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c_acc_6, kv_acc_inline1938__tile_l0_a_7, kv_acc_inline1938__tile_l0_b_7)\n2586:                         kv_acc_inline1938__tile_4: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(kv_acc_inline1938__tile_l0_c_acc_7)\n2587:                     kv_acc_inline1938__phi_v5_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_4)\n2588:                 kv_acc_inline1938__rv_v2: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(kv_acc_inline1938__phi_v5_1)\n2739:                 kv_row_sum_inline1946__tile_1: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_15, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.reshape(t__tile_1, [1, 16], attrs={\"pipeline_membership\": \"0:1\"})\n2740:                 kv_sq_sum_inline1961__tile_2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_16, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.add(kv_sq_sum_inline1961__tile_1, kv_row_sum_inline1946__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n2741:                 kv_sq_sum_inline1961__rv_v2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_6, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.yield_(kv_sq_sum_inline1961__tile_2)\n2809:                 kv_row_sum_tail_inline1973__ssa_v0_1: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_66, pl.const(0, pl.INT64), 64), pl.Mem.Vec, pl.TileView(valid_shape=[1, valid_rows_inline1931__ssa_v0])] = pl.tile.reshape(t__tmp_v165_1, [1, 16], attrs={\"pipeline_membership\": \"3:1\"})\n2810:                 kv_sq_sum_tail_inline1970__ssa_v3_1: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_67, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.add(kv_sq_sum_tail_inline1970__ssa_v3, kv_row_sum_tail_inline1973__ssa_v0_1, attrs={\"pipeline_membership\": \"3:1\"})\n2811:                 kv_sq_sum_tail_inline1970__rv_v2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_59, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.yield_(kv_sq_sum_tail_inline1970__ssa_v3_1)\n2949:                 wkv_tile_inline2007__tile_t: pl.Tile[[512, 64], pl.BF16, pl.MemRef(mem_mat_8, pl.const(0, pl.INT64), 65536), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wkv_tile_inline2007__tile, attrs={\"pipeline_membership\": \"4:0\"})\n2950:                 kv_acc_inline2010__tile_l0_init_storage: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_13, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 64], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"4:0\"})\n2951:                 kv_acc_inline2010__tile_l0_init: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_13, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(kv_acc_inline2010__tile_l0_init_storage, x_rows_inline2000__ssa_v0, 64, attrs={\"pipeline_membership\": \"4:0\"})\n2952:                 for kv_acc_inline2010__tile_l0_ko, (kv_acc_inline2010__tile_l0_c,) in pl.range(0, 512, 512, init_values=(kv_acc_inline2010__tile_l0_init,)):\n2956:                     kv_acc_inline2010__tile_l0_b_1: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_17, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_tile_inline2007__tile_t, kv_acc_inline2010__tile_l0_ko + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;4:0\"})\n2957:                     kv_acc_inline2010__tile_l0_c_acc: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_13, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c, kv_acc_inline2010__tile_l0_a, kv_acc_inline2010__tile_l0_b, kv_acc_inline2010__tile_l0_ko == 0)\n2958:                     kv_acc_inline2010__tile_l0_c_acc_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_13, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c_acc, kv_acc_inline2010__tile_l0_a_1, kv_acc_inline2010__tile_l0_b_1, kv_acc_inline2010__tile_l0_ko + 256 == 0)\n2959:                     kv_acc_inline2010__tile_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_13, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline2010__tile_l0_c_acc_1)\n2960:                 wgate_tile_inline1998__tile_t: pl.Tile[[512, 64], pl.BF16, pl.MemRef(mem_mat_9, pl.const(0, pl.INT64), 65536), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline1998__tile, attrs={\"pipeline_membership\": \"4:0\"})\n2961:                 score_acc_inline2014__tile_l0_init_storage: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_19, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 64], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"4:0\"})\n2962:                 score_acc_inline2014__tile_l0_init: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_19, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(score_acc_inline2014__tile_l0_init_storage, x_rows_inline2000__ssa_v0, 64, attrs={\"pipeline_membership\": \"4:0\"})\n2963:                 for score_acc_inline2014__tile_l0_ko, (score_acc_inline2014__tile_l0_c,) in pl.range(0, 512, 512, init_values=(score_acc_inline2014__tile_l0_init,)):\n2967:                     score_acc_inline2014__tile_l0_b_1: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_23, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wgate_tile_inline1998__tile_t, score_acc_inline2014__tile_l0_ko + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;4:0\"})\n2968:                     score_acc_inline2014__tile_l0_c_acc: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_19, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c, score_acc_inline2014__tile_l0_a, score_acc_inline2014__tile_l0_b, score_acc_inline2014__tile_l0_ko == 0)\n2969:                     score_acc_inline2014__tile_l0_c_acc_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_19, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c_acc, score_acc_inline2014__tile_l0_a_1, score_acc_inline2014__tile_l0_b_1, score_acc_inline2014__tile_l0_ko + 256 == 0)\n2970:                     score_acc_inline2014__tile_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_19, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.yield_(score_acc_inline2014__tile_l0_c_acc_1)\n2971:                 kv_acc_inline2010__phi_v5, score_acc_inline2014__phi_v5 = pl.yield_(kv_acc_inline2010__tile_1, score_acc_inline2014__tile_1)\n2993:                 wkv_tile_inline2007__tile_t_2: pl.Tile[[512, 64], pl.BF16, pl.MemRef(mem_mat_11, pl.const(0, pl.INT64), 65536), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wkv_tile_inline2007__tile_1, attrs={\"pipeline_membership\": \"4:1\"})\n2994:                 kv_acc_inline2010__tile_l0_init_storage_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_37, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 64], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"4:1\"})\n2995:                 kv_acc_inline2010__tile_l0_init_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_37, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(kv_acc_inline2010__tile_l0_init_storage_1, x_rows_inline2000__ssa_v0_1, 64, attrs={\"pipeline_membership\": \"4:1\"})\n2996:                 for kv_acc_inline2010__tile_l0_ko_2, (kv_acc_inline2010__tile_l0_c_2,) in pl.range(0, 512, 512, init_values=(kv_acc_inline2010__tile_l0_init_1,)):\n3000:                     kv_acc_inline2010__tile_l0_b_5: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_41, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_tile_inline2007__tile_t_2, kv_acc_inline2010__tile_l0_ko_2 + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;4:1\"})\n3001:                     kv_acc_inline2010__tile_l0_c_acc_4: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_37, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c_2, kv_acc_inline2010__tile_l0_a_4, kv_acc_inline2010__tile_l0_b_4, kv_acc_inline2010__tile_l0_ko_2 == 0)\n3002:                     kv_acc_inline2010__tile_l0_c_acc_5: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_37, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c_acc_4, kv_acc_inline2010__tile_l0_a_5, kv_acc_inline2010__tile_l0_b_5, kv_acc_inline2010__tile_l0_ko_2 + 256 == 0)\n3003:                     kv_acc_inline2010__tile_3: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_37, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline2010__tile_l0_c_acc_5)\n3004:                 wgate_tile_inline1998__tile_t_2: pl.Tile[[512, 64], pl.BF16, pl.MemRef(mem_mat_12, pl.const(0, pl.INT64), 65536), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline1998__tile_1, attrs={\"pipeline_membership\": \"4:1\"})\n3005:                 score_acc_inline2014__tile_l0_init_storage_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_43, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 64], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"4:1\"})\n3006:                 score_acc_inline2014__tile_l0_init_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_43, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(score_acc_inline2014__tile_l0_init_storage_1, x_rows_inline2000__ssa_v0_1, 64, attrs={\"pipeline_membership\": \"4:1\"})\n3007:                 for score_acc_inline2014__tile_l0_ko_2, (score_acc_inline2014__tile_l0_c_2,) in pl.range(0, 512, 512, init_values=(score_acc_inline2014__tile_l0_init_1,)):\n3011:                     score_acc_inline2014__tile_l0_b_5: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_47, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wgate_tile_inline1998__tile_t_2, score_acc_inline2014__tile_l0_ko_2 + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;4:1\"})\n3012:                     score_acc_inline2014__tile_l0_c_acc_4: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_43, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c_2, score_acc_inline2014__tile_l0_a_4, score_acc_inline2014__tile_l0_b_4, score_acc_inline2014__tile_l0_ko_2 == 0)\n3013:                     score_acc_inline2014__tile_l0_c_acc_5: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_43, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c_acc_4, score_acc_inline2014__tile_l0_a_5, score_acc_inline2014__tile_l0_b_5, score_acc_inline2014__tile_l0_ko_2 + 256 == 0)\n3014:                     score_acc_inline2014__tile_3: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_43, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.yield_(score_acc_inline2014__tile_l0_c_acc_5)\n3015:                 kv_acc_inline2010__phi_v5_1, score_acc_inline2014__phi_v5_1 = pl.yield_(kv_acc_inline2010__tile_3, score_acc_inline2014__tile_3)\n3022:                     kv_acc_inline2010__tile_l0_b_7: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_52, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_tile_inline2007__tile_t_3, kv_acc_inline2010__tile_l0_ko_3 + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"2:1;4:1\"})\n3023:                     kv_acc_inline2010__tile_l0_c_acc_6: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_13, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c_3, kv_acc_inline2010__tile_l0_a_6, kv_acc_inline2010__tile_l0_b_6)\n3024:                     kv_acc_inline2010__tile_l0_c_acc_7: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_13, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c_acc_6, kv_acc_inline2010__tile_l0_a_7, kv_acc_inline2010__tile_l0_b_7)\n3025:                     kv_acc_inline2010__tile_4: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_13, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.yield_(kv_acc_inline2010__tile_l0_c_acc_7)\n3026:                 wgate_tile_inline1998__tile_t_3: pl.Tile[[512, 64], pl.BF16, pl.MemRef(mem_mat_12, pl.const(0, pl.INT64), 65536), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline1998__tile_1, attrs={\"pipeline_membership\": \"4:1\"})\n3031:                     score_acc_inline2014__tile_l0_b_7: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_57, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wgate_tile_inline1998__tile_t_3, score_acc_inline2014__tile_l0_ko_3 + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"3:1;4:1\"})\n3032:                     score_acc_inline2014__tile_l0_c_acc_6: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_19, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c_3, score_acc_inline2014__tile_l0_a_6, score_acc_inline2014__tile_l0_b_6)\n3033:                     score_acc_inline2014__tile_l0_c_acc_7: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_19, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c_acc_6, score_acc_inline2014__tile_l0_a_7, score_acc_inline2014__tile_l0_b_7)\n3034:                     score_acc_inline2014__tile_4: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_19, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.yield_(score_acc_inline2014__tile_l0_c_acc_7)\n3035:                 kv_acc_inline2010__phi_v5_1, score_acc_inline2014__phi_v5_1 = pl.yield_(kv_acc_inline2010__tile_4, score_acc_inline2014__tile_4)\n3091:                 wkv_tile_inline2114__tile_t_Right: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_14, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wkv_tile_inline2114__tile_t, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:0\"})\n3092:                 kv_acc_inline2107__tile_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_15, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2097__ssa_v0, 32], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_tile_inline2096__tile_Left, wkv_tile_inline2114__tile_t_Right)\n3093:                 wgate_tile_inline2100__tile_t: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_mat_9, pl.const(0, pl.INT64), 32768), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline2100__tile, attrs={\"pipeline_membership\": \"0:0\"})\n3094:                 wgate_tile_inline2100__tile_t_Right: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_16, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wgate_tile_inline2100__tile_t, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:0\"})\n3095:                 score_acc_inline2103__tile_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_17, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2097__ssa_v0, 32], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_tile_inline2096__tile_Left, wgate_tile_inline2100__tile_t_Right)\n3096:                 kv_acc_inline2107__phi_v5, score_acc_inline2103__phi_v5 = pl.yield_(kv_acc_inline2107__tile_1, score_acc_inline2103__tile_1)\n3109:                 wkv_tile_inline2114__tile_t_Right_2: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_24, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wkv_tile_inline2114__tile_t_2, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n3110:                 kv_acc_inline2107__tile_3: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_25, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2097__ssa_v0_1, 32], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_tile_inline2096__tile_Left_2, wkv_tile_inline2114__tile_t_Right_2)\n3111:                 wgate_tile_inline2100__tile_t_2: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_mat_12, pl.const(0, pl.INT64), 32768), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline2100__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n3112:                 wgate_tile_inline2100__tile_t_Right_2: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_26, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wgate_tile_inline2100__tile_t_2, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n3113:                 score_acc_inline2103__tile_3: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_27, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2097__ssa_v0_1, 32], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_tile_inline2096__tile_Left_2, wgate_tile_inline2100__tile_t_Right_2)\n3114:                 kv_acc_inline2107__phi_v5_1, score_acc_inline2103__phi_v5_1 = pl.yield_(kv_acc_inline2107__tile_3, score_acc_inline2103__tile_3)\n3118:                 wkv_tile_inline2114__tile_t_Right_3: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_29, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wkv_tile_inline2114__tile_t_3, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n3119:                 kv_acc_inline2107__tile_4: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_15, pl.const(0, pl.INT64), 2048), pl.Mem.Acc] = pl.tile.matmul_acc(kv_acc_inline2107__phi_v5, x_tile_inline2096__tile_Left_3, wkv_tile_inline2114__tile_t_Right_3)\n3120:                 wgate_tile_inline2100__tile_t_3: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_mat_12, pl.const(0, pl.INT64), 32768), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline2100__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n3121:                 wgate_tile_inline2100__tile_t_Right_3: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_30, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wgate_tile_inline2100__tile_t_3, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n3122:                 score_acc_inline2103__tile_4: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_17, pl.const(0, pl.INT64), 2048), pl.Mem.Acc] = pl.tile.matmul_acc(score_acc_inline2103__phi_v5, x_tile_inline2096__tile_Left_3, wgate_tile_inline2100__tile_t_Right_3)\n3123:                 kv_acc_inline2107__phi_v5_1, score_acc_inline2103__phi_v5_1 = pl.yield_(kv_acc_inline2107__tile_4, score_acc_inline2103__tile_4)\n4266:                 if qr_proj_col0_inline1848__idx_v0 == 0:\n4267:                     col_acc_inline1847__tile_l0_init: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.create([64, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, attrs={\"pipeline_membership\": \"2:0\"})\n4268:                     for col_acc_inline1847__tile_l0_ko, (col_acc_inline1847__tile_l0_c,) in pl.range(0, 128, 128, init_values=(col_acc_inline1847__tile_l0_init,)):\n4272:                         col_acc_inline1847__tile_l0_b_1: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_12, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_chunk_inline1845__tile, col_acc_inline1847__tile_l0_ko + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:0\"})\n4273:                         col_acc_inline1847__tile_l0_c_acc: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c, col_acc_inline1847__tile_l0_a, col_acc_inline1847__tile_l0_b, col_acc_inline1847__tile_l0_ko == 0)\n4274:                         col_acc_inline1847__tile_l0_c_acc_1: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c_acc, col_acc_inline1847__tile_l0_a_1, col_acc_inline1847__tile_l0_b_1, col_acc_inline1847__tile_l0_ko + 64 == 0)\n4275:                         col_acc_inline1847__tile_1: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_l0_c_acc_1)\n4276:                     col_acc_inline1847__phi_v5: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_1)\n4277:                 else:\n4285:                         col_acc_inline1847__tile_2: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_l0_c_acc_3)\n4286:                     col_acc_inline1847__phi_v5: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_2)\n4287:                 if qr_proj_col0_inline1848__idx_v0 + 128 == 0:\n4288:                     col_acc_inline1847__tile_l0_init_1: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.create([64, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, attrs={\"pipeline_membership\": \"2:1\"})\n4289:                     for col_acc_inline1847__tile_l0_ko_2, (col_acc_inline1847__tile_l0_c_2,) in pl.range(0, 128, 128, init_values=(col_acc_inline1847__tile_l0_init_1,)):\n4293:                         col_acc_inline1847__tile_l0_b_5: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_24, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_chunk_inline1845__tile_1, col_acc_inline1847__tile_l0_ko_2 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:1\"})\n4294:                         col_acc_inline1847__tile_l0_c_acc_4: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c_2, col_acc_inline1847__tile_l0_a_4, col_acc_inline1847__tile_l0_b_4, col_acc_inline1847__tile_l0_ko_2 == 0)\n4295:                         col_acc_inline1847__tile_l0_c_acc_5: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c_acc_4, col_acc_inline1847__tile_l0_a_5, col_acc_inline1847__tile_l0_b_5, col_acc_inline1847__tile_l0_ko_2 + 64 == 0)\n4296:                         col_acc_inline1847__tile_3: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_l0_c_acc_5)\n4297:                     col_acc_inline1847__phi_v5_1: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_3)\n4298:                 else:\n4303:                         col_acc_inline1847__tile_l0_b_7: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_29, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_chunk_inline1845__tile_1, col_acc_inline1847__tile_l0_ko_3 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;2:1\"})\n4304:                         col_acc_inline1847__tile_l0_c_acc_6: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c_3, col_acc_inline1847__tile_l0_a_6, col_acc_inline1847__tile_l0_b_6)\n4305:                         col_acc_inline1847__tile_l0_c_acc_7: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c_acc_6, col_acc_inline1847__tile_l0_a_7, col_acc_inline1847__tile_l0_b_7)\n4306:                         col_acc_inline1847__tile_4: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_l0_c_acc_7)\n4307:                     col_acc_inline1847__phi_v5_1: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_4)\n4308:                 col_acc_inline1847__rv_v2: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__phi_v5_1)\n4320:                 if tail_qr_col0_inline1852__idx_v0 == 0:\n4321:                     tail_acc_inline1801__tile_l0_init_storage: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_39, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"5:0\"})\n4322:                     tail_acc_inline1801__tile_l0_init: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_39, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(tail_acc_inline1801__tile_l0_init_storage, qproj_tail_rows_inline1851__ssa_v0, 512, attrs={\"pipeline_membership\": \"5:0\"})\n4323:                     for tail_acc_inline1801__tile_l0_ko, (tail_acc_inline1801__tile_l0_c,) in pl.range(0, 128, 128, init_values=(tail_acc_inline1801__tile_l0_init,)):\n4327:                         tail_acc_inline1801__tile_l0_b_1: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_43, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tail_inline1853__tile, tail_acc_inline1801__tile_l0_ko + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"3:1;5:0\"})\n4328:                         tail_acc_inline1801__tile_l0_c_acc: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_39, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c, tail_acc_inline1801__tile_l0_a, tail_acc_inline1801__tile_l0_b, tail_acc_inline1801__tile_l0_ko == 0)\n4329:                         tail_acc_inline1801__tile_l0_c_acc_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_39, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c_acc, tail_acc_inline1801__tile_l0_a_1, tail_acc_inline1801__tile_l0_b_1, tail_acc_inline1801__tile_l0_ko + 64 == 0)\n4330:                         tail_acc_inline1801__tile_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_39, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_l0_c_acc_1)\n4331:                     tail_acc_inline1801__phi_v5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_39, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_1)\n4332:                 else:\n4340:                         tail_acc_inline1801__tile_2: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(tail_acc_inline1801__tile_l0_c_acc_3)\n4341:                     tail_acc_inline1801__phi_v5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_39, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_2)\n4342:                 if tail_qr_col0_inline1852__idx_v0 + 128 == 0:\n4343:                     tail_acc_inline1801__tile_l0_init_storage_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_51, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"5:1\"})\n4344:                     tail_acc_inline1801__tile_l0_init_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_51, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(tail_acc_inline1801__tile_l0_init_storage_1, qproj_tail_rows_inline1851__ssa_v0, 512, attrs={\"pipeline_membership\": \"5:1\"})\n4345:                     for tail_acc_inline1801__tile_l0_ko_2, (tail_acc_inline1801__tile_l0_c_2,) in pl.range(0, 128, 128, init_values=(tail_acc_inline1801__tile_l0_init_1,)):\n4349:                         tail_acc_inline1801__tile_l0_b_5: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_55, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tail_inline1853__tile_1, tail_acc_inline1801__tile_l0_ko_2 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"3:1;5:1\"})\n4350:                         tail_acc_inline1801__tile_l0_c_acc_4: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_51, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c_2, tail_acc_inline1801__tile_l0_a_4, tail_acc_inline1801__tile_l0_b_4, tail_acc_inline1801__tile_l0_ko_2 == 0)\n4351:                         tail_acc_inline1801__tile_l0_c_acc_5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_51, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c_acc_4, tail_acc_inline1801__tile_l0_a_5, tail_acc_inline1801__tile_l0_b_5, tail_acc_inline1801__tile_l0_ko_2 + 64 == 0)\n4352:                         tail_acc_inline1801__tile_3: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_51, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_l0_c_acc_5)\n4353:                     tail_acc_inline1801__phi_v5_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_51, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_3)\n4354:                 else:\n4359:                         tail_acc_inline1801__tile_l0_b_7: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_60, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tail_inline1853__tile_1, tail_acc_inline1801__tile_l0_ko_3 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"4:1;5:1\"})\n4360:                         tail_acc_inline1801__tile_l0_c_acc_6: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_39, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c_3, tail_acc_inline1801__tile_l0_a_6, tail_acc_inline1801__tile_l0_b_6)\n4361:                         tail_acc_inline1801__tile_l0_c_acc_7: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_39, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c_acc_6, tail_acc_inline1801__tile_l0_a_7, tail_acc_inline1801__tile_l0_b_7)\n4362:                         tail_acc_inline1801__tile_4: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_39, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(tail_acc_inline1801__tile_l0_c_acc_7)\n4363:                     tail_acc_inline1801__phi_v5_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_51, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_4)\n4364:                 tail_acc_inline1801__rv_v2: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(tail_acc_inline1801__phi_v5_1)\n4418:             qh_a_max_inline2211__tile: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_8, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(t__tile_1, [1, 64])\n4419:             qh_amax_inline2278__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_9, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.maximum(qh_amax_inline2278__iter_v1, qh_a_max_inline2211__tile)\n4420:             qh_amax_inline2278__rv_v2: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_3, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.yield_(qh_amax_inline2278__tile_1)\n4483:                 if db_inline1815__idx_v0 == 0:\n4484:                     q_acc_inline1824__tile_l0_init_storage: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 128], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:0\"})\n4485:                     q_acc_inline1824__tile_l0_init: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(q_acc_inline1824__tile_l0_init_storage, qr_rows_inline1808__ssa_v0, 128, attrs={\"pipeline_membership\": \"2:0\"})\n4486:                     for q_acc_inline1824__tile_l0_ko, (q_acc_inline1824__tile_l0_c,) in pl.range(0, 256, 256, init_values=(q_acc_inline1824__tile_l0_init,)):\n4490:                         q_acc_inline1824__tile_l0_b_1: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_12, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(w_chunk_inline1827__tile, q_acc_inline1824__tile_l0_ko + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:0\"})\n4491:                         q_acc_inline1824__tile_l0_c_acc: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c, q_acc_inline1824__tile_l0_a, q_acc_inline1824__tile_l0_b, q_acc_inline1824__tile_l0_ko == 0)\n4492:                         q_acc_inline1824__tile_l0_c_acc_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c_acc, q_acc_inline1824__tile_l0_a_1, q_acc_inline1824__tile_l0_b_1, q_acc_inline1824__tile_l0_ko + 128 == 0)\n4493:                         q_acc_inline1824__tile_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_l0_c_acc_1)\n4494:                     q_acc_inline1824__phi_v5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_1)\n4495:                 else:\n4503:                         q_acc_inline1824__tile_2: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(q_acc_inline1824__tile_l0_c_acc_3)\n4504:                     q_acc_inline1824__phi_v5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_2)\n4505:                 if db_inline1815__idx_v0 + 1 == 0:\n4506:                     q_acc_inline1824__tile_l0_init_storage_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 128], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:1\"})\n4507:                     q_acc_inline1824__tile_l0_init_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(q_acc_inline1824__tile_l0_init_storage_1, qr_rows_inline1808__ssa_v0_1, 128, attrs={\"pipeline_membership\": \"2:1\"})\n4508:                     for q_acc_inline1824__tile_l0_ko_2, (q_acc_inline1824__tile_l0_c_2,) in pl.range(0, 256, 256, init_values=(q_acc_inline1824__tile_l0_init_1,)):\n4512:                         q_acc_inline1824__tile_l0_b_5: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_24, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(w_chunk_inline1827__tile_1, q_acc_inline1824__tile_l0_ko_2 + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:1\"})\n4513:                         q_acc_inline1824__tile_l0_c_acc_4: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c_2, q_acc_inline1824__tile_l0_a_4, q_acc_inline1824__tile_l0_b_4, q_acc_inline1824__tile_l0_ko_2 == 0)\n4514:                         q_acc_inline1824__tile_l0_c_acc_5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c_acc_4, q_acc_inline1824__tile_l0_a_5, q_acc_inline1824__tile_l0_b_5, q_acc_inline1824__tile_l0_ko_2 + 128 == 0)\n4515:                         q_acc_inline1824__tile_3: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_l0_c_acc_5)\n4516:                     q_acc_inline1824__phi_v5_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_3)\n4517:                 else:\n4522:                         q_acc_inline1824__tile_l0_b_7: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_29, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(w_chunk_inline1827__tile_1, q_acc_inline1824__tile_l0_ko_3 + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;2:1\"})\n4523:                         q_acc_inline1824__tile_l0_c_acc_6: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c_3, q_acc_inline1824__tile_l0_a_6, q_acc_inline1824__tile_l0_b_6)\n4524:                         q_acc_inline1824__tile_l0_c_acc_7: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c_acc_6, q_acc_inline1824__tile_l0_a_7, q_acc_inline1824__tile_l0_b_7)\n4525:                         q_acc_inline1824__tile_4: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_8, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(q_acc_inline1824__tile_l0_c_acc_7)\n4526:                     q_acc_inline1824__phi_v5_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_20, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_4)\n4527:                 q_acc_inline1824__rv_v2: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(q_acc_inline1824__phi_v5_1)\n4631:             qr_rms_row_sum_inline1821__tile_1: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_24, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.reshape(t__tile_4, [1, 8], attrs={\"pipeline_membership\": \"0:1\"})\n4632:             qr_sq_sum_inline1817__tile_2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_25, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.add(qr_sq_sum_inline1817__tile_1, qr_rms_row_sum_inline1821__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n4633:             gamma_rms_cast_inline1774__tile_1: pl.Tile[[256], pl.FP32, pl.MemRef(mem_vec_26, pl.const(0, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.cast(t__tile_1, target_type=pl.FP32, mode='round', attrs={\"pipeline_membership\": \"0:1\"})\n4639:             qr_g_row_max_inline1770__tile_1: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_30, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.reshape(t__tile_5, [1, 8], attrs={\"pipeline_membership\": \"0:1\"})\n4640:             qr_amax_g_inline1782__tile_2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_31, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.maximum(qr_amax_g_inline1782__tile_1, qr_g_row_max_inline1770__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n4641:             qr_amax_g_inline1782__rv_v2, qr_sq_sum_inline1817__rv_v2 = pl.yield_(qr_amax_g_inline1782__tile_2, qr_sq_sum_inline1817__tile_2)\n4868:                 rms_x_row_sum_inline81_inline1609__tile_1: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_14, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.reshape(t__tile_1, [1, 8], attrs={\"pipeline_membership\": \"0:1\"})\n4869:                 x_sq_sum_inline83_inline1612__tile_2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_15, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.add(x_sq_sum_inline83_inline1612__tile_1, rms_x_row_sum_inline81_inline1609__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n4870:                 x_sq_sum_inline83_inline1612__rv_v2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_3, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.yield_(x_sq_sum_inline83_inline1612__tile_2)\n4919:                 rms_x_row_sum_inline114_inline1584__ssa_v0_1: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_46, pl.const(0, pl.INT64), 32), pl.Mem.Vec, pl.TileView(valid_shape=[1, valid_rows_inline113_inline1601__ssa_v0])] = pl.tile.reshape(t__tmp_v82_1, [1, 8], attrs={\"pipeline_membership\": \"2:1\"})\n4920:                 x_sq_sum_inline104_inline1624__ssa_v3_1: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_47, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.add(x_sq_sum_inline104_inline1624__ssa_v3, rms_x_row_sum_inline114_inline1584__ssa_v0_1, attrs={\"pipeline_membership\": \"2:1\"})\n4921:                 x_sq_sum_inline104_inline1624__rv_v2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_37, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.yield_(x_sq_sum_inline104_inline1624__ssa_v3_1)\n5014:             kv_rms_rowsum_inline2053__tile: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_14, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.reshape(t__tile, [1, 16])\n5015:             partial_sq_inline2025__tile_1: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_15, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.add(partial_sq_inline2025__iter_v1, kv_rms_rowsum_inline2053__tile)\n5016:             partial_sq_inline2025__rv_v2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.yield_(partial_sq_inline2025__tile_1)\n5149:             kv_rms_rowsum_inline2165__tile_1: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_16, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.reshape(t__tile_1, [1, 16], attrs={\"pipeline_membership\": \"0:1\"})\n5150:             partial_sq_inline2155__tile_2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_17, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.add(partial_sq_inline2155__tile_1, kv_rms_rowsum_inline2165__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n5151:             partial_sq_inline2155__rv_v2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_7, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.yield_(partial_sq_inline2155__tile_2)\n5390:                         t__tile_8: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_35, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(alpha_inline2027__tile, li_inline2029__iter_v1)\n5391:                         li_inline2029__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_36, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.add(t__tile_8, beta_inline1999__tile)\n5392:                         t__tile_9: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_37, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(oi_inline2046__iter_v1, alpha_inline2027__tile)\n5393:                         t__tile_10: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_38, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(value_inline2050__phi_v6, beta_inline1999__tile)\n5394:                         oi_inline2046__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_39, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.add(t__tile_9, t__tile_10)\n5395:                         mi_inline2045__ssa_v3: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_30, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = mi_next_inline2059__tile\n5498:                         t__tile_8: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_35, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(alpha_inline2115__tile, li_inline2148__iter_v1)\n5499:                         li_inline2148__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_36, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.add(t__tile_8, beta_inline2170__tile)\n5500:                         t__tile_9: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_37, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(oi_inline2132__iter_v1, alpha_inline2115__tile)\n5501:                         t__tile_10: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_38, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(value_inline2163__phi_v6, beta_inline2170__tile)\n5502:                         oi_inline2132__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_39, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.add(t__tile_9, t__tile_10)\n5503:                         mi_inline2145__ssa_v3: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_30, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = mi_next_inline2126__tile\n5765:                 t__tile_1: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_13, pl.const(0, pl.INT64), 32768), pl.Mem.Vec, pl.TileView(valid_shape=[dq_rows_inline2466__ssa_v0, 512])] = pl.tile.row_expand_mul(dq_fp32_inline2459__tile_1, dq_scol_inline2462__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n5766:                 dq_acc_inline2464__tile_2: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_14, pl.const(0, pl.INT64), 32768), pl.Mem.Vec] = pl.tile.add(dq_acc_inline2464__tile_1, t__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n5767:                 dq_acc_inline2464__rv_v2: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_4, pl.const(0, pl.INT64), 32768), pl.Mem.Vec] = pl.yield_(dq_acc_inline2464__tile_2)\n5968:             if db_inline2297__idx_v0 == 0:\n5969:                 weights_acc_inline2217__tile_l0_init_storage: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 64], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True)\n5970:                 weights_acc_inline2217__tile_l0_init: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(weights_acc_inline2217__tile_l0_init_storage, w_rows_inline2229__ssa_v0, 64)\n5971:                 for weights_acc_inline2217__tile_l0_ko, (weights_acc_inline2217__tile_l0_c,) in pl.range(0, 512, 512, init_values=(weights_acc_inline2217__tile_l0_init,)):\n5975:                     weights_acc_inline2217__tile_l0_b_1: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_10, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(weights_proj_tile_inline2255__tile, weights_acc_inline2217__tile_l0_ko + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n5976:                     weights_acc_inline2217__tile_l0_c_acc: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(weights_acc_inline2217__tile_l0_c, weights_acc_inline2217__tile_l0_a, weights_acc_inline2217__tile_l0_b, weights_acc_inline2217__tile_l0_ko == 0)\n5977:                     weights_acc_inline2217__tile_l0_c_acc_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(weights_acc_inline2217__tile_l0_c_acc, weights_acc_inline2217__tile_l0_a_1, weights_acc_inline2217__tile_l0_b_1, weights_acc_inline2217__tile_l0_ko + 256 == 0)\n5978:                     weights_acc_inline2217__tile_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.yield_(weights_acc_inline2217__tile_l0_c_acc_1)\n5979:                 weights_acc_inline2217__phi_v5: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.yield_(weights_acc_inline2217__tile_1)\n5980:             else:\n5988:                     weights_acc_inline2217__tile_2: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.yield_(weights_acc_inline2217__tile_l0_c_acc_3)\n5989:                 weights_acc_inline2217__phi_v5: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.yield_(weights_acc_inline2217__tile_2)\n5990:             weights_acc_inline2217__rv_v2: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.yield_(weights_acc_inline2217__phi_v5)"
        },
        "after": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/34_after_MaterializeSemanticAliases.py",
          "text": "278:             col_sum_v1_inline1564__ssa_v3_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_107, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.add(t__tmp_v45_1, t__tmp_v46_1, attrs={\"pipeline_membership\": \"0:1\"})\n279:             col_sum_v1_inline1564__ssa_v4_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_68, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.adds(col_sum_v1_inline1564__ssa_v3_1, 9.9999999999999995e-07, attrs={\"pipeline_membership\": \"0:1\"})\n280:             row0_cur_inline1565__ssa_v3_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_69, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.div(row0_norm_inline1576__ssa_v0_1, col_sum_v1_inline1564__ssa_v4_1, attrs={\"pipeline_membership\": \"0:1\"})\n281:             row1_cur_inline1449__ssa_v3_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_70, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.div(row1_norm_inline1504__ssa_v0_1, col_sum_v1_inline1564__ssa_v4_1, attrs={\"pipeline_membership\": \"0:1\"})\n282:             row2_cur_inline1566__ssa_v3_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_71, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.div(row2_norm_inline1466__ssa_v0_1, col_sum_v1_inline1564__ssa_v4_1, attrs={\"pipeline_membership\": \"0:1\"})\n283:             row3_cur_inline1569__ssa_v3_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_72, pl.const(0, pl.INT64), 256), pl.Mem.Vec, pl.TileView(pad=pl.PadValue.zero)] = pl.tile.div(row3_norm_inline1577__ssa_v0_1, col_sum_v1_inline1564__ssa_v4_1, attrs={\"pipeline_membership\": \"0:1\"})\n284:             col_sum_v1_inline1564__rv_v2_main, row0_cur_inline1565__rv_v2_main, row1_cur_inline1449__rv_v2_main, row2_cur_inline1566__rv_v2_main, row3_cur_inline1569__rv_v2_main = pl.yield_(col_sum_v1_inline1564__ssa_v4_1, row0_cur_inline1565__ssa_v3_1, row1_cur_inline1449__ssa_v3_1, row2_cur_inline1566__ssa_v3_1, row3_cur_inline1569__ssa_v3_1)\n631:                     t__tile_11: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_39, pl.const(0, pl.INT64), 32768), pl.Mem.Vec] = pl.tile.row_expand_mul(m_cur_oi_inline1216__tile_1, m_beta_inline1213__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n632:                     m_oi_inline1220__tile_2: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_12, pl.const(0, pl.INT64), 32768), pl.Mem.Vec] = pl.tile.add(t__tile_10, t__tile_11, attrs={\"pipeline_membership\": \"0:1\"})\n633:                     m_li_inline1302__rv_v2, m_mi_inline1221__rv_v2, m_oi_inline1220__rv_v2 = pl.yield_(m_li_inline1302__tile_2, m_mi_inline1221__ssa_v3_1, m_oi_inline1220__tile_2)\n1424:                     weighted_inline2564__tile_3: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_18, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_3, comb_w_inline2579__tile_3, attrs={\"pipeline_membership\": \"0:3;4:0\"})\n1425:                     y_row_inline2569__tile_4: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_7, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_3, weighted_inline2564__tile_3, attrs={\"pipeline_membership\": \"0:3;4:0\"})\n1426:                     y_row_inline2569__rv_v2: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_7, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_4)\n1448:                     weighted_inline2564__tile_7: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_32, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_7, comb_w_inline2579__tile_7, attrs={\"pipeline_membership\": \"1:3;4:0\"})\n1449:                     y_row_inline2569__tile_9: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_21, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_8, weighted_inline2564__tile_7, attrs={\"pipeline_membership\": \"1:3;4:0\"})\n1450:                     y_row_inline2569__rv_v6: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_21, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_9)\n1472:                     weighted_inline2564__tile_11: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_46, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_11, comb_w_inline2579__tile_11, attrs={\"pipeline_membership\": \"2:3;4:0\"})\n1473:                     y_row_inline2569__tile_14: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_35, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_13, weighted_inline2564__tile_11, attrs={\"pipeline_membership\": \"2:3;4:0\"})\n1474:                     y_row_inline2569__rv_v10: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_35, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_14)\n1496:                     weighted_inline2564__tile_15: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_60, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_15, comb_w_inline2579__tile_15, attrs={\"pipeline_membership\": \"3:3;4:0\"})\n1497:                     y_row_inline2569__tile_19: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_49, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_18, weighted_inline2564__tile_15, attrs={\"pipeline_membership\": \"3:3;4:0\"})\n1498:                     y_row_inline2569__rv_v14: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_49, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_19)\n1530:                     weighted_inline2564__tile_19: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_77, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_19, comb_w_inline2579__tile_19, attrs={\"pipeline_membership\": \"0:3;4:1\"})\n1531:                     y_row_inline2569__tile_24: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_66, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_23, weighted_inline2564__tile_19, attrs={\"pipeline_membership\": \"0:3;4:1\"})\n1532:                     y_row_inline2569__rv_v2_1: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_66, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_24)\n1554:                     weighted_inline2564__tile_23: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_91, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_23, comb_w_inline2579__tile_23, attrs={\"pipeline_membership\": \"1:3;4:1\"})\n1555:                     y_row_inline2569__tile_29: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_80, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_28, weighted_inline2564__tile_23, attrs={\"pipeline_membership\": \"1:3;4:1\"})\n1556:                     y_row_inline2569__rv_v6_1: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_80, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_29)\n1578:                     weighted_inline2564__tile_27: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_105, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_27, comb_w_inline2579__tile_27, attrs={\"pipeline_membership\": \"2:3;4:1\"})\n1579:                     y_row_inline2569__tile_34: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_94, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_33, weighted_inline2564__tile_27, attrs={\"pipeline_membership\": \"2:3;4:1\"})\n1580:                     y_row_inline2569__rv_v10_1: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_94, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_34)\n1602:                     weighted_inline2564__tile_31: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_119, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_31, comb_w_inline2579__tile_31, attrs={\"pipeline_membership\": \"3:3;4:1\"})\n1603:                     y_row_inline2569__tile_39: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_108, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_38, weighted_inline2564__tile_31, attrs={\"pipeline_membership\": \"3:3;4:1\"})\n1604:                     y_row_inline2569__rv_v14_1: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_108, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_39)\n1636:                     weighted_inline2564__tile_35: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_137, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_35, comb_w_inline2579__tile_35, attrs={\"pipeline_membership\": \"0:3;5:0\"})\n1637:                     y_row_inline2569__tile_44: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_126, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_43, weighted_inline2564__tile_35, attrs={\"pipeline_membership\": \"0:3;5:0\"})\n1638:                     y_row_inline2569__rv_v2_2: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_126, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_44)\n1661:                     weighted_inline2564__tile_39: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_151, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_39, comb_w_inline2579__tile_39, attrs={\"pipeline_membership\": \"1:3;5:0\"})\n1662:                     y_row_inline2569__tile_49: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_140, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_48, weighted_inline2564__tile_39, attrs={\"pipeline_membership\": \"1:3;5:0\"})\n1663:                     y_row_inline2569__rv_v6_2: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_140, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_49)\n1686:                     weighted_inline2564__tile_43: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_165, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_43, comb_w_inline2579__tile_43, attrs={\"pipeline_membership\": \"2:3;5:0\"})\n1687:                     y_row_inline2569__tile_54: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_154, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_53, weighted_inline2564__tile_43, attrs={\"pipeline_membership\": \"2:3;5:0\"})\n1688:                     y_row_inline2569__rv_v10_2: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_154, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_54)\n1711:                     weighted_inline2564__tile_47: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_179, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.muls(res_row_inline2565__tile_47, comb_w_inline2579__tile_47, attrs={\"pipeline_membership\": \"3:3;5:0\"})\n1712:                     y_row_inline2569__tile_59: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_168, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.add(y_row_inline2569__tile_58, weighted_inline2564__tile_47, attrs={\"pipeline_membership\": \"3:3;5:0\"})\n1713:                     y_row_inline2569__rv_v14_2: pl.Tile[[1, 4096], pl.FP32, pl.MemRef(mem_vec_168, pl.const(0, pl.INT64), 16384), pl.Mem.Vec] = pl.yield_(y_row_inline2569__tile_59)\n1735:             partial_tile_inline1561__tile: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_vec_3, pl.const(0, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.load(mixes_partials_inline1475__ssa_v1, [partial_t0_inline1464__ssa_v0, 0], [16, 32], [16, 32], target_memory=pl.Mem.Vec)\n1736:             mixes_total_inline1570__tile_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_vec_2, pl.const(0, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.add(mixes_total_inline1570__iter_v1, partial_tile_inline1561__tile)\n1737:             mixes_total_inline1570__rv_v2: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_vec_2, pl.const(0, pl.INT64), 2048), pl.Mem.Vec] = pl.yield_(mixes_total_inline1570__tile_1)\n1777:                 w_chunk_inline1519__tile_t_Right: pl.Tile[[256, 32], pl.FP32, pl.MemRef(mem_right_9, pl.const(0, pl.INT64), 32768), pl.Mem.Right, pl.TileView(valid_shape=[256, 24])] = pl.tile.move(w_chunk_inline1519__tile_t, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:0\"})\n1778:                 acc_inline1524__tile_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_linear_chunk_inline1459__tile_Left, w_chunk_inline1519__tile_t_Right)\n1779:                 acc_inline1524__phi_v5: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.yield_(acc_inline1524__tile_1)\n1780:             else:\n1784:                 acc_inline1524__tile_2: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 2048), pl.Mem.Acc] = pl.tile.matmul_acc(acc_inline1524__iter_v1, x_linear_chunk_inline1459__tile_Left_1, w_chunk_inline1519__tile_t_Right_1)\n1785:                 acc_inline1524__phi_v5: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.yield_(acc_inline1524__tile_2)\n1786:             if kb_inline1488__idx_v0 + 1 == 0:\n1789:                 w_chunk_inline1519__tile_t_Right_2: pl.Tile[[256, 32], pl.FP32, pl.MemRef(mem_right_15, pl.const(0, pl.INT64), 32768), pl.Mem.Right, pl.TileView(valid_shape=[256, 24])] = pl.tile.move(w_chunk_inline1519__tile_t_2, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n1790:                 acc_inline1524__tile_3: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_linear_chunk_inline1459__tile_Left_2, w_chunk_inline1519__tile_t_Right_2)\n1791:                 acc_inline1524__phi_v5_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.yield_(acc_inline1524__tile_3)\n1792:             else:\n1795:                 w_chunk_inline1519__tile_t_Right_3: pl.Tile[[256, 32], pl.FP32, pl.MemRef(mem_right_18, pl.const(0, pl.INT64), 32768), pl.Mem.Right, pl.TileView(valid_shape=[256, 24])] = pl.tile.move(w_chunk_inline1519__tile_t_3, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n1796:                 acc_inline1524__tile_4: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 2048), pl.Mem.Acc] = pl.tile.matmul_acc(acc_inline1524__phi_v5, x_linear_chunk_inline1459__tile_Left_3, w_chunk_inline1519__tile_t_Right_3)\n1797:                 acc_inline1524__phi_v5_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[t_rows_inline1520__ssa_v0, 24], compact=pl.CompactMode.normal)] = pl.yield_(acc_inline1524__tile_4)\n1798:             acc_inline1524__rv_v2: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 2048), pl.Mem.Acc] = pl.yield_(acc_inline1524__phi_v5_1)\n1915:                 x_sq_row_full_inline1511__tile_3: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_39, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.reshape(t__tile_6, [1, 8], attrs={\"pipeline_membership\": \"0:3\"})\n1916:                 sq_sum_inline1490__tile_7: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_2, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.add(sq_sum_inline1490__phi_v5_2, x_sq_row_full_inline1511__tile_3, attrs={\"pipeline_membership\": \"0:3\"})\n1917:                 sq_sum_inline1490__phi_v5_3: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_2, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.yield_(sq_sum_inline1490__tile_7)\n1918:             else:\n1923:                 x_sq_row_tail_inline1537__tile_3: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_44, pl.const(0, pl.INT64), 32), pl.Mem.Vec, pl.TileView(valid_shape=[1, valid_rows_inline1507__ssa_v0])] = pl.tile.reshape(t__tile_7, [1, 8], attrs={\"pipeline_membership\": \"0:3\"})\n1924:                 sq_sum_inline1490__tile_8: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_2, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.add(sq_sum_inline1490__phi_v5_2, x_sq_row_tail_inline1537__tile_3, attrs={\"pipeline_membership\": \"0:3\"})\n1925:                 sq_sum_inline1490__phi_v5_3: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_2, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.yield_(sq_sum_inline1490__tile_8)\n1926:             sq_sum_inline1490__rv_v2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_2, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.yield_(sq_sum_inline1490__phi_v5_3)\n2003:                 if q0_inline2232__ssa_v0 == 0:\n2004:                     qr_acc_inline2212__tile_l0_init_storage: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:0\"})\n2005:                     qr_acc_inline2212__tile_l0_init: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(qr_acc_inline2212__tile_l0_init_storage, qr_rows_inline2208__ssa_v0, 512, attrs={\"pipeline_membership\": \"2:0\"})\n2006:                     for qr_acc_inline2212__tile_l0_ko, (qr_acc_inline2212__tile_l0_c,) in pl.range(0, 256, 128, init_values=(qr_acc_inline2212__tile_l0_init,)):\n2010:                         qr_acc_inline2212__tile_l0_b_1: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_12, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tile_inline2230__tile, qr_acc_inline2212__tile_l0_ko + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:0\"})\n2011:                         qr_acc_inline2212__tile_l0_c_acc: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c, qr_acc_inline2212__tile_l0_a, qr_acc_inline2212__tile_l0_b, qr_acc_inline2212__tile_l0_ko == 0)\n2012:                         qr_acc_inline2212__tile_l0_c_acc_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c_acc, qr_acc_inline2212__tile_l0_a_1, qr_acc_inline2212__tile_l0_b_1, qr_acc_inline2212__tile_l0_ko + 64 == 0)\n2013:                         qr_acc_inline2212__tile_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_l0_c_acc_1)\n2014:                     qr_acc_inline2212__phi_v5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_1)\n2015:                 else:\n2023:                         qr_acc_inline2212__tile_2: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(qr_acc_inline2212__tile_l0_c_acc_3)\n2024:                     qr_acc_inline2212__phi_v5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_2)\n2025:                 if q0_inline2232__ssa_v0_1 == 0:\n2026:                     qr_acc_inline2212__tile_l0_init_storage_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:1\"})\n2027:                     qr_acc_inline2212__tile_l0_init_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(qr_acc_inline2212__tile_l0_init_storage_1, qr_rows_inline2208__ssa_v0, 512, attrs={\"pipeline_membership\": \"2:1\"})\n2028:                     for qr_acc_inline2212__tile_l0_ko_2, (qr_acc_inline2212__tile_l0_c_2,) in pl.range(0, 256, 128, init_values=(qr_acc_inline2212__tile_l0_init_1,)):\n2032:                         qr_acc_inline2212__tile_l0_b_5: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_24, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tile_inline2230__tile_1, qr_acc_inline2212__tile_l0_ko_2 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:1\"})\n2033:                         qr_acc_inline2212__tile_l0_c_acc_4: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c_2, qr_acc_inline2212__tile_l0_a_4, qr_acc_inline2212__tile_l0_b_4, qr_acc_inline2212__tile_l0_ko_2 == 0)\n2034:                         qr_acc_inline2212__tile_l0_c_acc_5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c_acc_4, qr_acc_inline2212__tile_l0_a_5, qr_acc_inline2212__tile_l0_b_5, qr_acc_inline2212__tile_l0_ko_2 + 64 == 0)\n2035:                         qr_acc_inline2212__tile_3: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_l0_c_acc_5)\n2036:                     qr_acc_inline2212__phi_v5_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_3)\n2037:                 else:\n2042:                         qr_acc_inline2212__tile_l0_b_7: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_29, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tile_inline2230__tile_1, qr_acc_inline2212__tile_l0_ko_3 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;2:1\"})\n2043:                         qr_acc_inline2212__tile_l0_c_acc_6: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c_3, qr_acc_inline2212__tile_l0_a_6, qr_acc_inline2212__tile_l0_b_6)\n2044:                         qr_acc_inline2212__tile_l0_c_acc_7: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.tile.matmul_acc(qr_acc_inline2212__tile_l0_c_acc_6, qr_acc_inline2212__tile_l0_a_7, qr_acc_inline2212__tile_l0_b_7)\n2045:                         qr_acc_inline2212__tile_4: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(qr_acc_inline2212__tile_l0_c_acc_7)\n2046:                     qr_acc_inline2212__phi_v5_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline2208__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(qr_acc_inline2212__tile_4)\n2047:                 qr_acc_inline2212__rv_v2: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(qr_acc_inline2212__phi_v5_1)\n2544:                 if db_inline1932__idx_v0 == 0:\n2545:                     kv_acc_inline1938__tile_l0_init_storage: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 128], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:0\"})\n2546:                     kv_acc_inline1938__tile_l0_init: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(kv_acc_inline1938__tile_l0_init_storage, kv_rows_inline1911__ssa_v0, 128, attrs={\"pipeline_membership\": \"2:0\"})\n2547:                     for kv_acc_inline1938__tile_l0_ko, (kv_acc_inline1938__tile_l0_c,) in pl.range(0, 256, 256, init_values=(kv_acc_inline1938__tile_l0_init,)):\n2551:                         kv_acc_inline1938__tile_l0_b_1: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_12, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_chunk_inline1933__tile, kv_acc_inline1938__tile_l0_ko + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:0\"})\n2552:                         kv_acc_inline1938__tile_l0_c_acc: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c, kv_acc_inline1938__tile_l0_a, kv_acc_inline1938__tile_l0_b, kv_acc_inline1938__tile_l0_ko == 0)\n2553:                         kv_acc_inline1938__tile_l0_c_acc_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c_acc, kv_acc_inline1938__tile_l0_a_1, kv_acc_inline1938__tile_l0_b_1, kv_acc_inline1938__tile_l0_ko + 128 == 0)\n2554:                         kv_acc_inline1938__tile_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_l0_c_acc_1)\n2555:                     kv_acc_inline1938__phi_v5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_1)\n2556:                 else:\n2564:                         kv_acc_inline1938__tile_2: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(kv_acc_inline1938__tile_l0_c_acc_3)\n2565:                     kv_acc_inline1938__phi_v5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_2)\n2566:                 if db_inline1932__idx_v0 + 1 == 0:\n2567:                     kv_acc_inline1938__tile_l0_init_storage_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 128], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:1\"})\n2568:                     kv_acc_inline1938__tile_l0_init_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(kv_acc_inline1938__tile_l0_init_storage_1, kv_rows_inline1911__ssa_v0_1, 128, attrs={\"pipeline_membership\": \"2:1\"})\n2569:                     for kv_acc_inline1938__tile_l0_ko_2, (kv_acc_inline1938__tile_l0_c_2,) in pl.range(0, 256, 256, init_values=(kv_acc_inline1938__tile_l0_init_1,)):\n2573:                         kv_acc_inline1938__tile_l0_b_5: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_24, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_chunk_inline1933__tile_1, kv_acc_inline1938__tile_l0_ko_2 + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:1\"})\n2574:                         kv_acc_inline1938__tile_l0_c_acc_4: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c_2, kv_acc_inline1938__tile_l0_a_4, kv_acc_inline1938__tile_l0_b_4, kv_acc_inline1938__tile_l0_ko_2 == 0)\n2575:                         kv_acc_inline1938__tile_l0_c_acc_5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c_acc_4, kv_acc_inline1938__tile_l0_a_5, kv_acc_inline1938__tile_l0_b_5, kv_acc_inline1938__tile_l0_ko_2 + 128 == 0)\n2576:                         kv_acc_inline1938__tile_3: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_l0_c_acc_5)\n2577:                     kv_acc_inline1938__phi_v5_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_3)\n2578:                 else:\n2583:                         kv_acc_inline1938__tile_l0_b_7: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_29, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_chunk_inline1933__tile_1, kv_acc_inline1938__tile_l0_ko_3 + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;2:1\"})\n2584:                         kv_acc_inline1938__tile_l0_c_acc_6: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c_3, kv_acc_inline1938__tile_l0_a_6, kv_acc_inline1938__tile_l0_b_6)\n2585:                         kv_acc_inline1938__tile_l0_c_acc_7: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.tile.matmul_acc(kv_acc_inline1938__tile_l0_c_acc_6, kv_acc_inline1938__tile_l0_a_7, kv_acc_inline1938__tile_l0_b_7)\n2586:                         kv_acc_inline1938__tile_4: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(kv_acc_inline1938__tile_l0_c_acc_7)\n2587:                     kv_acc_inline1938__phi_v5_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[kv_rows_inline1911__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline1938__tile_4)\n2588:                 kv_acc_inline1938__rv_v2: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(kv_acc_inline1938__phi_v5_1)\n2739:                 kv_row_sum_inline1946__tile_1: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_15, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.reshape(t__tile_1, [1, 16], attrs={\"pipeline_membership\": \"0:1\"})\n2740:                 kv_sq_sum_inline1961__tile_2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_6, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.add(kv_sq_sum_inline1961__tile_1, kv_row_sum_inline1946__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n2741:                 kv_sq_sum_inline1961__rv_v2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_6, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.yield_(kv_sq_sum_inline1961__tile_2)\n2809:                 kv_row_sum_tail_inline1973__ssa_v0_1: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_66, pl.const(0, pl.INT64), 64), pl.Mem.Vec, pl.TileView(valid_shape=[1, valid_rows_inline1931__ssa_v0])] = pl.tile.reshape(t__tmp_v165_1, [1, 16], attrs={\"pipeline_membership\": \"3:1\"})\n2810:                 kv_sq_sum_tail_inline1970__ssa_v3_1: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_59, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.add(kv_sq_sum_tail_inline1970__ssa_v3, kv_row_sum_tail_inline1973__ssa_v0_1, attrs={\"pipeline_membership\": \"3:1\"})\n2811:                 kv_sq_sum_tail_inline1970__rv_v2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_59, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.yield_(kv_sq_sum_tail_inline1970__ssa_v3_1)\n2949:                 wkv_tile_inline2007__tile_t: pl.Tile[[512, 64], pl.BF16, pl.MemRef(mem_mat_8, pl.const(0, pl.INT64), 65536), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wkv_tile_inline2007__tile, attrs={\"pipeline_membership\": \"4:0\"})\n2950:                 kv_acc_inline2010__tile_l0_init_storage: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 64], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"4:0\"})\n2951:                 kv_acc_inline2010__tile_l0_init: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(kv_acc_inline2010__tile_l0_init_storage, x_rows_inline2000__ssa_v0, 64, attrs={\"pipeline_membership\": \"4:0\"})\n2952:                 for kv_acc_inline2010__tile_l0_ko, (kv_acc_inline2010__tile_l0_c,) in pl.range(0, 512, 512, init_values=(kv_acc_inline2010__tile_l0_init,)):\n2956:                     kv_acc_inline2010__tile_l0_b_1: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_17, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_tile_inline2007__tile_t, kv_acc_inline2010__tile_l0_ko + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;4:0\"})\n2957:                     kv_acc_inline2010__tile_l0_c_acc: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c, kv_acc_inline2010__tile_l0_a, kv_acc_inline2010__tile_l0_b, kv_acc_inline2010__tile_l0_ko == 0)\n2958:                     kv_acc_inline2010__tile_l0_c_acc_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c_acc, kv_acc_inline2010__tile_l0_a_1, kv_acc_inline2010__tile_l0_b_1, kv_acc_inline2010__tile_l0_ko + 256 == 0)\n2959:                     kv_acc_inline2010__tile_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline2010__tile_l0_c_acc_1)\n2960:                 wgate_tile_inline1998__tile_t: pl.Tile[[512, 64], pl.BF16, pl.MemRef(mem_mat_9, pl.const(0, pl.INT64), 65536), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline1998__tile, attrs={\"pipeline_membership\": \"4:0\"})\n2961:                 score_acc_inline2014__tile_l0_init_storage: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 64], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"4:0\"})\n2962:                 score_acc_inline2014__tile_l0_init: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(score_acc_inline2014__tile_l0_init_storage, x_rows_inline2000__ssa_v0, 64, attrs={\"pipeline_membership\": \"4:0\"})\n2963:                 for score_acc_inline2014__tile_l0_ko, (score_acc_inline2014__tile_l0_c,) in pl.range(0, 512, 512, init_values=(score_acc_inline2014__tile_l0_init,)):\n2967:                     score_acc_inline2014__tile_l0_b_1: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_23, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wgate_tile_inline1998__tile_t, score_acc_inline2014__tile_l0_ko + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;4:0\"})\n2968:                     score_acc_inline2014__tile_l0_c_acc: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c, score_acc_inline2014__tile_l0_a, score_acc_inline2014__tile_l0_b, score_acc_inline2014__tile_l0_ko == 0)\n2969:                     score_acc_inline2014__tile_l0_c_acc_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c_acc, score_acc_inline2014__tile_l0_a_1, score_acc_inline2014__tile_l0_b_1, score_acc_inline2014__tile_l0_ko + 256 == 0)\n2970:                     score_acc_inline2014__tile_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.yield_(score_acc_inline2014__tile_l0_c_acc_1)\n2971:                 kv_acc_inline2010__phi_v5, score_acc_inline2014__phi_v5 = pl.yield_(kv_acc_inline2010__tile_1, score_acc_inline2014__tile_1)\n2993:                 wkv_tile_inline2007__tile_t_2: pl.Tile[[512, 64], pl.BF16, pl.MemRef(mem_mat_11, pl.const(0, pl.INT64), 65536), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wkv_tile_inline2007__tile_1, attrs={\"pipeline_membership\": \"4:1\"})\n2994:                 kv_acc_inline2010__tile_l0_init_storage_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 64], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"4:1\"})\n2995:                 kv_acc_inline2010__tile_l0_init_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(kv_acc_inline2010__tile_l0_init_storage_1, x_rows_inline2000__ssa_v0_1, 64, attrs={\"pipeline_membership\": \"4:1\"})\n2996:                 for kv_acc_inline2010__tile_l0_ko_2, (kv_acc_inline2010__tile_l0_c_2,) in pl.range(0, 512, 512, init_values=(kv_acc_inline2010__tile_l0_init_1,)):\n3000:                     kv_acc_inline2010__tile_l0_b_5: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_41, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_tile_inline2007__tile_t_2, kv_acc_inline2010__tile_l0_ko_2 + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;4:1\"})\n3001:                     kv_acc_inline2010__tile_l0_c_acc_4: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c_2, kv_acc_inline2010__tile_l0_a_4, kv_acc_inline2010__tile_l0_b_4, kv_acc_inline2010__tile_l0_ko_2 == 0)\n3002:                     kv_acc_inline2010__tile_l0_c_acc_5: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c_acc_4, kv_acc_inline2010__tile_l0_a_5, kv_acc_inline2010__tile_l0_b_5, kv_acc_inline2010__tile_l0_ko_2 + 256 == 0)\n3003:                     kv_acc_inline2010__tile_3: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.yield_(kv_acc_inline2010__tile_l0_c_acc_5)\n3004:                 wgate_tile_inline1998__tile_t_2: pl.Tile[[512, 64], pl.BF16, pl.MemRef(mem_mat_12, pl.const(0, pl.INT64), 65536), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline1998__tile_1, attrs={\"pipeline_membership\": \"4:1\"})\n3005:                 score_acc_inline2014__tile_l0_init_storage_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 64], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"4:1\"})\n3006:                 score_acc_inline2014__tile_l0_init_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(score_acc_inline2014__tile_l0_init_storage_1, x_rows_inline2000__ssa_v0_1, 64, attrs={\"pipeline_membership\": \"4:1\"})\n3007:                 for score_acc_inline2014__tile_l0_ko_2, (score_acc_inline2014__tile_l0_c_2,) in pl.range(0, 512, 512, init_values=(score_acc_inline2014__tile_l0_init_1,)):\n3011:                     score_acc_inline2014__tile_l0_b_5: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_47, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wgate_tile_inline1998__tile_t_2, score_acc_inline2014__tile_l0_ko_2 + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;4:1\"})\n3012:                     score_acc_inline2014__tile_l0_c_acc_4: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c_2, score_acc_inline2014__tile_l0_a_4, score_acc_inline2014__tile_l0_b_4, score_acc_inline2014__tile_l0_ko_2 == 0)\n3013:                     score_acc_inline2014__tile_l0_c_acc_5: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c_acc_4, score_acc_inline2014__tile_l0_a_5, score_acc_inline2014__tile_l0_b_5, score_acc_inline2014__tile_l0_ko_2 + 256 == 0)\n3014:                     score_acc_inline2014__tile_3: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2000__ssa_v0_1, 64], compact=pl.CompactMode.normal)] = pl.yield_(score_acc_inline2014__tile_l0_c_acc_5)\n3015:                 kv_acc_inline2010__phi_v5_1, score_acc_inline2014__phi_v5_1 = pl.yield_(kv_acc_inline2010__tile_3, score_acc_inline2014__tile_3)\n3022:                     kv_acc_inline2010__tile_l0_b_7: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_52, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wkv_tile_inline2007__tile_t_3, kv_acc_inline2010__tile_l0_ko_3 + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"2:1;4:1\"})\n3023:                     kv_acc_inline2010__tile_l0_c_acc_6: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c_3, kv_acc_inline2010__tile_l0_a_6, kv_acc_inline2010__tile_l0_b_6)\n3024:                     kv_acc_inline2010__tile_l0_c_acc_7: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.tile.matmul_acc(kv_acc_inline2010__tile_l0_c_acc_6, kv_acc_inline2010__tile_l0_a_7, kv_acc_inline2010__tile_l0_b_7)\n3025:                     kv_acc_inline2010__tile_4: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.yield_(kv_acc_inline2010__tile_l0_c_acc_7)\n3026:                 wgate_tile_inline1998__tile_t_3: pl.Tile[[512, 64], pl.BF16, pl.MemRef(mem_mat_12, pl.const(0, pl.INT64), 65536), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline1998__tile_1, attrs={\"pipeline_membership\": \"4:1\"})\n3031:                     score_acc_inline2014__tile_l0_b_7: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_57, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wgate_tile_inline1998__tile_t_3, score_acc_inline2014__tile_l0_ko_3 + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"3:1;4:1\"})\n3032:                     score_acc_inline2014__tile_l0_c_acc_6: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c_3, score_acc_inline2014__tile_l0_a_6, score_acc_inline2014__tile_l0_b_6)\n3033:                     score_acc_inline2014__tile_l0_c_acc_7: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.tile.matmul_acc(score_acc_inline2014__tile_l0_c_acc_6, score_acc_inline2014__tile_l0_a_7, score_acc_inline2014__tile_l0_b_7)\n3034:                     score_acc_inline2014__tile_4: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.yield_(score_acc_inline2014__tile_l0_c_acc_7)\n3035:                 kv_acc_inline2010__phi_v5_1, score_acc_inline2014__phi_v5_1 = pl.yield_(kv_acc_inline2010__tile_4, score_acc_inline2014__tile_4)\n3091:                 wkv_tile_inline2114__tile_t_Right: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_14, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wkv_tile_inline2114__tile_t, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:0\"})\n3092:                 kv_acc_inline2107__tile_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2097__ssa_v0, 32], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_tile_inline2096__tile_Left, wkv_tile_inline2114__tile_t_Right)\n3093:                 wgate_tile_inline2100__tile_t: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_mat_9, pl.const(0, pl.INT64), 32768), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline2100__tile, attrs={\"pipeline_membership\": \"0:0\"})\n3094:                 wgate_tile_inline2100__tile_t_Right: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_16, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wgate_tile_inline2100__tile_t, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:0\"})\n3095:                 score_acc_inline2103__tile_1: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2097__ssa_v0, 32], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_tile_inline2096__tile_Left, wgate_tile_inline2100__tile_t_Right)\n3096:                 kv_acc_inline2107__phi_v5, score_acc_inline2103__phi_v5 = pl.yield_(kv_acc_inline2107__tile_1, score_acc_inline2103__tile_1)\n3109:                 wkv_tile_inline2114__tile_t_Right_2: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_24, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wkv_tile_inline2114__tile_t_2, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n3110:                 kv_acc_inline2107__tile_3: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2097__ssa_v0_1, 32], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_tile_inline2096__tile_Left_2, wkv_tile_inline2114__tile_t_Right_2)\n3111:                 wgate_tile_inline2100__tile_t_2: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_mat_12, pl.const(0, pl.INT64), 32768), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline2100__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n3112:                 wgate_tile_inline2100__tile_t_Right_2: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_26, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wgate_tile_inline2100__tile_t_2, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n3113:                 score_acc_inline2103__tile_3: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 2048), pl.Mem.Acc, pl.TileView(valid_shape=[x_rows_inline2097__ssa_v0_1, 32], compact=pl.CompactMode.normal)] = pl.tile.matmul(x_tile_inline2096__tile_Left_2, wgate_tile_inline2100__tile_t_Right_2)\n3114:                 kv_acc_inline2107__phi_v5_1, score_acc_inline2103__phi_v5_1 = pl.yield_(kv_acc_inline2107__tile_3, score_acc_inline2103__tile_3)\n3118:                 wkv_tile_inline2114__tile_t_Right_3: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_29, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wkv_tile_inline2114__tile_t_3, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n3119:                 kv_acc_inline2107__tile_4: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_5, pl.const(0, pl.INT64), 2048), pl.Mem.Acc] = pl.tile.matmul_acc(kv_acc_inline2107__phi_v5, x_tile_inline2096__tile_Left_3, wkv_tile_inline2114__tile_t_Right_3)\n3120:                 wgate_tile_inline2100__tile_t_3: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_mat_12, pl.const(0, pl.INT64), 32768), pl.Mem.Mat, pl.TileView(blayout=pl.TileLayout.row_major, slayout=pl.TileLayout.col_major)] = pl.tile.transpose_view(wgate_tile_inline2100__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n3121:                 wgate_tile_inline2100__tile_t_Right_3: pl.Tile[[512, 32], pl.BF16, pl.MemRef(mem_right_30, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.move(wgate_tile_inline2100__tile_t_3, target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n3122:                 score_acc_inline2103__tile_4: pl.Tile[[16, 32], pl.FP32, pl.MemRef(mem_acc_6, pl.const(0, pl.INT64), 2048), pl.Mem.Acc] = pl.tile.matmul_acc(score_acc_inline2103__phi_v5, x_tile_inline2096__tile_Left_3, wgate_tile_inline2100__tile_t_Right_3)\n3123:                 kv_acc_inline2107__phi_v5_1, score_acc_inline2103__phi_v5_1 = pl.yield_(kv_acc_inline2107__tile_4, score_acc_inline2103__tile_4)\n4266:                 if qr_proj_col0_inline1848__idx_v0 == 0:\n4267:                     col_acc_inline1847__tile_l0_init: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.create([64, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, attrs={\"pipeline_membership\": \"2:0\"})\n4268:                     for col_acc_inline1847__tile_l0_ko, (col_acc_inline1847__tile_l0_c,) in pl.range(0, 128, 128, init_values=(col_acc_inline1847__tile_l0_init,)):\n4272:                         col_acc_inline1847__tile_l0_b_1: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_12, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_chunk_inline1845__tile, col_acc_inline1847__tile_l0_ko + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:0\"})\n4273:                         col_acc_inline1847__tile_l0_c_acc: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c, col_acc_inline1847__tile_l0_a, col_acc_inline1847__tile_l0_b, col_acc_inline1847__tile_l0_ko == 0)\n4274:                         col_acc_inline1847__tile_l0_c_acc_1: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c_acc, col_acc_inline1847__tile_l0_a_1, col_acc_inline1847__tile_l0_b_1, col_acc_inline1847__tile_l0_ko + 64 == 0)\n4275:                         col_acc_inline1847__tile_1: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_l0_c_acc_1)\n4276:                     col_acc_inline1847__phi_v5: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_1)\n4277:                 else:\n4285:                         col_acc_inline1847__tile_2: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_l0_c_acc_3)\n4286:                     col_acc_inline1847__phi_v5: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_2)\n4287:                 if qr_proj_col0_inline1848__idx_v0 + 128 == 0:\n4288:                     col_acc_inline1847__tile_l0_init_1: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.create([64, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, attrs={\"pipeline_membership\": \"2:1\"})\n4289:                     for col_acc_inline1847__tile_l0_ko_2, (col_acc_inline1847__tile_l0_c_2,) in pl.range(0, 128, 128, init_values=(col_acc_inline1847__tile_l0_init_1,)):\n4293:                         col_acc_inline1847__tile_l0_b_5: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_24, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_chunk_inline1845__tile_1, col_acc_inline1847__tile_l0_ko_2 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:1\"})\n4294:                         col_acc_inline1847__tile_l0_c_acc_4: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c_2, col_acc_inline1847__tile_l0_a_4, col_acc_inline1847__tile_l0_b_4, col_acc_inline1847__tile_l0_ko_2 == 0)\n4295:                         col_acc_inline1847__tile_l0_c_acc_5: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c_acc_4, col_acc_inline1847__tile_l0_a_5, col_acc_inline1847__tile_l0_b_5, col_acc_inline1847__tile_l0_ko_2 + 64 == 0)\n4296:                         col_acc_inline1847__tile_3: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_l0_c_acc_5)\n4297:                     col_acc_inline1847__phi_v5_1: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_3)\n4298:                 else:\n4303:                         col_acc_inline1847__tile_l0_b_7: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_29, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_chunk_inline1845__tile_1, col_acc_inline1847__tile_l0_ko_3 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;2:1\"})\n4304:                         col_acc_inline1847__tile_l0_c_acc_6: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c_3, col_acc_inline1847__tile_l0_a_6, col_acc_inline1847__tile_l0_b_6)\n4305:                         col_acc_inline1847__tile_l0_c_acc_7: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.tile.matmul_acc(col_acc_inline1847__tile_l0_c_acc_6, col_acc_inline1847__tile_l0_a_7, col_acc_inline1847__tile_l0_b_7)\n4306:                         col_acc_inline1847__tile_4: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_l0_c_acc_7)\n4307:                     col_acc_inline1847__phi_v5_1: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__tile_4)\n4308:                 col_acc_inline1847__rv_v2: pl.Tile[[64, 512], pl.INT32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 131072), pl.Mem.Acc] = pl.yield_(col_acc_inline1847__phi_v5_1)\n4320:                 if tail_qr_col0_inline1852__idx_v0 == 0:\n4321:                     tail_acc_inline1801__tile_l0_init_storage: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"5:0\"})\n4322:                     tail_acc_inline1801__tile_l0_init: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(tail_acc_inline1801__tile_l0_init_storage, qproj_tail_rows_inline1851__ssa_v0, 512, attrs={\"pipeline_membership\": \"5:0\"})\n4323:                     for tail_acc_inline1801__tile_l0_ko, (tail_acc_inline1801__tile_l0_c,) in pl.range(0, 128, 128, init_values=(tail_acc_inline1801__tile_l0_init,)):\n4327:                         tail_acc_inline1801__tile_l0_b_1: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_43, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tail_inline1853__tile, tail_acc_inline1801__tile_l0_ko + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"3:1;5:0\"})\n4328:                         tail_acc_inline1801__tile_l0_c_acc: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c, tail_acc_inline1801__tile_l0_a, tail_acc_inline1801__tile_l0_b, tail_acc_inline1801__tile_l0_ko == 0)\n4329:                         tail_acc_inline1801__tile_l0_c_acc_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c_acc, tail_acc_inline1801__tile_l0_a_1, tail_acc_inline1801__tile_l0_b_1, tail_acc_inline1801__tile_l0_ko + 64 == 0)\n4330:                         tail_acc_inline1801__tile_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_l0_c_acc_1)\n4331:                     tail_acc_inline1801__phi_v5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_1)\n4332:                 else:\n4340:                         tail_acc_inline1801__tile_2: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(tail_acc_inline1801__tile_l0_c_acc_3)\n4341:                     tail_acc_inline1801__phi_v5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_2)\n4342:                 if tail_qr_col0_inline1852__idx_v0 + 128 == 0:\n4343:                     tail_acc_inline1801__tile_l0_init_storage_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 512], dtype=pl.INT32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"5:1\"})\n4344:                     tail_acc_inline1801__tile_l0_init_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(tail_acc_inline1801__tile_l0_init_storage_1, qproj_tail_rows_inline1851__ssa_v0, 512, attrs={\"pipeline_membership\": \"5:1\"})\n4345:                     for tail_acc_inline1801__tile_l0_ko_2, (tail_acc_inline1801__tile_l0_c_2,) in pl.range(0, 128, 128, init_values=(tail_acc_inline1801__tile_l0_init_1,)):\n4349:                         tail_acc_inline1801__tile_l0_b_5: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_55, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tail_inline1853__tile_1, tail_acc_inline1801__tile_l0_ko_2 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"3:1;5:1\"})\n4350:                         tail_acc_inline1801__tile_l0_c_acc_4: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c_2, tail_acc_inline1801__tile_l0_a_4, tail_acc_inline1801__tile_l0_b_4, tail_acc_inline1801__tile_l0_ko_2 == 0)\n4351:                         tail_acc_inline1801__tile_l0_c_acc_5: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c_acc_4, tail_acc_inline1801__tile_l0_a_5, tail_acc_inline1801__tile_l0_b_5, tail_acc_inline1801__tile_l0_ko_2 + 64 == 0)\n4352:                         tail_acc_inline1801__tile_3: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_l0_c_acc_5)\n4353:                     tail_acc_inline1801__phi_v5_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_3)\n4354:                 else:\n4359:                         tail_acc_inline1801__tile_l0_b_7: pl.Tile[[64, 512], pl.INT8, pl.MemRef(mem_right_60, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(wq_tail_inline1853__tile_1, tail_acc_inline1801__tile_l0_ko_3 + 64, 0, [64, 512], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"4:1;5:1\"})\n4360:                         tail_acc_inline1801__tile_l0_c_acc_6: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c_3, tail_acc_inline1801__tile_l0_a_6, tail_acc_inline1801__tile_l0_b_6)\n4361:                         tail_acc_inline1801__tile_l0_c_acc_7: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.tile.matmul_acc(tail_acc_inline1801__tile_l0_c_acc_6, tail_acc_inline1801__tile_l0_a_7, tail_acc_inline1801__tile_l0_b_7)\n4362:                         tail_acc_inline1801__tile_4: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(tail_acc_inline1801__tile_l0_c_acc_7)\n4363:                     tail_acc_inline1801__phi_v5_1: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc, pl.TileView(valid_shape=[qproj_tail_rows_inline1851__ssa_v0, 512], compact=pl.CompactMode.normal)] = pl.yield_(tail_acc_inline1801__tile_4)\n4364:                 tail_acc_inline1801__rv_v2: pl.Tile[[16, 512], pl.INT32, pl.MemRef(mem_acc_34, pl.const(0, pl.INT64), 65536), pl.Mem.Acc] = pl.yield_(tail_acc_inline1801__phi_v5_1)\n4418:             qh_a_max_inline2211__tile: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_8, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(t__tile_1, [1, 64])\n4419:             qh_amax_inline2278__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_3, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.maximum(qh_amax_inline2278__iter_v1, qh_a_max_inline2211__tile)\n4420:             qh_amax_inline2278__rv_v2: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_3, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.yield_(qh_amax_inline2278__tile_1)\n4483:                 if db_inline1815__idx_v0 == 0:\n4484:                     q_acc_inline1824__tile_l0_init_storage: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 128], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:0\"})\n4485:                     q_acc_inline1824__tile_l0_init: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(q_acc_inline1824__tile_l0_init_storage, qr_rows_inline1808__ssa_v0, 128, attrs={\"pipeline_membership\": \"2:0\"})\n4486:                     for q_acc_inline1824__tile_l0_ko, (q_acc_inline1824__tile_l0_c,) in pl.range(0, 256, 256, init_values=(q_acc_inline1824__tile_l0_init,)):\n4490:                         q_acc_inline1824__tile_l0_b_1: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_12, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(w_chunk_inline1827__tile, q_acc_inline1824__tile_l0_ko + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:0\"})\n4491:                         q_acc_inline1824__tile_l0_c_acc: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c, q_acc_inline1824__tile_l0_a, q_acc_inline1824__tile_l0_b, q_acc_inline1824__tile_l0_ko == 0)\n4492:                         q_acc_inline1824__tile_l0_c_acc_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c_acc, q_acc_inline1824__tile_l0_a_1, q_acc_inline1824__tile_l0_b_1, q_acc_inline1824__tile_l0_ko + 128 == 0)\n4493:                         q_acc_inline1824__tile_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_l0_c_acc_1)\n4494:                     q_acc_inline1824__phi_v5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_1)\n4495:                 else:\n4503:                         q_acc_inline1824__tile_2: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(q_acc_inline1824__tile_l0_c_acc_3)\n4504:                     q_acc_inline1824__phi_v5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_2)\n4505:                 if db_inline1815__idx_v0 + 1 == 0:\n4506:                     q_acc_inline1824__tile_l0_init_storage_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 128], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True, attrs={\"pipeline_membership\": \"2:1\"})\n4507:                     q_acc_inline1824__tile_l0_init_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(q_acc_inline1824__tile_l0_init_storage_1, qr_rows_inline1808__ssa_v0_1, 128, attrs={\"pipeline_membership\": \"2:1\"})\n4508:                     for q_acc_inline1824__tile_l0_ko_2, (q_acc_inline1824__tile_l0_c_2,) in pl.range(0, 256, 256, init_values=(q_acc_inline1824__tile_l0_init_1,)):\n4512:                         q_acc_inline1824__tile_l0_b_5: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_24, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(w_chunk_inline1827__tile_1, q_acc_inline1824__tile_l0_ko_2 + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1;2:1\"})\n4513:                         q_acc_inline1824__tile_l0_c_acc_4: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c_2, q_acc_inline1824__tile_l0_a_4, q_acc_inline1824__tile_l0_b_4, q_acc_inline1824__tile_l0_ko_2 == 0)\n4514:                         q_acc_inline1824__tile_l0_c_acc_5: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c_acc_4, q_acc_inline1824__tile_l0_a_5, q_acc_inline1824__tile_l0_b_5, q_acc_inline1824__tile_l0_ko_2 + 128 == 0)\n4515:                         q_acc_inline1824__tile_3: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_l0_c_acc_5)\n4516:                     q_acc_inline1824__phi_v5_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_3)\n4517:                 else:\n4522:                         q_acc_inline1824__tile_l0_b_7: pl.Tile[[128, 128], pl.BF16, pl.MemRef(mem_right_29, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(w_chunk_inline1827__tile_1, q_acc_inline1824__tile_l0_ko_3 + 128, 0, [128, 128], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"1:1;2:1\"})\n4523:                         q_acc_inline1824__tile_l0_c_acc_6: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c_3, q_acc_inline1824__tile_l0_a_6, q_acc_inline1824__tile_l0_b_6)\n4524:                         q_acc_inline1824__tile_l0_c_acc_7: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.tile.matmul_acc(q_acc_inline1824__tile_l0_c_acc_6, q_acc_inline1824__tile_l0_a_7, q_acc_inline1824__tile_l0_b_7)\n4525:                         q_acc_inline1824__tile_4: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(q_acc_inline1824__tile_l0_c_acc_7)\n4526:                     q_acc_inline1824__phi_v5_1: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc, pl.TileView(valid_shape=[qr_rows_inline1808__ssa_v0_1, 128], compact=pl.CompactMode.normal)] = pl.yield_(q_acc_inline1824__tile_4)\n4527:                 q_acc_inline1824__rv_v2: pl.Tile[[16, 128], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 8192), pl.Mem.Acc] = pl.yield_(q_acc_inline1824__phi_v5_1)\n4631:             qr_rms_row_sum_inline1821__tile_1: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_24, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.reshape(t__tile_4, [1, 8], attrs={\"pipeline_membership\": \"0:1\"})\n4632:             qr_sq_sum_inline1817__tile_2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_6, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.add(qr_sq_sum_inline1817__tile_1, qr_rms_row_sum_inline1821__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n4633:             gamma_rms_cast_inline1774__tile_1: pl.Tile[[256], pl.FP32, pl.MemRef(mem_vec_26, pl.const(0, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.cast(t__tile_1, target_type=pl.FP32, mode='round', attrs={\"pipeline_membership\": \"0:1\"})\n4639:             qr_g_row_max_inline1770__tile_1: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_30, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.reshape(t__tile_5, [1, 8], attrs={\"pipeline_membership\": \"0:1\"})\n4640:             qr_amax_g_inline1782__tile_2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_7, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.maximum(qr_amax_g_inline1782__tile_1, qr_g_row_max_inline1770__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n4641:             qr_amax_g_inline1782__rv_v2, qr_sq_sum_inline1817__rv_v2 = pl.yield_(qr_amax_g_inline1782__tile_2, qr_sq_sum_inline1817__tile_2)\n4868:                 rms_x_row_sum_inline81_inline1609__tile_1: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_14, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.reshape(t__tile_1, [1, 8], attrs={\"pipeline_membership\": \"0:1\"})\n4869:                 x_sq_sum_inline83_inline1612__tile_2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_3, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.add(x_sq_sum_inline83_inline1612__tile_1, rms_x_row_sum_inline81_inline1609__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n4870:                 x_sq_sum_inline83_inline1612__rv_v2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_3, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.yield_(x_sq_sum_inline83_inline1612__tile_2)\n4919:                 rms_x_row_sum_inline114_inline1584__ssa_v0_1: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_46, pl.const(0, pl.INT64), 32), pl.Mem.Vec, pl.TileView(valid_shape=[1, valid_rows_inline113_inline1601__ssa_v0])] = pl.tile.reshape(t__tmp_v82_1, [1, 8], attrs={\"pipeline_membership\": \"2:1\"})\n4920:                 x_sq_sum_inline104_inline1624__ssa_v3_1: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_37, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.tile.add(x_sq_sum_inline104_inline1624__ssa_v3, rms_x_row_sum_inline114_inline1584__ssa_v0_1, attrs={\"pipeline_membership\": \"2:1\"})\n4921:                 x_sq_sum_inline104_inline1624__rv_v2: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_37, pl.const(0, pl.INT64), 32), pl.Mem.Vec] = pl.yield_(x_sq_sum_inline104_inline1624__ssa_v3_1)\n5014:             kv_rms_rowsum_inline2053__tile: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_14, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.reshape(t__tile, [1, 16])\n5015:             partial_sq_inline2025__tile_1: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.add(partial_sq_inline2025__iter_v1, kv_rms_rowsum_inline2053__tile)\n5016:             partial_sq_inline2025__rv_v2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.yield_(partial_sq_inline2025__tile_1)\n5149:             kv_rms_rowsum_inline2165__tile_1: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_16, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.reshape(t__tile_1, [1, 16], attrs={\"pipeline_membership\": \"0:1\"})\n5150:             partial_sq_inline2155__tile_2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_7, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.tile.add(partial_sq_inline2155__tile_1, kv_rms_rowsum_inline2165__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n5151:             partial_sq_inline2155__rv_v2: pl.Tile[[1, 16], pl.FP32, pl.MemRef(mem_vec_7, pl.const(0, pl.INT64), 64), pl.Mem.Vec] = pl.yield_(partial_sq_inline2155__tile_2)\n5390:                         t__tile_8: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_35, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(alpha_inline2027__tile, li_inline2029__iter_v1)\n5391:                         li_inline2029__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_12, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.add(t__tile_8, beta_inline1999__tile)\n5392:                         t__tile_9: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_37, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(oi_inline2046__iter_v1, alpha_inline2027__tile)\n5393:                         t__tile_10: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_38, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(value_inline2050__phi_v6, beta_inline1999__tile)\n5394:                         oi_inline2046__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_13, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.add(t__tile_9, t__tile_10)\n5395:                         mi_inline2045__ssa_v3: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_30, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = mi_next_inline2059__tile\n5498:                         t__tile_8: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_35, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(alpha_inline2115__tile, li_inline2148__iter_v1)\n5499:                         li_inline2148__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_12, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.add(t__tile_8, beta_inline2170__tile)\n5500:                         t__tile_9: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_37, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(oi_inline2132__iter_v1, alpha_inline2115__tile)\n5501:                         t__tile_10: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_38, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.mul(value_inline2163__phi_v6, beta_inline2170__tile)\n5502:                         oi_inline2132__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_13, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = pl.tile.add(t__tile_9, t__tile_10)\n5503:                         mi_inline2145__ssa_v3: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_30, pl.const(0, pl.INT64), 256), pl.Mem.Vec] = mi_next_inline2126__tile\n5765:                 t__tile_1: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_13, pl.const(0, pl.INT64), 32768), pl.Mem.Vec, pl.TileView(valid_shape=[dq_rows_inline2466__ssa_v0, 512])] = pl.tile.row_expand_mul(dq_fp32_inline2459__tile_1, dq_scol_inline2462__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n5766:                 dq_acc_inline2464__tile_2: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_4, pl.const(0, pl.INT64), 32768), pl.Mem.Vec] = pl.tile.add(dq_acc_inline2464__tile_1, t__tile_1, attrs={\"pipeline_membership\": \"0:1\"})\n5767:                 dq_acc_inline2464__rv_v2: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_4, pl.const(0, pl.INT64), 32768), pl.Mem.Vec] = pl.yield_(dq_acc_inline2464__tile_2)\n5968:             if db_inline2297__idx_v0 == 0:\n5969:                 weights_acc_inline2217__tile_l0_init_storage: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(compact=pl.CompactMode.normal)] = pl.tile.create([16, 64], dtype=pl.FP32, target_memory=pl.Mem.Acc, compact=True)\n5970:                 weights_acc_inline2217__tile_l0_init: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.set_validshape(weights_acc_inline2217__tile_l0_init_storage, w_rows_inline2229__ssa_v0, 64)\n5971:                 for weights_acc_inline2217__tile_l0_ko, (weights_acc_inline2217__tile_l0_c,) in pl.range(0, 512, 512, init_values=(weights_acc_inline2217__tile_l0_init,)):\n5975:                     weights_acc_inline2217__tile_l0_b_1: pl.Tile[[256, 64], pl.BF16, pl.MemRef(mem_right_10, pl.const(0, pl.INT64), 32768), pl.Mem.Right] = pl.tile.extract(weights_proj_tile_inline2255__tile, weights_acc_inline2217__tile_l0_ko + 256, 0, [256, 64], target_memory=pl.Mem.Right, attrs={\"pipeline_membership\": \"0:1\"})\n5976:                     weights_acc_inline2217__tile_l0_c_acc: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(weights_acc_inline2217__tile_l0_c, weights_acc_inline2217__tile_l0_a, weights_acc_inline2217__tile_l0_b, weights_acc_inline2217__tile_l0_ko == 0)\n5977:                     weights_acc_inline2217__tile_l0_c_acc_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.tile.matmul_acc(weights_acc_inline2217__tile_l0_c_acc, weights_acc_inline2217__tile_l0_a_1, weights_acc_inline2217__tile_l0_b_1, weights_acc_inline2217__tile_l0_ko + 256 == 0)\n5978:                     weights_acc_inline2217__tile_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.yield_(weights_acc_inline2217__tile_l0_c_acc_1)\n5979:                 weights_acc_inline2217__phi_v5: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.yield_(weights_acc_inline2217__tile_1)\n5980:             else:\n5988:                     weights_acc_inline2217__tile_2: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.yield_(weights_acc_inline2217__tile_l0_c_acc_3)\n5989:                 weights_acc_inline2217__phi_v5: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 4096), pl.Mem.Acc, pl.TileView(valid_shape=[w_rows_inline2229__ssa_v0, 64], compact=pl.CompactMode.normal)] = pl.yield_(weights_acc_inline2217__tile_2)\n5990:             weights_acc_inline2217__rv_v2: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_acc_3, pl.const(0, pl.INT64), 4096), pl.Mem.Acc] = pl.yield_(weights_acc_inline2217__phi_v5)"
        }
      },
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "变化在 qk_pv 场景之外；当前图保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 354,
          "loops": 13,
          "allocations": 53,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 354,
          "loops": 13,
          "allocations": 53,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/34_after_MaterializeSemanticAliases.py",
          "line": 3946,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/34_after_MaterializeSemanticAliases.py",
          "line": 3583,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/34_after_MaterializeSemanticAliases.py",
          "line": 3789,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/34_after_MaterializeSemanticAliases.py",
          "line": 3951,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.35.MemoryReuse",
      "index": 35,
      "name": "MemoryReuse",
      "phase": "memory",
      "lens": "memory",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "满足约束的 buffer 共享",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "满足约束的 buffer 共享",
        "precondition": "MemRef 生命周期与空间约束可分析",
        "produces": "满足约束的 buffer 共享",
        "invalidates": "被合并的独立 buffer 身份",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 354,
          "loops": 13,
          "allocations": 53,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "memory.qk-pv",
        "scope.qk-pv",
        "kernel.aic",
        "region.aic.iter",
        "region.aic.guard",
        "region.aiv.iter",
        "region.aiv.guard"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "memory.qk-pv",
          "before": {
            "label": "qk_pv buffers · 分空间展开",
            "attributes": {
              "space": "Mat / Left / Right / Acc / Vec",
              "buffers": 53,
              "bytes": 944128
            }
          },
          "after": {
            "label": "qk_pv buffers · 复用关系已更新",
            "attributes": {
              "space": "Mat / Left / Right / Acc / Vec",
              "buffers": 12,
              "bytes": 361216,
              "reused": true
            }
          }
        },
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0",
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aic",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": true,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
                "line": 3612,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
                "line": 2774,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
                "line": 3622,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
                "line": 2784,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
                "line": 3828,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
                "line": 2965,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/33_after_InitMemRef.py",
                "line": 3838,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
                "line": 2975,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
          "line": 3083,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
          "line": 2761,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
          "line": 2951,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
          "line": 3088,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.36.AllocateMemoryAddr",
      "index": 36,
      "name": "AllocateMemoryAddr",
      "phase": "memory",
      "lens": "memory",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "每个 MemRef 的地址/偏移",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "每个 MemRef 的地址/偏移",
        "precondition": "复用后的 MemRef 集合稳定",
        "produces": "每个 MemRef 的地址/偏移",
        "invalidates": "符号地址未决状态",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "memory.qk-pv",
        "memory.pipe",
        "region.aic.iter",
        "region.aic.guard",
        "region.aiv.iter",
        "region.aiv.guard"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "memory.qk-pv",
          "before": {
            "label": "qk_pv buffers · 复用关系已更新"
          },
          "after": {
            "label": "qk_pv buffers · 空间内地址"
          }
        },
        {
          "op": "updateNode",
          "id": "memory.pipe",
          "before": {
            "label": "GM pipe buffer · symbolic",
            "attributes": {
              "space": "GM",
              "offset": null
            }
          },
          "after": {
            "label": "GM pipe buffer · codegen workspace",
            "attributes": {
              "space": "GM",
              "offset": null
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
                "line": 2774,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
                "line": 2774,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
                "line": 2784,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
                "line": 2784,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
                "line": 2965,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
                "line": 2965,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/35_after_MemoryReuse.py",
                "line": 2975,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
                "line": 2975,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
          "line": 3083,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
          "line": 2761,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
          "line": 2951,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
          "line": 3088,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.37.FoldNoOpReshape",
      "index": 37,
      "name": "FoldNoOpReshape",
      "phase": "memory",
      "lens": "dataflow",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "program-source-only",
      "summary": "整份程序 IR 有变化；qk_pv family 与提炼 DAG 保持不变。",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": {
        "before": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
          "text": "1486:         t__tile: pl.Tile[[1024], pl.FP32, pl.MemRef(mem_vec_4, pl.const(0, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.load(idx_wq_b_scale__ssa_v0, [o_base_inline2220__ssa_v1], [1024], [1024], target_memory=pl.Mem.Vec)\n1487:         wq_scale_inline2262__tile: pl.Tile[[1, 1024], pl.FP32, pl.MemRef(mem_vec_4, pl.const(0, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.reshape(t__tile, [1, 1024])\n1488:         for dq_t0_inline2203__idx_v0, (qr_proj_inline2268__iter_v1,) in pl.range(0, bs_inline2301__ssa_v0, 8, init_values=(qr_proj_inline2268__ssa_v0,)):\n2094:                 gamma_kv_cast_inline1948__tile: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_9, pl.const(32768, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(t__tile_4, target_type=pl.FP32, mode='round')\n2095:                 gamma_kv_chunk_inline1951__tile: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_9, pl.const(32768, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(gamma_kv_cast_inline1948__tile, [1, 64])\n2096:                 t__tile_6: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.row_expand_mul(kv_chunk_inline1941__tile_2, kv_inv_rms_t_inline1949__tile)\n2100:                 gamma_kv_cast_inline1948__tile_1: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16384, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(t__tile_5, target_type=pl.FP32, mode='round')\n2101:                 gamma_kv_chunk_inline1951__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16384, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(gamma_kv_cast_inline1948__tile_1, [1, 64])\n2102:                 t__tile_7: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.row_expand_mul(kv_chunk_inline1941__tile_3, kv_inv_rms_t_inline1949__tile)\n2109:             gamma_kv_cast_inline1948__tile_2: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(t__tile_8, target_type=pl.FP32, mode='round')\n2110:             gamma_kv_chunk_inline1951__tile_2: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(gamma_kv_cast_inline1948__tile_2, [1, 64])\n2111:             t__tile_9: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.row_expand_mul(kv_chunk_inline1941__tile_4, kv_inv_rms_t_inline1949__tile)\n2117:             gamma_rope_cast_inline1955__tile: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(t__tile_10, target_type=pl.FP32, mode='round')\n2118:             gamma_rope_inline1957__tile: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(gamma_rope_cast_inline1955__tile, [1, 64])\n2119:             kv_rope_chunk_inline1959__tile: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.load(kv_fp32_inline1920__rv_v7, [tg_inline1915__ssa_v0, 448], [16, 64], [16, 64], target_memory=pl.Mem.Vec)\n2164:                 gamma_kv_cast_tail_inline1905__ssa_v0: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_9, pl.const(32768, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(gamma_kv_input_tail_inline1960__ssa_v0, target_type=pl.FP32, mode='round')\n2165:                 gamma_kv_chunk_tail_inline1919__ssa_v0: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_9, pl.const(32768, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(gamma_kv_cast_tail_inline1905__ssa_v0, [1, 64])\n2166:                 t__tmp_v169: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline1931__ssa_v0, 64])] = pl.tile.row_expand_mul(kv_chunk_tail_inline1939__ssa_v1, kv_inv_rms_t_tail_inline1947__ssa_v0)\n2171:                 gamma_kv_cast_tail_inline1905__ssa_v0_1: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16384, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(gamma_kv_input_tail_inline1960__ssa_v0_1, target_type=pl.FP32, mode='round')\n2172:                 gamma_kv_chunk_tail_inline1919__ssa_v0_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16384, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(gamma_kv_cast_tail_inline1905__ssa_v0_1, [1, 64])\n2173:                 t__tmp_v169_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline1931__ssa_v0, 64])] = pl.tile.row_expand_mul(kv_chunk_tail_inline1939__ssa_v1_1, kv_inv_rms_t_tail_inline1947__ssa_v0)\n2180:             gamma_kv_cast_tail_inline1905__ssa_v0_2: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(gamma_kv_input_tail_inline1960__ssa_v0_2, target_type=pl.FP32, mode='round')\n2181:             gamma_kv_chunk_tail_inline1919__ssa_v0_2: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(gamma_kv_cast_tail_inline1905__ssa_v0_2, [1, 64])\n2182:             t__tmp_v169_2: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline1931__ssa_v0, 64])] = pl.tile.row_expand_mul(kv_chunk_tail_inline1939__ssa_v1_2, kv_inv_rms_t_tail_inline1947__ssa_v0)\n2188:             gamma_rope_cast_tail_inline1900__ssa_v0: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(gamma_rope_input_tail_inline1901__ssa_v0, target_type=pl.FP32, mode='round')\n2189:             gamma_rope_tail_inline1899__ssa_v0: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(gamma_rope_cast_tail_inline1900__ssa_v0, [1, 64])\n2190:             kv_rope_chunk_tail_inline1907__ssa_v0: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline1931__ssa_v0, 64])] = pl.tile.load(kv_fp32_inline1920__rv_v7, [tg_inline1915__ssa_v0, 448], [16, 64], [valid_rows_inline1931__ssa_v0, 64], target_memory=pl.Mem.Vec)\n3127:                     t__tile_1: pl.Tile[[512], pl.FP32, pl.MemRef(mem_vec_39, pl.const(68096, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.load(wq_b_scale__ssa_v0, [h0_inline1800__ssa_v0_1], [512], [512], target_memory=pl.Mem.Vec)\n3128:                     q_head_scale_inline1843__tile: pl.Tile[[1, 512], pl.FP32, pl.MemRef(mem_vec_18, pl.const(34816, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.reshape(t__tile, [1, 512])\n3129:                     q_head_acc_fp32_inline1866__tile: pl.Tile[[8, 512], pl.FP32, pl.MemRef(mem_vec_11, pl.const(2048, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.cast(q_head_acc_inline1865__tile, target_type=pl.FP32, mode='none')\n3160:                     q_flat_inline1856__tile_1: pl.Tensor[[t_dim_inline1813__ssa_v0, 32768], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)] = pl.tile.store(q_rope_bf16_inline1833__tile, [out_tg_inline1826__ssa_v3, h0_inline1800__ssa_v0 + 448], q_flat_inline1856__tile)\n3161:                     q_head_scale_inline1843__tile_1: pl.Tile[[1, 512], pl.FP32, pl.MemRef(mem_vec_39, pl.const(68096, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.reshape(t__tile_1, [1, 512])\n3162:                     q_head_acc_fp32_inline1866__tile_1: pl.Tile[[8, 512], pl.FP32, pl.MemRef(mem_vec_13, pl.const(18432, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.cast(q_head_acc_inline1865__tile_1, target_type=pl.FP32, mode='none')\n3228:                     q_head_scale_input_tail_inline1840__ssa_v0: pl.Tile[[512], pl.FP32, pl.MemRef(mem_vec_18, pl.const(34816, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.load(wq_b_scale__ssa_v0, [h0_tail_inline1881__ssa_v0], [512], [512], target_memory=pl.Mem.Vec)\n3229:                     q_head_scale_tail_inline1816__ssa_v0: pl.Tile[[1, 512], pl.FP32, pl.MemRef(mem_vec_18, pl.const(34816, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.reshape(q_head_scale_input_tail_inline1840__ssa_v0, [1, 512])\n3230:                     q_head_acc_fp32_tail_inline1755__ssa_v0: pl.Tile[[8, 512], pl.FP32, pl.MemRef(mem_vec_13, pl.const(18432, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.cast(q_head_acc_tail_inline1839__ssa_v0, target_type=pl.FP32, mode='none')\n3575:             gamma_rms_cast_inline1774__tile: pl.Tile[[256], pl.FP32, pl.MemRef(mem_vec_12, pl.const(8704, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.cast(t__tile, target_type=pl.FP32, mode='round')\n3576:             gamma_rms_chunk_inline1772__tile: pl.Tile[[1, 256], pl.FP32, pl.MemRef(mem_vec_12, pl.const(8704, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.reshape(gamma_rms_cast_inline1774__tile, [1, 256])\n3577:             qr_g_inline1786__tile: pl.Tile[[8, 256], pl.FP32, pl.MemRef(mem_vec_8, pl.const(41600, pl.INT64), 8192), pl.Mem.Vec] = pl.tile.col_expand_mul(qr_rms_chunk_inline1781__tile, gamma_rms_chunk_inline1772__tile)\n3588:             gamma_rms_cast_inline1774__tile_1: pl.Tile[[256], pl.FP32, pl.MemRef(mem_vec_22, pl.const(25120, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.cast(t__tile_1, target_type=pl.FP32, mode='round')\n3589:             gamma_rms_chunk_inline1772__tile_1: pl.Tile[[1, 256], pl.FP32, pl.MemRef(mem_vec_22, pl.const(25120, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.reshape(gamma_rms_cast_inline1774__tile_1, [1, 256])\n3590:             qr_g_inline1786__tile_1: pl.Tile[[8, 256], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 8192), pl.Mem.Vec] = pl.tile.col_expand_mul(qr_rms_chunk_inline1781__tile_1, gamma_rms_chunk_inline1772__tile_1)\n3621:             gamma_q_cast_inline1776__tile: pl.Tile[[256], pl.FP32, pl.MemRef(mem_vec_12, pl.const(8704, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.cast(t__tile_10, target_type=pl.FP32, mode='round')\n3622:             gamma_q_chunk_inline1794__tile: pl.Tile[[1, 256], pl.FP32, pl.MemRef(mem_vec_12, pl.const(8704, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.reshape(gamma_q_cast_inline1776__tile, [1, 256])\n3623:             t__tile_12: pl.Tile[[8, 256], pl.FP32, pl.MemRef(mem_vec_8, pl.const(41600, pl.INT64), 8192), pl.Mem.Vec] = pl.tile.row_expand_mul(qr_chunk_inline1780__tile, qr_inv_rms_t_inline1802__tile)\n3637:             gamma_q_cast_inline1776__tile_1: pl.Tile[[256], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16896, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.cast(t__tile_11, target_type=pl.FP32, mode='round')\n3638:             gamma_q_chunk_inline1794__tile_1: pl.Tile[[1, 256], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16896, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.reshape(gamma_q_cast_inline1776__tile_1, [1, 256])\n3639:             t__tile_13: pl.Tile[[8, 256], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 8192), pl.Mem.Vec] = pl.tile.row_expand_mul(qr_chunk_inline1780__tile_1, qr_inv_rms_t_inline1802__tile)\n3767:                 apply_x_chunk_inline78_inline1620__tile: pl.Tile[[8, 128], pl.FP32, pl.MemRef(mem_vec_6, pl.const(10528, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.cast(apply_x_input_inline94_inline1613__tile, target_type=pl.FP32, mode='round')\n3768:                 t__tile_4: pl.Tile[[1, 128], pl.BF16, pl.MemRef(mem_vec_39, pl.const(8480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(norm_w_input_inline77_inline1617__tile, [1, 128])\n3769:                 norm_w_chunk_inline92_inline1604__tile: pl.Tile[[1, 128], pl.FP32, pl.MemRef(mem_vec_11, pl.const(0, pl.INT64), 512), pl.Mem.Vec] = pl.tile.cast(t__tile_4, target_type=pl.FP32, mode='round')\n3774:                 apply_x_chunk_inline78_inline1620__tile_1: pl.Tile[[8, 128], pl.FP32, pl.MemRef(mem_vec_8, pl.const(14624, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.cast(apply_x_input_inline94_inline1613__tile_1, target_type=pl.FP32, mode='round')\n3775:                 t__tile_6: pl.Tile[[1, 128], pl.BF16, pl.MemRef(mem_vec_24, pl.const(8224, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(norm_w_input_inline77_inline1617__tile_1, [1, 128])\n3776:                 norm_w_chunk_inline92_inline1604__tile_1: pl.Tile[[1, 128], pl.FP32, pl.MemRef(mem_vec_13, pl.const(4096, pl.INT64), 512), pl.Mem.Vec] = pl.tile.cast(t__tile_6, target_type=pl.FP32, mode='round')\n3818:                 apply_x_chunk_inline98_inline1599__ssa_v0: pl.Tile[[8, 128], pl.FP32, pl.MemRef(mem_vec_6, pl.const(10528, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline113_inline1601__ssa_v0, 128])] = pl.tile.cast(apply_x_input_inline99_inline1616__ssa_v0, target_type=pl.FP32, mode='round')\n3819:                 t__tmp_v86: pl.Tile[[1, 128], pl.BF16, pl.MemRef(mem_vec_39, pl.const(8480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(norm_w_input_inline96_inline1588__ssa_v0, [1, 128])\n3820:                 norm_w_chunk_inline102_inline1581__ssa_v0: pl.Tile[[1, 128], pl.FP32, pl.MemRef(mem_vec_11, pl.const(0, pl.INT64), 512), pl.Mem.Vec] = pl.tile.cast(t__tmp_v86, target_type=pl.FP32, mode='round')\n3826:                 apply_x_chunk_inline98_inline1599__ssa_v0_1: pl.Tile[[8, 128], pl.FP32, pl.MemRef(mem_vec_8, pl.const(14624, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline113_inline1601__ssa_v0, 128])] = pl.tile.cast(apply_x_input_inline99_inline1616__ssa_v0_1, target_type=pl.FP32, mode='round')\n3827:                 t__tmp_v86_1: pl.Tile[[1, 128], pl.BF16, pl.MemRef(mem_vec_24, pl.const(8224, pl.INT64), 256), pl.Mem.Vec] = pl.tile.reshape(norm_w_input_inline96_inline1588__ssa_v0_1, [1, 128])\n3828:                 norm_w_chunk_inline102_inline1581__ssa_v0_1: pl.Tile[[1, 128], pl.FP32, pl.MemRef(mem_vec_13, pl.const(4096, pl.INT64), 512), pl.Mem.Vec] = pl.tile.cast(t__tmp_v86_1, target_type=pl.FP32, mode='round')\n4288:         t__tile: pl.Tile[[8], pl.FP32, pl.MemRef(mem_vec_7, pl.const(288, pl.INT64), 32), pl.Mem.Vec] = pl.tile.load(hc_attn_base__ssa_v0, [0], [8], [8], target_memory=pl.Mem.Vec)\n4289:         pre_base_inline1470__tile: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_7, pl.const(288, pl.INT64), 32), pl.Mem.Vec] = pl.tile.reshape(t__tile, [1, 8])\n4290:         t__tile_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_8, pl.const(320, pl.INT64), 256), pl.Mem.Vec] = pl.tile.load(mixes_raw_inline1505__ssa_v1, [t0_inline1476__ssa_v2, 0], [8, 8], [8, 8], target_memory=pl.Mem.Vec)\n4301:         t__tile_7: pl.Tile[[8], pl.FP32, pl.MemRef(mem_vec_7, pl.const(288, pl.INT64), 32), pl.Mem.Vec] = pl.tile.load(hc_attn_base__ssa_v0, [4], [8], [8], target_memory=pl.Mem.Vec)\n4302:         post_base_inline1472__tile: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_7, pl.const(288, pl.INT64), 32), pl.Mem.Vec] = pl.tile.reshape(t__tile_7, [1, 8])\n4303:         t__tile_8: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_8, pl.const(320, pl.INT64), 256), pl.Mem.Vec] = pl.tile.load(mixes_raw_inline1505__ssa_v1, [t0_inline1476__ssa_v2, 4], [8, 8], [8, 8], target_memory=pl.Mem.Vec)\n4475:             t__tile_2: pl.Tile[[512], pl.FP32, pl.MemRef(mem_vec_5, pl.const(32768, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.load(wo_b_scale__ssa_v0, [dq_n0_inline2545__ssa_v0], [512], [512], target_memory=pl.Mem.Vec)\n4476:             dq_wscale_inline2458__tile: pl.Tile[[1, 512], pl.FP32, pl.MemRef(mem_vec_5, pl.const(32768, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.reshape(t__tile_2, [1, 512])\n4477:             t__tile_3: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_4, pl.const(0, pl.INT64), 32768), pl.Mem.Vec] = pl.tile.col_expand_mul(dq_acc_inline2464__rv_v2, dq_wscale_inline2458__tile)"
        },
        "after": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/37_after_FoldNoOpReshape.py",
          "text": "1486:         t__tile: pl.Tile[[1024], pl.FP32, pl.MemRef(mem_vec_4, pl.const(0, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.load(idx_wq_b_scale__ssa_v0, [o_base_inline2220__ssa_v1], [1024], [1024], target_memory=pl.Mem.Vec)\n1487:         wq_scale_inline2262__tile: pl.Tile[[1, 1024], pl.FP32, pl.MemRef(mem_vec_4, pl.const(0, pl.INT64), 4096), pl.Mem.Vec] = t__tile\n1488:         for dq_t0_inline2203__idx_v0, (qr_proj_inline2268__iter_v1,) in pl.range(0, bs_inline2301__ssa_v0, 8, init_values=(qr_proj_inline2268__ssa_v0,)):\n2094:                 gamma_kv_cast_inline1948__tile: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_9, pl.const(32768, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(t__tile_4, target_type=pl.FP32, mode='round')\n2095:                 gamma_kv_chunk_inline1951__tile: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_9, pl.const(32768, pl.INT64), 256), pl.Mem.Vec] = gamma_kv_cast_inline1948__tile\n2096:                 t__tile_6: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.row_expand_mul(kv_chunk_inline1941__tile_2, kv_inv_rms_t_inline1949__tile)\n2100:                 gamma_kv_cast_inline1948__tile_1: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16384, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(t__tile_5, target_type=pl.FP32, mode='round')\n2101:                 gamma_kv_chunk_inline1951__tile_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16384, pl.INT64), 256), pl.Mem.Vec] = gamma_kv_cast_inline1948__tile_1\n2102:                 t__tile_7: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.row_expand_mul(kv_chunk_inline1941__tile_3, kv_inv_rms_t_inline1949__tile)\n2109:             gamma_kv_cast_inline1948__tile_2: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(t__tile_8, target_type=pl.FP32, mode='round')\n2110:             gamma_kv_chunk_inline1951__tile_2: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = gamma_kv_cast_inline1948__tile_2\n2111:             t__tile_9: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.row_expand_mul(kv_chunk_inline1941__tile_4, kv_inv_rms_t_inline1949__tile)\n2117:             gamma_rope_cast_inline1955__tile: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(t__tile_10, target_type=pl.FP32, mode='round')\n2118:             gamma_rope_inline1957__tile: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = gamma_rope_cast_inline1955__tile\n2119:             kv_rope_chunk_inline1959__tile: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.load(kv_fp32_inline1920__rv_v7, [tg_inline1915__ssa_v0, 448], [16, 64], [16, 64], target_memory=pl.Mem.Vec)\n2164:                 gamma_kv_cast_tail_inline1905__ssa_v0: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_9, pl.const(32768, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(gamma_kv_input_tail_inline1960__ssa_v0, target_type=pl.FP32, mode='round')\n2165:                 gamma_kv_chunk_tail_inline1919__ssa_v0: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_9, pl.const(32768, pl.INT64), 256), pl.Mem.Vec] = gamma_kv_cast_tail_inline1905__ssa_v0\n2166:                 t__tmp_v169: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline1931__ssa_v0, 64])] = pl.tile.row_expand_mul(kv_chunk_tail_inline1939__ssa_v1, kv_inv_rms_t_tail_inline1947__ssa_v0)\n2171:                 gamma_kv_cast_tail_inline1905__ssa_v0_1: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16384, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(gamma_kv_input_tail_inline1960__ssa_v0_1, target_type=pl.FP32, mode='round')\n2172:                 gamma_kv_chunk_tail_inline1919__ssa_v0_1: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16384, pl.INT64), 256), pl.Mem.Vec] = gamma_kv_cast_tail_inline1905__ssa_v0_1\n2173:                 t__tmp_v169_1: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline1931__ssa_v0, 64])] = pl.tile.row_expand_mul(kv_chunk_tail_inline1939__ssa_v1_1, kv_inv_rms_t_tail_inline1947__ssa_v0)\n2180:             gamma_kv_cast_tail_inline1905__ssa_v0_2: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(gamma_kv_input_tail_inline1960__ssa_v0_2, target_type=pl.FP32, mode='round')\n2181:             gamma_kv_chunk_tail_inline1919__ssa_v0_2: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = gamma_kv_cast_tail_inline1905__ssa_v0_2\n2182:             t__tmp_v169_2: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline1931__ssa_v0, 64])] = pl.tile.row_expand_mul(kv_chunk_tail_inline1939__ssa_v1_2, kv_inv_rms_t_tail_inline1947__ssa_v0)\n2188:             gamma_rope_cast_tail_inline1900__ssa_v0: pl.Tile[[64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = pl.tile.cast(gamma_rope_input_tail_inline1901__ssa_v0, target_type=pl.FP32, mode='round')\n2189:             gamma_rope_tail_inline1899__ssa_v0: pl.Tile[[1, 64], pl.FP32, pl.MemRef(mem_vec_14, pl.const(20480, pl.INT64), 256), pl.Mem.Vec] = gamma_rope_cast_tail_inline1900__ssa_v0\n2190:             kv_rope_chunk_tail_inline1907__ssa_v0: pl.Tile[[16, 64], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline1931__ssa_v0, 64])] = pl.tile.load(kv_fp32_inline1920__rv_v7, [tg_inline1915__ssa_v0, 448], [16, 64], [valid_rows_inline1931__ssa_v0, 64], target_memory=pl.Mem.Vec)\n3127:                     t__tile_1: pl.Tile[[512], pl.FP32, pl.MemRef(mem_vec_39, pl.const(68096, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.load(wq_b_scale__ssa_v0, [h0_inline1800__ssa_v0_1], [512], [512], target_memory=pl.Mem.Vec)\n3128:                     q_head_scale_inline1843__tile: pl.Tile[[1, 512], pl.FP32, pl.MemRef(mem_vec_18, pl.const(34816, pl.INT64), 2048), pl.Mem.Vec] = t__tile\n3129:                     q_head_acc_fp32_inline1866__tile: pl.Tile[[8, 512], pl.FP32, pl.MemRef(mem_vec_11, pl.const(2048, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.cast(q_head_acc_inline1865__tile, target_type=pl.FP32, mode='none')\n3160:                     q_flat_inline1856__tile_1: pl.Tensor[[t_dim_inline1813__ssa_v0, 32768], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)] = pl.tile.store(q_rope_bf16_inline1833__tile, [out_tg_inline1826__ssa_v3, h0_inline1800__ssa_v0 + 448], q_flat_inline1856__tile)\n3161:                     q_head_scale_inline1843__tile_1: pl.Tile[[1, 512], pl.FP32, pl.MemRef(mem_vec_39, pl.const(68096, pl.INT64), 2048), pl.Mem.Vec] = t__tile_1\n3162:                     q_head_acc_fp32_inline1866__tile_1: pl.Tile[[8, 512], pl.FP32, pl.MemRef(mem_vec_13, pl.const(18432, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.cast(q_head_acc_inline1865__tile_1, target_type=pl.FP32, mode='none')\n3228:                     q_head_scale_input_tail_inline1840__ssa_v0: pl.Tile[[512], pl.FP32, pl.MemRef(mem_vec_18, pl.const(34816, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.load(wq_b_scale__ssa_v0, [h0_tail_inline1881__ssa_v0], [512], [512], target_memory=pl.Mem.Vec)\n3229:                     q_head_scale_tail_inline1816__ssa_v0: pl.Tile[[1, 512], pl.FP32, pl.MemRef(mem_vec_18, pl.const(34816, pl.INT64), 2048), pl.Mem.Vec] = q_head_scale_input_tail_inline1840__ssa_v0\n3230:                     q_head_acc_fp32_tail_inline1755__ssa_v0: pl.Tile[[8, 512], pl.FP32, pl.MemRef(mem_vec_13, pl.const(18432, pl.INT64), 16384), pl.Mem.Vec] = pl.tile.cast(q_head_acc_tail_inline1839__ssa_v0, target_type=pl.FP32, mode='none')\n3575:             gamma_rms_cast_inline1774__tile: pl.Tile[[256], pl.FP32, pl.MemRef(mem_vec_12, pl.const(8704, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.cast(t__tile, target_type=pl.FP32, mode='round')\n3576:             gamma_rms_chunk_inline1772__tile: pl.Tile[[1, 256], pl.FP32, pl.MemRef(mem_vec_12, pl.const(8704, pl.INT64), 1024), pl.Mem.Vec] = gamma_rms_cast_inline1774__tile\n3577:             qr_g_inline1786__tile: pl.Tile[[8, 256], pl.FP32, pl.MemRef(mem_vec_8, pl.const(41600, pl.INT64), 8192), pl.Mem.Vec] = pl.tile.col_expand_mul(qr_rms_chunk_inline1781__tile, gamma_rms_chunk_inline1772__tile)\n3588:             gamma_rms_cast_inline1774__tile_1: pl.Tile[[256], pl.FP32, pl.MemRef(mem_vec_22, pl.const(25120, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.cast(t__tile_1, target_type=pl.FP32, mode='round')\n3589:             gamma_rms_chunk_inline1772__tile_1: pl.Tile[[1, 256], pl.FP32, pl.MemRef(mem_vec_22, pl.const(25120, pl.INT64), 1024), pl.Mem.Vec] = gamma_rms_cast_inline1774__tile_1\n3590:             qr_g_inline1786__tile_1: pl.Tile[[8, 256], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 8192), pl.Mem.Vec] = pl.tile.col_expand_mul(qr_rms_chunk_inline1781__tile_1, gamma_rms_chunk_inline1772__tile_1)\n3621:             gamma_q_cast_inline1776__tile: pl.Tile[[256], pl.FP32, pl.MemRef(mem_vec_12, pl.const(8704, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.cast(t__tile_10, target_type=pl.FP32, mode='round')\n3622:             gamma_q_chunk_inline1794__tile: pl.Tile[[1, 256], pl.FP32, pl.MemRef(mem_vec_12, pl.const(8704, pl.INT64), 1024), pl.Mem.Vec] = gamma_q_cast_inline1776__tile\n3623:             t__tile_12: pl.Tile[[8, 256], pl.FP32, pl.MemRef(mem_vec_8, pl.const(41600, pl.INT64), 8192), pl.Mem.Vec] = pl.tile.row_expand_mul(qr_chunk_inline1780__tile, qr_inv_rms_t_inline1802__tile)\n3637:             gamma_q_cast_inline1776__tile_1: pl.Tile[[256], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16896, pl.INT64), 1024), pl.Mem.Vec] = pl.tile.cast(t__tile_11, target_type=pl.FP32, mode='round')\n3638:             gamma_q_chunk_inline1794__tile_1: pl.Tile[[1, 256], pl.FP32, pl.MemRef(mem_vec_13, pl.const(16896, pl.INT64), 1024), pl.Mem.Vec] = gamma_q_cast_inline1776__tile_1\n3639:             t__tile_13: pl.Tile[[8, 256], pl.FP32, pl.MemRef(mem_vec_10, pl.const(0, pl.INT64), 8192), pl.Mem.Vec] = pl.tile.row_expand_mul(qr_chunk_inline1780__tile_1, qr_inv_rms_t_inline1802__tile)\n3767:                 apply_x_chunk_inline78_inline1620__tile: pl.Tile[[8, 128], pl.FP32, pl.MemRef(mem_vec_6, pl.const(10528, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.cast(apply_x_input_inline94_inline1613__tile, target_type=pl.FP32, mode='round')\n3768:                 t__tile_4: pl.Tile[[1, 128], pl.BF16, pl.MemRef(mem_vec_39, pl.const(8480, pl.INT64), 256), pl.Mem.Vec] = norm_w_input_inline77_inline1617__tile\n3769:                 norm_w_chunk_inline92_inline1604__tile: pl.Tile[[1, 128], pl.FP32, pl.MemRef(mem_vec_11, pl.const(0, pl.INT64), 512), pl.Mem.Vec] = pl.tile.cast(t__tile_4, target_type=pl.FP32, mode='round')\n3774:                 apply_x_chunk_inline78_inline1620__tile_1: pl.Tile[[8, 128], pl.FP32, pl.MemRef(mem_vec_8, pl.const(14624, pl.INT64), 4096), pl.Mem.Vec] = pl.tile.cast(apply_x_input_inline94_inline1613__tile_1, target_type=pl.FP32, mode='round')\n3775:                 t__tile_6: pl.Tile[[1, 128], pl.BF16, pl.MemRef(mem_vec_24, pl.const(8224, pl.INT64), 256), pl.Mem.Vec] = norm_w_input_inline77_inline1617__tile_1\n3776:                 norm_w_chunk_inline92_inline1604__tile_1: pl.Tile[[1, 128], pl.FP32, pl.MemRef(mem_vec_13, pl.const(4096, pl.INT64), 512), pl.Mem.Vec] = pl.tile.cast(t__tile_6, target_type=pl.FP32, mode='round')\n3818:                 apply_x_chunk_inline98_inline1599__ssa_v0: pl.Tile[[8, 128], pl.FP32, pl.MemRef(mem_vec_6, pl.const(10528, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline113_inline1601__ssa_v0, 128])] = pl.tile.cast(apply_x_input_inline99_inline1616__ssa_v0, target_type=pl.FP32, mode='round')\n3819:                 t__tmp_v86: pl.Tile[[1, 128], pl.BF16, pl.MemRef(mem_vec_39, pl.const(8480, pl.INT64), 256), pl.Mem.Vec] = norm_w_input_inline96_inline1588__ssa_v0\n3820:                 norm_w_chunk_inline102_inline1581__ssa_v0: pl.Tile[[1, 128], pl.FP32, pl.MemRef(mem_vec_11, pl.const(0, pl.INT64), 512), pl.Mem.Vec] = pl.tile.cast(t__tmp_v86, target_type=pl.FP32, mode='round')\n3826:                 apply_x_chunk_inline98_inline1599__ssa_v0_1: pl.Tile[[8, 128], pl.FP32, pl.MemRef(mem_vec_8, pl.const(14624, pl.INT64), 4096), pl.Mem.Vec, pl.TileView(valid_shape=[valid_rows_inline113_inline1601__ssa_v0, 128])] = pl.tile.cast(apply_x_input_inline99_inline1616__ssa_v0_1, target_type=pl.FP32, mode='round')\n3827:                 t__tmp_v86_1: pl.Tile[[1, 128], pl.BF16, pl.MemRef(mem_vec_24, pl.const(8224, pl.INT64), 256), pl.Mem.Vec] = norm_w_input_inline96_inline1588__ssa_v0_1\n3828:                 norm_w_chunk_inline102_inline1581__ssa_v0_1: pl.Tile[[1, 128], pl.FP32, pl.MemRef(mem_vec_13, pl.const(4096, pl.INT64), 512), pl.Mem.Vec] = pl.tile.cast(t__tmp_v86_1, target_type=pl.FP32, mode='round')\n4288:         t__tile: pl.Tile[[8], pl.FP32, pl.MemRef(mem_vec_7, pl.const(288, pl.INT64), 32), pl.Mem.Vec] = pl.tile.load(hc_attn_base__ssa_v0, [0], [8], [8], target_memory=pl.Mem.Vec)\n4289:         pre_base_inline1470__tile: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_7, pl.const(288, pl.INT64), 32), pl.Mem.Vec] = t__tile\n4290:         t__tile_1: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_8, pl.const(320, pl.INT64), 256), pl.Mem.Vec] = pl.tile.load(mixes_raw_inline1505__ssa_v1, [t0_inline1476__ssa_v2, 0], [8, 8], [8, 8], target_memory=pl.Mem.Vec)\n4301:         t__tile_7: pl.Tile[[8], pl.FP32, pl.MemRef(mem_vec_7, pl.const(288, pl.INT64), 32), pl.Mem.Vec] = pl.tile.load(hc_attn_base__ssa_v0, [4], [8], [8], target_memory=pl.Mem.Vec)\n4302:         post_base_inline1472__tile: pl.Tile[[1, 8], pl.FP32, pl.MemRef(mem_vec_7, pl.const(288, pl.INT64), 32), pl.Mem.Vec] = t__tile_7\n4303:         t__tile_8: pl.Tile[[8, 8], pl.FP32, pl.MemRef(mem_vec_8, pl.const(320, pl.INT64), 256), pl.Mem.Vec] = pl.tile.load(mixes_raw_inline1505__ssa_v1, [t0_inline1476__ssa_v2, 4], [8, 8], [8, 8], target_memory=pl.Mem.Vec)\n4475:             t__tile_2: pl.Tile[[512], pl.FP32, pl.MemRef(mem_vec_5, pl.const(32768, pl.INT64), 2048), pl.Mem.Vec] = pl.tile.load(wo_b_scale__ssa_v0, [dq_n0_inline2545__ssa_v0], [512], [512], target_memory=pl.Mem.Vec)\n4476:             dq_wscale_inline2458__tile: pl.Tile[[1, 512], pl.FP32, pl.MemRef(mem_vec_5, pl.const(32768, pl.INT64), 2048), pl.Mem.Vec] = t__tile_2\n4477:             t__tile_3: pl.Tile[[16, 512], pl.FP32, pl.MemRef(mem_vec_4, pl.const(0, pl.INT64), 32768), pl.Mem.Vec] = pl.tile.col_expand_mul(dq_acc_inline2464__rv_v2, dq_wscale_inline2458__tile)"
        }
      },
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "变化在 qk_pv 场景之外；当前图保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/37_after_FoldNoOpReshape.py",
          "line": 3083,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/37_after_FoldNoOpReshape.py",
          "line": 2761,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/37_after_FoldNoOpReshape.py",
          "line": 2951,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/37_after_FoldNoOpReshape.py",
          "line": 3088,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.38.FuseCreateAssembleToSlice",
      "index": 38,
      "name": "FuseCreateAssembleToSlice",
      "phase": "memory",
      "lens": "dataflow",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/38_after_FuseCreateAssembleToSlice.py",
          "line": 3083,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/38_after_FuseCreateAssembleToSlice.py",
          "line": 2761,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/38_after_FuseCreateAssembleToSlice.py",
          "line": 2951,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/38_after_FuseCreateAssembleToSlice.py",
          "line": 3088,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.39.DeriveCallDirections",
      "index": 39,
      "name": "DeriveCallDirections",
      "phase": "task",
      "lens": "task",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "qk_pv 源 IR 发生可观测改写",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "qk_pv 源 IR 发生可观测改写",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "qk_pv 源 IR 发生可观测改写",
        "invalidates": "被替换的局部 IR 形态",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "scope.qk-pv",
        "region.aic.iter",
        "region.aic.guard",
        "region.aiv.iter",
        "region.aiv.guard"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0",
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": true,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
                "line": 2774,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
                "line": 2774,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
                "line": 2784,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
                "line": 2784,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
                "line": 2965,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
                "line": 2965,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py",
                "line": 2975,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
                "line": 2975,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
          "line": 3083,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
          "line": 2761,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
          "line": 2951,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
          "line": 3088,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.40.AutoDeriveTaskDependencies",
      "index": 40,
      "name": "AutoDeriveTaskDependencies",
      "phase": "task",
      "lens": "task",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "若触发则补全 Task 依赖；本场景未命中",
        "precondition": "Task 已具有可推导的读写方向",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/40_after_AutoDeriveTaskDependencies.py",
          "line": 3083,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/40_after_AutoDeriveTaskDependencies.py",
          "line": 2761,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/40_after_AutoDeriveTaskDependencies.py",
          "line": 2951,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/40_after_AutoDeriveTaskDependencies.py",
          "line": 3088,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.41.ExpandManualPhaseFence",
      "index": 41,
      "name": "ExpandManualPhaseFence",
      "phase": "task",
      "lens": "task",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/41_after_ExpandManualPhaseFence.py",
          "line": 3083,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/41_after_ExpandManualPhaseFence.py",
          "line": 2761,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/41_after_ExpandManualPhaseFence.py",
          "line": 2951,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/41_after_ExpandManualPhaseFence.py",
          "line": 3088,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.42.SynthesizeAllReduceSignals",
      "index": 42,
      "name": "SynthesizeAllReduceSignals",
      "phase": "dist",
      "lens": "task",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/42_after_SynthesizeAllReduceSignals.py",
          "line": 3083,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/42_after_SynthesizeAllReduceSignals.py",
          "line": 2761,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/42_after_SynthesizeAllReduceSignals.py",
          "line": 2951,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/42_after_SynthesizeAllReduceSignals.py",
          "line": 3088,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.43.MaterializeCommDomainScopes",
      "index": 43,
      "name": "MaterializeCommDomainScopes",
      "phase": "dist",
      "lens": "call",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "program-source-only",
      "summary": "整份程序 IR 有变化；qk_pv family 与提炼 DAG 保持不变。",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": {
        "before": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/42_after_SynthesizeAllReduceSignals.py",
          "text": "本侧没有独有行；参见另一侧的新增/删除内容。"
        },
        "after": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/43_after_MaterializeCommDomainScopes.py",
          "text": "5081:     def l3_decode_csa(self, x_hc__ssa_v0: pl.Tensor[[2, T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)], hc_attn_fn__ssa_v0: pl.Tensor[[2, 24, 16384], pl.FP32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 3145728)], hc_attn_scale__ssa_v0: pl.Tensor[[2, 3], pl.FP32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 24)], hc_attn_base__ssa_v0: pl.Tensor[[2, 24], pl.FP32, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 192)], attn_norm_w__ssa_v0: pl.Tensor[[2, 4096], pl.BF16, pl.MemRef(\"mem_ddr_4\", pl.const(0, pl.INT64), 16384)], wq_a__ssa_v0: pl.Tensor[[2, 4096, 1024], pl.BF16, pl.MemRef(\"mem_ddr_5\", pl.const(0, pl.INT64), 16777216)], wq_b__ssa_v0: pl.Tensor[[2, 1024, 32768], pl.INT8, pl.MemRef(\"mem_ddr_6\", pl.const(0, pl.INT64), 67108864)], wq_b_scale__ssa_v0: pl.Tensor[[2, 32768], pl.FP32, pl.MemRef(\"mem_ddr_7\", pl.const(0, pl.INT64), 262144)], wkv__ssa_v0: pl.Tensor[[2, 4096, 512], pl.BF16, pl.MemRef(\"mem_ddr_8\", pl.const(0, pl.INT64), 8388608)], gamma_cq__ssa_v0: pl.Tensor[[2, 1024], pl.BF16, pl.MemRef(\"mem_ddr_9\", pl.const(0, pl.INT64), 4096)], gamma_ckv__ssa_v0: pl.Tensor[[2, 512], pl.BF16, pl.MemRef(\"mem_ddr_10\", pl.const(0, pl.INT64), 2048)], freqs_cos_local__ssa_v0: pl.Tensor[[2, T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_11\", pl.const(0, pl.INT64), 0)], freqs_cos__ssa_v0: pl.Tensor[[2, KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_12\", pl.const(0, pl.INT64), 0)], freqs_sin_local__ssa_v0: pl.Tensor[[2, T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_13\", pl.const(0, pl.INT64), 0)], freqs_sin__ssa_v0: pl.Tensor[[2, KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_14\", pl.const(0, pl.INT64), 0)], cmp_freqs_cos__ssa_v0: pl.Tensor[[2, KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_15\", pl.const(0, pl.INT64), 0)], cmp_freqs_sin__ssa_v0: pl.Tensor[[2, KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_16\", pl.const(0, pl.INT64), 0)], cmp_wkv__ssa_v0: pl.Tensor[[2, 1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_17\", pl.const(0, pl.INT64), 16777216)], cmp_wgate__ssa_v0: pl.Tensor[[2, 1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_18\", pl.const(0, pl.INT64), 16777216)], cmp_ape__ssa_v0: pl.Tensor[[2, 4, 1024], pl.FP32, pl.MemRef(\"mem_ddr_19\", pl.const(0, pl.INT64), 32768)], cmp_norm_w__ssa_v0: pl.Tensor[[2, 512], pl.BF16, pl.MemRef(\"mem_ddr_20\", pl.const(0, pl.INT64), 2048)], compress_state__ssa_v0: pl.InOut[pl.Tensor[[2, MAIN_STATE_BLOCK_NUM_DYN, 2, 2048], pl.FP32, pl.MemRef(\"mem_ddr_21\", pl.const(0, pl.INT64), 0)]], compress_state_block_table__ssa_v0: pl.Tensor[[2, KV_B_DYN, 4], pl.INT32, pl.MemRef(\"mem_ddr_22\", pl.const(0, pl.INT64), 0)], idx_wq_b__ssa_v0: pl.Tensor[[2, 1024, 8192], pl.INT8, pl.MemRef(\"mem_ddr_23\", pl.const(0, pl.INT64), 16777216)], idx_wq_b_scale__ssa_v0: pl.Tensor[[2, 8192], pl.FP32, pl.MemRef(\"mem_ddr_24\", pl.const(0, pl.INT64), 65536)], weights_proj__ssa_v0: pl.Tensor[[2, 4096, 64], pl.BF16, pl.MemRef(\"mem_ddr_25\", pl.const(0, pl.INT64), 1048576)], hadamard_idx__ssa_v0: pl.Tensor[[2, 128, 128], pl.BF16, pl.MemRef(\"mem_ddr_26\", pl.const(0, pl.INT64), 65536)], inner_wkv__ssa_v0: pl.Tensor[[2, 256, 4096], pl.BF16, pl.MemRef(\"mem_ddr_27\", pl.const(0, pl.INT64), 4194304)], inner_wgate__ssa_v0: pl.Tensor[[2, 256, 4096], pl.BF16, pl.MemRef(\"mem_ddr_28\", pl.const(0, pl.INT64), 4194304)], inner_ape__ssa_v0: pl.Tensor[[2, 4, 256], pl.FP32, pl.MemRef(\"mem_ddr_29\", pl.const(0, pl.INT64), 8192)], inner_norm_w__ssa_v0: pl.Tensor[[2, 128], pl.BF16, pl.MemRef(\"mem_ddr_30\", pl.const(0, pl.INT64), 512)], inner_compress_state__ssa_v0: pl.InOut[pl.Tensor[[2, INNER_STATE_BLOCK_NUM_DYN, 2, 512], pl.FP32, pl.MemRef(\"mem_ddr_31\", pl.const(0, pl.INT64), 0)]], inner_compress_state_block_table__ssa_v0: pl.Tensor[[2, KV_B_DYN, 4], pl.INT32, pl.MemRef(\"mem_ddr_32\", pl.const(0, pl.INT64), 0)], kv_cache__ssa_v0: pl.InOut[pl.Tensor[[2, ORI_BLOCK_NUM_DYN, 32, 1, 512], pl.BF16, pl.MemRef(\"mem_ddr_33\", pl.const(0, pl.INT64), 0)]], cmp_kv__ssa_v0: pl.InOut[pl.Tensor[[2, CMP_BLOCK_NUM_DYN, 32, 1, 512], pl.BF16, pl.MemRef(\"mem_ddr_34\", pl.const(0, pl.INT64), 0)]], cmp_block_table__ssa_v0: pl.Tensor[[2, B_DYN, 8192], pl.INT32, pl.MemRef(\"mem_ddr_35\", pl.const(0, pl.INT64), 0)], idx_kv_cache__ssa_v0: pl.InOut[pl.Tensor[[2, IDX_CACHE_BLOCK_NUM_DYN, 32, 1, 128], pl.INT8, pl.MemRef(\"mem_ddr_36\", pl.const(0, pl.INT64), 0)]], idx_kv_scale__ssa_v0: pl.InOut[pl.Tensor[[2, IDX_CACHE_BLOCK_NUM_DYN, 32, 1, 1], pl.FP32, pl.MemRef(\"mem_ddr_37\", pl.const(0, pl.INT64), 0)]], idx_block_table__ssa_v0: pl.Tensor[[2, B_DYN, 8192], pl.INT32, pl.MemRef(\"mem_ddr_38\", pl.const(0, pl.INT64), 0)], ori_slot_mapping__ssa_v0: pl.Tensor[[2, KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_39\", pl.const(0, pl.INT64), 0)], window_swa_indices__ssa_v0: pl.Tensor[[2, T_DYN, 128], pl.INT32, pl.MemRef(\"mem_ddr_40\", pl.const(0, pl.INT64), 0)], window_swa_lens__ssa_v0: pl.Tensor[[2, T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_41\", pl.const(0, pl.INT64), 0)], cmp_slot_mapping__ssa_v0: pl.Tensor[[2, KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_42\", pl.const(0, pl.INT64), 0)], idx_slot_mapping__ssa_v0: pl.Tensor[[2, KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_43\", pl.const(0, pl.INT64), 0)], state_slot_mapping__ssa_v0: pl.Tensor[[2, KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_44\", pl.const(0, pl.INT64), 0)], inner_state_slot_mapping__ssa_v0: pl.Tensor[[2, KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_45\", pl.const(0, pl.INT64), 0)], position_ids_local__ssa_v0: pl.Tensor[[2, T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_46\", pl.const(0, pl.INT64), 0)], position_ids__ssa_v0: pl.Tensor[[2, KV_T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_47\", pl.const(0, pl.INT64), 0)], kv_seq_lens__ssa_v0: pl.Tensor[[2, B_DYN], pl.INT32, pl.MemRef(\"mem_ddr_48\", pl.const(0, pl.INT64), 0)], attn_sink__ssa_v0: pl.Tensor[[2, 64], pl.FP32, pl.MemRef(\"mem_ddr_49\", pl.const(0, pl.INT64), 512)], wo_a__ssa_v0: pl.Tensor[[2, 4, 1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_50\", pl.const(0, pl.INT64), 67108864)], wo_b__ssa_v0: pl.Tensor[[2, 4096, 4096], pl.INT8, pl.MemRef(\"mem_ddr_51\", pl.const(0, pl.INT64), 33554432)], wo_b_scale__ssa_v0: pl.Tensor[[2, 4096], pl.FP32, pl.MemRef(\"mem_ddr_52\", pl.const(0, pl.INT64), 32768)], x_out__ssa_v0: pl.Out[pl.Tensor[[2, T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_53\", pl.const(0, pl.INT64), 0)]], local_t__ssa_v0: pl.Scalar[pl.INT32]) -> pl.Tensor[[2, T_DYN, 4, 4096], pl.FP32]:\n5082:         # pld.comm_domain: devices=all, slots=[gather_window_buf__ssa_v0, gather_signal_buf__ssa_v0, attention_window_buf__ssa_v0, attention_signal_buf__ssa_v0, o_window_buf__ssa_v0, o_signal_buf__ssa_v0]\n5083:         gather_window_buf__ssa_v0: pl.Ptr = pld.tensor.alloc_window_buffer(pl.const(4194304, pl.INT64))"
        }
      },
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "变化在 qk_pv 场景之外；当前图保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/43_after_MaterializeCommDomainScopes.py",
          "line": 3083,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/43_after_MaterializeCommDomainScopes.py",
          "line": 2761,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/43_after_MaterializeCommDomainScopes.py",
          "line": 2951,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/43_after_MaterializeCommDomainScopes.py",
          "line": 3088,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.44.LowerHostTensorCollectives",
      "index": 44,
      "name": "LowerHostTensorCollectives",
      "phase": "dist",
      "lens": "task",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/44_after_LowerHostTensorCollectives.py",
          "line": 3083,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/44_after_LowerHostTensorCollectives.py",
          "line": 2761,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/44_after_LowerHostTensorCollectives.py",
          "line": 2951,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/44_after_LowerHostTensorCollectives.py",
          "line": 3088,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.45.MaterializeDistTensorCtx",
      "index": 45,
      "name": "MaterializeDistTensorCtx",
      "phase": "dist",
      "lens": "task",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "program-source-only",
      "summary": "整份程序 IR 有变化；qk_pv family 与提炼 DAG 保持不变。",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": {
        "before": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/44_after_LowerHostTensorCollectives.py",
          "text": "285:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n286:     def cp_token_allgather_payload_wait(tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 8)]):\n287:         for source_tp_inline1637__idx_v0 in pl.range(2):\n291:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n292:     def cp_token_allgather_push(full_local_inline1644__ssa_v0: pl.Scalar[pl.INDEX], gather_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)]], group_base__ssa_v0: pl.Scalar[pl.INT32], x_normed_t_inline1243__phi_v4: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)], target_row_inline1642__ssa_v0: pl.Scalar[pl.INT32], local_t_inline1640__ssa_v0: pl.Scalar[pl.INT32], tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]]):\n293:         mem_vec_3: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 65536)\n306:     @pl.function(type=pl.FunctionType.Spmd)\n307:     def cp_token_allgather_push_spmd(self, full_local_inline1644__ssa_v0: pl.Scalar[pl.INDEX], gather_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)]], group_base__ssa_v0: pl.Scalar[pl.INT32], x_normed_t_inline1243__phi_v4: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)], target_row_inline1642__ssa_v0: pl.Scalar[pl.INT32], local_t_inline1640__ssa_v0: pl.Scalar[pl.INT32], tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]]):\n308:         self.cp_token_allgather_push(full_local_inline1644__ssa_v0, gather_window__ssa_v0, group_base__ssa_v0, x_normed_t_inline1243__phi_v4, target_row_inline1642__ssa_v0, local_t_inline1640__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.inout]})\n309:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n310:     def cp_token_allgather_readback(x_normed_full_inline1240__ssa_v0: pl.Out[pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)]], full_rows_inline1641__ssa_v0: pl.Scalar[pl.INDEX], gather_window__ssa_v0: pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 4194304)], group_rows_inline1639__ssa_v0: pl.Scalar[pl.INDEX], tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32]) -> pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16]:\n311:         mem_vec_3: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 131072)\n325:     @pl.function(type=pl.FunctionType.Spmd)\n326:     def cp_token_allgather_readback_spmd(self, x_normed_full_inline1240__ssa_v0: pl.Out[pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)]], full_rows_inline1641__ssa_v0: pl.Scalar[pl.INDEX], gather_window__ssa_v0: pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 4194304)], group_rows_inline1639__ssa_v0: pl.Scalar[pl.INDEX], tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32]) -> pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16]:\n327:         x_normed_full_inline1240__rv_v5: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 0)] = self.cp_token_allgather_readback(x_normed_full_inline1240__ssa_v0, full_rows_inline1641__ssa_v0, gather_window__ssa_v0, group_rows_inline1639__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, group_base__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar]})\n328:         return x_normed_full_inline1240__ssa_v0\n329:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n330:     def cp_token_allgather_readback_wait(tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 8)]):\n331:         for source_tp_inline1627__idx_v0 in pl.range(2):\n335:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n336:     def cp_token_allgather_retire(x_normed_full_inline1240__rv_v5: pl.InOut[pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)]], group_base__ssa_v0: pl.Scalar[pl.INT32], tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 8)]]):\n337:         completion_anchor_inline1626__tile: pl.Scalar[pl.BF16] = pl.tensor.read(x_normed_full_inline1240__rv_v5, [0, 0])\n365:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n366:     def csa_merge_pack_publish(attention_grouped_inline1276__ssa_v0: pl.InOut[pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 16777216)]], pack_work_count_inline1228__ssa_v0: pl.Scalar[pl.INDEX], sparse_blk_mi_inline1234__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)], sparse_blk_li_inline1283__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 0)], sparse_blk_oi_inline1233__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 0)], attn_sink__ssa_v0: pl.Tensor[[64], pl.FP32, pl.MemRef(\"mem_ddr_4\", pl.const(0, pl.INT64), 256)], rope_cos_il_inline1232__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_5\", pl.const(0, pl.INT64), 65536)], rope_sin_signed_inline1231__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_6\", pl.const(0, pl.INT64), 65536)], rope_swap_idx_inline1230__ssa_v0: pl.Tensor[[16, 64], pl.INT32, pl.MemRef(\"mem_ddr_7\", pl.const(0, pl.INT64), 4096)], tp_rank__ssa_v0: pl.Scalar[pl.INT32], attention_window__ssa_v0: pl.Out[pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_8\", pl.const(0, pl.INT64), 16777216)]], group_base__ssa_v0: pl.Scalar[pl.INT32], attention_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_9\", pl.const(0, pl.INT64), 8)]]):\n367:         mem_vec_15: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 32768)\n613:     @pl.function(type=pl.FunctionType.Spmd)\n614:     def csa_merge_pack_publish_spmd(self, attention_grouped_inline1276__ssa_v0: pl.InOut[pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 16777216)]], pack_work_count_inline1228__ssa_v0: pl.Scalar[pl.INDEX], sparse_blk_mi_inline1234__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)], sparse_blk_li_inline1283__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 0)], sparse_blk_oi_inline1233__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 0)], attn_sink__ssa_v0: pl.Tensor[[64], pl.FP32, pl.MemRef(\"mem_ddr_4\", pl.const(0, pl.INT64), 256)], rope_cos_il_inline1232__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_5\", pl.const(0, pl.INT64), 65536)], rope_sin_signed_inline1231__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_6\", pl.const(0, pl.INT64), 65536)], rope_swap_idx_inline1230__ssa_v0: pl.Tensor[[16, 64], pl.INT32, pl.MemRef(\"mem_ddr_7\", pl.const(0, pl.INT64), 4096)], tp_rank__ssa_v0: pl.Scalar[pl.INT32], attention_window__ssa_v0: pl.Out[pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_8\", pl.const(0, pl.INT64), 16777216)]], group_base__ssa_v0: pl.Scalar[pl.INT32], attention_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_9\", pl.const(0, pl.INT64), 8)]]):\n615:         self.csa_merge_pack_publish(attention_grouped_inline1276__ssa_v0, pack_work_count_inline1228__ssa_v0, sparse_blk_mi_inline1234__ssa_v0, sparse_blk_li_inline1283__ssa_v0, sparse_blk_oi_inline1233__ssa_v0, attn_sink__ssa_v0, rope_cos_il_inline1232__ssa_v0, rope_sin_signed_inline1231__ssa_v0, rope_swap_idx_inline1230__ssa_v0, tp_rank__ssa_v0, attention_window__ssa_v0, group_base__ssa_v0, attention_signal__ssa_v0, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.inout]})\n616:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n2515:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n2516:     def o_group_a2a_complete(attention_local_flat_inline1292__rv_v2: pl.InOut[pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 16777216)]], tp_rank__ssa_v0: pl.Scalar[pl.INT32], attention_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32]):\n2517:         completion_anchor_inline2439__tile: pl.Scalar[pl.BF16] = pl.tensor.read(attention_local_flat_inline1292__rv_v2, [0, 0])\n2532:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n2533:     def o_group_a2a_gather(attention_local_flat_inline1292__ssa_v0: pl.Out[pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 16777216)]], attention_window__ssa_v0: pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 16777216)]) -> pl.Tensor[[2048, 4096], pl.BF16]:\n2534:         mem_vec_2: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 8192)\n2545:     @pl.function(type=pl.FunctionType.Spmd)\n2546:     def o_group_a2a_gather_spmd(self, attention_local_flat_inline1292__ssa_v0: pl.Out[pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 16777216)]], attention_window__ssa_v0: pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 16777216)]) -> pl.Tensor[[2048, 4096], pl.BF16]:\n2547:         attention_local_flat_inline1292__rv_v2: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 16777216)] = self.o_group_a2a_gather(attention_local_flat_inline1292__ssa_v0, attention_window__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input]})\n2548:         return attention_local_flat_inline1292__ssa_v0\n2549:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n2550:     def o_group_a2a_wait(tp_rank__ssa_v0: pl.Scalar[pl.INT32], attention_signal__ssa_v0: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 8)]):\n2551:         expected_inline2426__ssa_v0: pl.Scalar[pl.INT32] = pl.cast(48, pl.INT32)\n4488:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n4489:     def tp_o_b_publish(tp_rank__ssa_v0: pl.Scalar[pl.INT32], o_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)]], group_base__ssa_v0: pl.Scalar[pl.INT32], publish_all_inline2525__rv_v2: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 4194304)], o_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]]):\n4490:         mem_vec_3: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 65536)\n4505:     @pl.function(type=pl.FunctionType.Spmd)\n4506:     def tp_o_b_publish_spmd(self, tp_rank__ssa_v0: pl.Scalar[pl.INT32], o_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)]], group_base__ssa_v0: pl.Scalar[pl.INT32], publish_all_inline2525__rv_v2: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 4194304)], o_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]]):\n4507:         self.tp_o_b_publish(tp_rank__ssa_v0, o_window__ssa_v0, group_base__ssa_v0, publish_all_inline2525__rv_v2, o_signal__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.inout]})\n4508:     @pl.function(type=pl.FunctionType.AIC, level=pl.Level.AIC, role=pl.Role.SubWorker)\n4562:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n4563:     def tp_o_rs_complete(attn_out_inline1284__ssa_v0: pl.InOut[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)]], tp_rank__ssa_v0: pl.Scalar[pl.INT32], o_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32]):\n4564:         completion_anchor_inline2442__tile: pl.Scalar[pl.BF16] = pl.tensor.read(attn_out_inline1284__ssa_v0, [0, 0])\n4579:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n4580:     def tp_o_rs_reduce(o_window__ssa_v0: pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)], attn_out_inline1284__ssa_v0: pl.Out[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)]]) -> pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16]:\n4581:         mem_vec_3: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 16384)\n4598:     @pl.function(type=pl.FunctionType.Spmd)\n4599:     def tp_o_rs_reduce_spmd(self, o_window__ssa_v0: pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)], attn_out_inline1284__ssa_v0: pl.Out[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)]]) -> pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16]:\n4600:         attn_out_inline1284__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 0)] = self.tp_o_rs_reduce(o_window__ssa_v0, attn_out_inline1284__ssa_v0, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing]})\n4601:         return attn_out_inline1284__ssa_v0\n4602:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n4603:     def tp_o_rs_wait(tp_rank__ssa_v0: pl.Scalar[pl.INT32], o_signal__ssa_v0: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 8)]):\n4604:         expected_inline2475__ssa_v0: pl.Scalar[pl.INT32] = pl.cast(24, pl.INT32)\n4681:     @pl.function(type=pl.FunctionType.Orchestration, level=pl.Level.CHIP, role=pl.Role.Orchestrator)\n4682:     def decode_csa_test(self, x_hc__ssa_v0: pl.Tensor[[T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)], hc_attn_fn__ssa_v0: pl.Tensor[[24, 16384], pl.FP32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 1572864)], hc_attn_scale__ssa_v0: pl.Tensor[[3], pl.FP32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 12)], hc_attn_base__ssa_v0: pl.Tensor[[24], pl.FP32, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 96)], attn_norm_w__ssa_v0: pl.Tensor[[4096], pl.BF16, pl.MemRef(\"mem_ddr_4\", pl.const(0, pl.INT64), 8192)], wq_a__ssa_v0: pl.Tensor[[4096, 1024], pl.BF16, pl.MemRef(\"mem_ddr_5\", pl.const(0, pl.INT64), 8388608)], wq_b__ssa_v0: pl.Tensor[[1024, 32768], pl.INT8, pl.MemRef(\"mem_ddr_6\", pl.const(0, pl.INT64), 33554432)], wq_b_scale__ssa_v0: pl.Tensor[[32768], pl.FP32, pl.MemRef(\"mem_ddr_7\", pl.const(0, pl.INT64), 131072)], wkv__ssa_v0: pl.Tensor[[4096, 512], pl.BF16, pl.MemRef(\"mem_ddr_8\", pl.const(0, pl.INT64), 4194304)], gamma_cq__ssa_v0: pl.Tensor[[1024], pl.BF16, pl.MemRef(\"mem_ddr_9\", pl.const(0, pl.INT64), 2048)], gamma_ckv__ssa_v0: pl.Tensor[[512], pl.BF16, pl.MemRef(\"mem_ddr_10\", pl.const(0, pl.INT64), 1024)], freqs_cos_local__ssa_v0: pl.Tensor[[T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_11\", pl.const(0, pl.INT64), 0)], freqs_sin_local__ssa_v0: pl.Tensor[[T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_12\", pl.const(0, pl.INT64), 0)], freqs_cos__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_13\", pl.const(0, pl.INT64), 0)], freqs_sin__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_14\", pl.const(0, pl.INT64), 0)], cmp_freqs_cos__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_15\", pl.const(0, pl.INT64), 0)], cmp_freqs_sin__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_16\", pl.const(0, pl.INT64), 0)], cmp_wkv__ssa_v0: pl.Tensor[[1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_17\", pl.const(0, pl.INT64), 8388608)], cmp_wgate__ssa_v0: pl.Tensor[[1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_18\", pl.const(0, pl.INT64), 8388608)], cmp_ape__ssa_v0: pl.Tensor[[4, 1024], pl.FP32, pl.MemRef(\"mem_ddr_19\", pl.const(0, pl.INT64), 16384)], cmp_norm_w__ssa_v0: pl.Tensor[[512], pl.BF16, pl.MemRef(\"mem_ddr_20\", pl.const(0, pl.INT64), 1024)], compress_state__ssa_v0: pl.InOut[pl.Tensor[[MAIN_STATE_BLOCK_NUM_DYN, 2, 2048], pl.FP32, pl.MemRef(\"mem_ddr_21\", pl.const(0, pl.INT64), 0)]], compress_state_block_table__ssa_v0: pl.Tensor[[KV_B_DYN, 4], pl.INT32, pl.MemRef(\"mem_ddr_22\", pl.const(0, pl.INT64), 0)], idx_wq_b__ssa_v0: pl.Tensor[[1024, 8192], pl.INT8, pl.MemRef(\"mem_ddr_23\", pl.const(0, pl.INT64), 8388608)], idx_wq_b_scale__ssa_v0: pl.Tensor[[8192], pl.FP32, pl.MemRef(\"mem_ddr_24\", pl.const(0, pl.INT64), 32768)], weights_proj__ssa_v0: pl.Tensor[[4096, 64], pl.BF16, pl.MemRef(\"mem_ddr_25\", pl.const(0, pl.INT64), 524288)], hadamard_idx__ssa_v0: pl.Tensor[[128, 128], pl.BF16, pl.MemRef(\"mem_ddr_26\", pl.const(0, pl.INT64), 32768)], inner_wkv__ssa_v0: pl.Tensor[[256, 4096], pl.BF16, pl.MemRef(\"mem_ddr_27\", pl.const(0, pl.INT64), 2097152)], inner_wgate__ssa_v0: pl.Tensor[[256, 4096], pl.BF16, pl.MemRef(\"mem_ddr_28\", pl.const(0, pl.INT64), 2097152)], inner_ape__ssa_v0: pl.Tensor[[4, 256], pl.FP32, pl.MemRef(\"mem_ddr_29\", pl.const(0, pl.INT64), 4096)], inner_norm_w__ssa_v0: pl.Tensor[[128], pl.BF16, pl.MemRef(\"mem_ddr_30\", pl.const(0, pl.INT64), 256)], inner_compress_state__ssa_v0: pl.InOut[pl.Tensor[[INNER_STATE_BLOCK_NUM_DYN, 2, 512], pl.FP32, pl.MemRef(\"mem_ddr_31\", pl.const(0, pl.INT64), 0)]], inner_compress_state_block_table__ssa_v0: pl.Tensor[[KV_B_DYN, 4], pl.INT32, pl.MemRef(\"mem_ddr_32\", pl.const(0, pl.INT64), 0)], kv_cache__ssa_v0: pl.InOut[pl.Tensor[[ORI_BLOCK_NUM_DYN, 32, 1, 512], pl.BF16, pl.MemRef(\"mem_ddr_33\", pl.const(0, pl.INT64), 0)]], cmp_kv__ssa_v0: pl.InOut[pl.Tensor[[CMP_BLOCK_NUM_DYN, 32, 1, 512], pl.BF16, pl.MemRef(\"mem_ddr_34\", pl.const(0, pl.INT64), 0)]], cmp_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32, pl.MemRef(\"mem_ddr_35\", pl.const(0, pl.INT64), 0)], idx_kv_cache__ssa_v0: pl.InOut[pl.Tensor[[IDX_CACHE_BLOCK_NUM_DYN, 32, 1, 128], pl.INT8, pl.MemRef(\"mem_ddr_36\", pl.const(0, pl.INT64), 0)]], idx_kv_scale__ssa_v0: pl.InOut[pl.Tensor[[IDX_CACHE_BLOCK_NUM_DYN, 32, 1, 1], pl.FP32, pl.MemRef(\"mem_ddr_37\", pl.const(0, pl.INT64), 0)]], idx_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32, pl.MemRef(\"mem_ddr_38\", pl.const(0, pl.INT64), 0)], ori_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_39\", pl.const(0, pl.INT64), 0)], window_swa_indices__ssa_v0: pl.Tensor[[T_DYN, 128], pl.INT32, pl.MemRef(\"mem_ddr_40\", pl.const(0, pl.INT64), 0)], window_swa_lens__ssa_v0: pl.Tensor[[T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_41\", pl.const(0, pl.INT64), 0)], cmp_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_42\", pl.const(0, pl.INT64), 0)], idx_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_43\", pl.const(0, pl.INT64), 0)], state_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_44\", pl.const(0, pl.INT64), 0)], inner_state_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_45\", pl.const(0, pl.INT64), 0)], position_ids_local__ssa_v0: pl.Tensor[[T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_46\", pl.const(0, pl.INT64), 0)], position_ids__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_47\", pl.const(0, pl.INT64), 0)], kv_seq_lens__ssa_v0: pl.Tensor[[B_DYN], pl.INT32, pl.MemRef(\"mem_ddr_48\", pl.const(0, pl.INT64), 0)], attn_sink__ssa_v0: pl.Tensor[[64], pl.FP32, pl.MemRef(\"mem_ddr_49\", pl.const(0, pl.INT64), 256)], wo_a__ssa_v0: pl.Tensor[[4, 1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_50\", pl.const(0, pl.INT64), 33554432)], wo_b__ssa_v0: pl.Tensor[[4096, 4096], pl.INT8, pl.MemRef(\"mem_ddr_51\", pl.const(0, pl.INT64), 16777216)], wo_b_scale__ssa_v0: pl.Tensor[[4096], pl.FP32, pl.MemRef(\"mem_ddr_52\", pl.const(0, pl.INT64), 16384)], x_out__ssa_v0: pl.Out[pl.Tensor[[T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_53\", pl.const(0, pl.INT64), 0)]], gather_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_54\", pl.const(0, pl.INT64), 4194304)]], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_55\", pl.const(0, pl.INT64), 8)]], attention_window__ssa_v0: pl.Out[pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_56\", pl.const(0, pl.INT64), 16777216)]], attention_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_57\", pl.const(0, pl.INT64), 8)]], o_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_58\", pl.const(0, pl.INT64), 4194304)]], o_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_59\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32], tp_rank__ssa_v0: pl.Scalar[pl.INT32], local_t__ssa_v0: pl.Scalar[pl.INT32]):\n4683:         t_dim_inline1251__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_hc__ssa_v0, 0)\n4750:             full_local_inline1644__ssa_v0: pl.Scalar[pl.INDEX] = pl.cast(local_t_inline1640__ssa_v0, pl.INDEX) // 8 * 8\n4751:             ret__tmp_v0_8: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.cp_token_allgather_push_spmd, full_local_inline1644__ssa_v0, gather_window__ssa_v0, group_base__ssa_v0, x_normed_t_inline1243__phi_v4, target_row_inline1642__ssa_v0, local_t_inline1640__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, core_num=16, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.inout]})\n4752:             _push_tid_inline1646__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_8[0]\n4753:             ret__tmp_v0_9: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_payload_wait, tp_rank__ssa_v0, gather_signal__ssa_v0, deps=[_push_tid_inline1646__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input]})\n4754:             _payload_wait_tid_inline1643__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_9[0]\n4756:             full_rows_inline1641__ssa_v0: pl.Scalar[pl.INDEX] = group_rows_inline1639__ssa_v0 // 16 * 16\n4757:             ret__tmp_v0_10: pl.Tuple[pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.cp_token_allgather_readback_spmd, x_normed_full_inline1240__ssa_v0, full_rows_inline1641__ssa_v0, gather_window__ssa_v0, group_rows_inline1639__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, group_base__ssa_v0, deps=[_push_tid_inline1646__ssa_v0, _payload_wait_tid_inline1643__ssa_v0], core_num=16, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar]})\n4758:             x_normed_full_inline1240__rv_v5: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_91\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_10[0]\n4759:             _readback_tid_inline1633__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_10[1]\n4760:             ret__tmp_v0_11: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_readback_wait, tp_rank__ssa_v0, gather_signal__ssa_v0, deps=[_readback_tid_inline1633__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input]})\n4761:             _readback_wait_tid_inline1630__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_11[0]\n4762:             ret__tmp_v0_12: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_retire, x_normed_full_inline1240__rv_v5, group_base__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, deps=[_readback_tid_inline1633__ssa_v0, _readback_wait_tid_inline1630__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.inout]})\n4763:             tid__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_12[0]\n5029:             pack_work_count_inline1228__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline1251__ssa_v0 // 8 * 4\n5030:             ret__tmp_v0_45: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.csa_merge_pack_publish_spmd, attention_grouped_inline1276__ssa_v0, pack_work_count_inline1228__ssa_v0, sparse_blk_mi_inline1234__ssa_v0, sparse_blk_li_inline1283__ssa_v0, sparse_blk_oi_inline1233__ssa_v0, attn_sink__ssa_v0, rope_cos_il_inline1232__ssa_v0, rope_sin_signed_inline1231__ssa_v0, rope_swap_idx_inline1230__ssa_v0, tp_rank__ssa_v0, attention_window__ssa_v0, group_base__ssa_v0, attention_signal__ssa_v0, deps=[qk_tid_inline1229__ssa_v0, attn_rope_tid_inline1294__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.inout]})\n5031:             publish_tid_inline1260__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_45[0]\n5032:             ret__tmp_v0_46: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.o_group_a2a_wait, tp_rank__ssa_v0, attention_signal__ssa_v0, deps=[publish_tid_inline1260__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input]})\n5033:             wait_tid_inline2436__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_46[0]\n5034:             ret__tmp_v0_47: pl.Tuple[pl.Tensor[[2048, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.o_group_a2a_gather_spmd, attention_local_flat_inline1292__ssa_v0, attention_window__ssa_v0, deps=[wait_tid_inline2436__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input]})\n5035:             attention_local_flat_inline1292__rv_v2: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_196\", pl.const(0, pl.INT64), 16777216)] = ret__tmp_v0_47[0]\n5036:             gather_tid_inline2431__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_47[1]\n5037:             ret__tmp_v0_48: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.o_group_a2a_complete, attention_local_flat_inline1292__rv_v2, tp_rank__ssa_v0, attention_signal__ssa_v0, group_base__ssa_v0, deps=[gather_tid_inline2431__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.inout, pl.adir.scalar]})\n5038:             tid__ssa_v3: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_48[0]\n5061:                 publish_all_inline2525__rv_v2: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_213\", pl.const(0, pl.INT64), 4194304)] = pl.yield_(publish_all_inline2525__rv_v4)\n5062:             ret__tmp_v0_50: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.tp_o_b_publish_spmd, tp_rank__ssa_v0, o_window__ssa_v0, group_base__ssa_v0, publish_all_inline2525__rv_v2, o_signal__ssa_v0, core_num=24, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.inout]})\n5063:             publish_tid_inline2454__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_50[0]\n5064:             ret__tmp_v0_51: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.tp_o_rs_wait, tp_rank__ssa_v0, o_signal__ssa_v0, deps=[publish_tid_inline2454__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input]})\n5065:             wait_tid_inline2450__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_51[0]\n5066:             ret__tmp_v0_52: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.tp_o_rs_reduce_spmd, o_window__ssa_v0, attn_out_inline1284__ssa_v0, deps=[wait_tid_inline2450__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing]})\n5067:             attn_out_inline1284__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_214\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_52[0]\n5068:             reduce_tid_inline2543__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_52[1]\n5069:             ret__tmp_v0_53: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.tp_o_rs_complete, attn_out_inline1284__ssa_v1, tp_rank__ssa_v0, o_signal__ssa_v0, group_base__ssa_v0, deps=[reduce_tid_inline2543__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.inout, pl.adir.scalar]})\n5070:             tid__ssa_v4: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_53[0]\n5150:             t__tmp_v54: pl.Tensor[[T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_53\", rank__idx_v0 * (T_DYN * 4 * 4096) * 4, 0)] = pl.tensor.slice(x_out__ssa_v0, [1, T_DYN, 4, 4096], [rank__idx_v0, 0, 0, 0], [], [0])\n5151:             self.decode_csa_test(t__tmp_v1, t__tmp_v2, t__tmp_v3, t__tmp_v4, t__tmp_v5, t__tmp_v6, t__tmp_v7, t__tmp_v8, t__tmp_v9, t__tmp_v10, t__tmp_v11, t__tmp_v12, t__tmp_v13, t__tmp_v14, t__tmp_v15, t__tmp_v16, t__tmp_v17, t__tmp_v18, t__tmp_v19, t__tmp_v20, t__tmp_v21, t__tmp_v22, t__tmp_v23, t__tmp_v24, t__tmp_v25, t__tmp_v26, t__tmp_v27, t__tmp_v28, t__tmp_v29, t__tmp_v30, t__tmp_v31, t__tmp_v32, t__tmp_v33, t__tmp_v34, t__tmp_v35, t__tmp_v36, t__tmp_v37, t__tmp_v38, t__tmp_v39, t__tmp_v40, t__tmp_v41, t__tmp_v42, t__tmp_v43, t__tmp_v44, t__tmp_v45, t__tmp_v46, t__tmp_v47, t__tmp_v48, t__tmp_v49, t__tmp_v50, t__tmp_v51, t__tmp_v52, t__tmp_v53, t__tmp_v54, gather_window__ssa_v0, gather_signal__ssa_v0, attention_window__ssa_v0, attention_signal__ssa_v0, o_window__ssa_v0, o_signal__ssa_v0, 0, rank__idx_v0, 256, device=rank__idx_v0, attrs={\"arg_directions\": [pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.input, pl.adir.inout, pl.adir.inout, pl.adir.input, pl.adir.inout, pl.adir.inout, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar]})\n5152:         return x_out__ssa_v0"
        },
        "after": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/45_after_MaterializeDistTensorCtx.py",
          "text": "285:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n286:     def cp_token_allgather_payload_wait(tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 8)], gather_signal_ctx: pld.CommCtx):\n287:         for source_tp_inline1637__idx_v0 in pl.range(2):\n291:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n292:     def cp_token_allgather_push(full_local_inline1644__ssa_v0: pl.Scalar[pl.INDEX], gather_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)]], group_base__ssa_v0: pl.Scalar[pl.INT32], x_normed_t_inline1243__phi_v4: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)], target_row_inline1642__ssa_v0: pl.Scalar[pl.INT32], local_t_inline1640__ssa_v0: pl.Scalar[pl.INT32], tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]], gather_window_ctx: pld.CommCtx, gather_signal_ctx: pld.CommCtx):\n293:         mem_vec_3: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 65536)\n306:     @pl.function(type=pl.FunctionType.Spmd)\n307:     def cp_token_allgather_push_spmd(self, full_local_inline1644__ssa_v0: pl.Scalar[pl.INDEX], gather_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)]], group_base__ssa_v0: pl.Scalar[pl.INT32], x_normed_t_inline1243__phi_v4: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)], target_row_inline1642__ssa_v0: pl.Scalar[pl.INT32], local_t_inline1640__ssa_v0: pl.Scalar[pl.INT32], tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]], gather_window_ctx: pld.CommCtx, gather_signal_ctx: pld.CommCtx):\n308:         self.cp_token_allgather_push(full_local_inline1644__ssa_v0, gather_window__ssa_v0, group_base__ssa_v0, x_normed_t_inline1243__phi_v4, target_row_inline1642__ssa_v0, local_t_inline1640__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_window_ctx, gather_signal_ctx, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n309:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n310:     def cp_token_allgather_readback(x_normed_full_inline1240__ssa_v0: pl.Out[pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)]], full_rows_inline1641__ssa_v0: pl.Scalar[pl.INDEX], gather_window__ssa_v0: pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 4194304)], group_rows_inline1639__ssa_v0: pl.Scalar[pl.INDEX], tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32], gather_window_ctx: pld.CommCtx, gather_signal_ctx: pld.CommCtx) -> pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16]:\n311:         mem_vec_3: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 131072)\n325:     @pl.function(type=pl.FunctionType.Spmd)\n326:     def cp_token_allgather_readback_spmd(self, x_normed_full_inline1240__ssa_v0: pl.Out[pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)]], full_rows_inline1641__ssa_v0: pl.Scalar[pl.INDEX], gather_window__ssa_v0: pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 4194304)], group_rows_inline1639__ssa_v0: pl.Scalar[pl.INDEX], tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32], gather_window_ctx: pld.CommCtx, gather_signal_ctx: pld.CommCtx) -> pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16]:\n327:         x_normed_full_inline1240__rv_v5: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 0)] = self.cp_token_allgather_readback(x_normed_full_inline1240__ssa_v0, full_rows_inline1641__ssa_v0, gather_window__ssa_v0, group_rows_inline1639__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, group_base__ssa_v0, gather_window_ctx, gather_signal_ctx, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar]})\n328:         return x_normed_full_inline1240__ssa_v0\n329:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n330:     def cp_token_allgather_readback_wait(tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 8)], gather_signal_ctx: pld.CommCtx):\n331:         for source_tp_inline1627__idx_v0 in pl.range(2):\n335:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n336:     def cp_token_allgather_retire(x_normed_full_inline1240__rv_v5: pl.InOut[pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)]], group_base__ssa_v0: pl.Scalar[pl.INT32], tp_rank__ssa_v0: pl.Scalar[pl.INT32], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 8)]], gather_signal_ctx: pld.CommCtx):\n337:         completion_anchor_inline1626__tile: pl.Scalar[pl.BF16] = pl.tensor.read(x_normed_full_inline1240__rv_v5, [0, 0])\n365:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n366:     def csa_merge_pack_publish(attention_grouped_inline1276__ssa_v0: pl.InOut[pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 16777216)]], pack_work_count_inline1228__ssa_v0: pl.Scalar[pl.INDEX], sparse_blk_mi_inline1234__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)], sparse_blk_li_inline1283__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 0)], sparse_blk_oi_inline1233__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 0)], attn_sink__ssa_v0: pl.Tensor[[64], pl.FP32, pl.MemRef(\"mem_ddr_4\", pl.const(0, pl.INT64), 256)], rope_cos_il_inline1232__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_5\", pl.const(0, pl.INT64), 65536)], rope_sin_signed_inline1231__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_6\", pl.const(0, pl.INT64), 65536)], rope_swap_idx_inline1230__ssa_v0: pl.Tensor[[16, 64], pl.INT32, pl.MemRef(\"mem_ddr_7\", pl.const(0, pl.INT64), 4096)], tp_rank__ssa_v0: pl.Scalar[pl.INT32], attention_window__ssa_v0: pl.Out[pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_8\", pl.const(0, pl.INT64), 16777216)]], group_base__ssa_v0: pl.Scalar[pl.INT32], attention_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_9\", pl.const(0, pl.INT64), 8)]], attention_window_ctx: pld.CommCtx, attention_signal_ctx: pld.CommCtx):\n367:         mem_vec_15: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 32768)\n613:     @pl.function(type=pl.FunctionType.Spmd)\n614:     def csa_merge_pack_publish_spmd(self, attention_grouped_inline1276__ssa_v0: pl.InOut[pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 16777216)]], pack_work_count_inline1228__ssa_v0: pl.Scalar[pl.INDEX], sparse_blk_mi_inline1234__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)], sparse_blk_li_inline1283__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 0)], sparse_blk_oi_inline1233__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 0)], attn_sink__ssa_v0: pl.Tensor[[64], pl.FP32, pl.MemRef(\"mem_ddr_4\", pl.const(0, pl.INT64), 256)], rope_cos_il_inline1232__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_5\", pl.const(0, pl.INT64), 65536)], rope_sin_signed_inline1231__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_6\", pl.const(0, pl.INT64), 65536)], rope_swap_idx_inline1230__ssa_v0: pl.Tensor[[16, 64], pl.INT32, pl.MemRef(\"mem_ddr_7\", pl.const(0, pl.INT64), 4096)], tp_rank__ssa_v0: pl.Scalar[pl.INT32], attention_window__ssa_v0: pl.Out[pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_8\", pl.const(0, pl.INT64), 16777216)]], group_base__ssa_v0: pl.Scalar[pl.INT32], attention_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_9\", pl.const(0, pl.INT64), 8)]], attention_window_ctx: pld.CommCtx, attention_signal_ctx: pld.CommCtx):\n615:         self.csa_merge_pack_publish(attention_grouped_inline1276__ssa_v0, pack_work_count_inline1228__ssa_v0, sparse_blk_mi_inline1234__ssa_v0, sparse_blk_li_inline1283__ssa_v0, sparse_blk_oi_inline1233__ssa_v0, attn_sink__ssa_v0, rope_cos_il_inline1232__ssa_v0, rope_sin_signed_inline1231__ssa_v0, rope_swap_idx_inline1230__ssa_v0, tp_rank__ssa_v0, attention_window__ssa_v0, group_base__ssa_v0, attention_signal__ssa_v0, attention_window_ctx, attention_signal_ctx, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n616:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n2515:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n2516:     def o_group_a2a_complete(attention_local_flat_inline1292__rv_v2: pl.InOut[pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 16777216)]], tp_rank__ssa_v0: pl.Scalar[pl.INT32], attention_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32], attention_signal_ctx: pld.CommCtx):\n2517:         completion_anchor_inline2439__tile: pl.Scalar[pl.BF16] = pl.tensor.read(attention_local_flat_inline1292__rv_v2, [0, 0])\n2532:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n2533:     def o_group_a2a_gather(attention_local_flat_inline1292__ssa_v0: pl.Out[pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 16777216)]], attention_window__ssa_v0: pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 16777216)], attention_window_ctx: pld.CommCtx) -> pl.Tensor[[2048, 4096], pl.BF16]:\n2534:         mem_vec_2: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 8192)\n2545:     @pl.function(type=pl.FunctionType.Spmd)\n2546:     def o_group_a2a_gather_spmd(self, attention_local_flat_inline1292__ssa_v0: pl.Out[pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 16777216)]], attention_window__ssa_v0: pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 16777216)], attention_window_ctx: pld.CommCtx) -> pl.Tensor[[2048, 4096], pl.BF16]:\n2547:         attention_local_flat_inline1292__rv_v2: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 16777216)] = self.o_group_a2a_gather(attention_local_flat_inline1292__ssa_v0, attention_window__ssa_v0, attention_window_ctx, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input, pl.adir.scalar]})\n2548:         return attention_local_flat_inline1292__ssa_v0\n2549:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n2550:     def o_group_a2a_wait(tp_rank__ssa_v0: pl.Scalar[pl.INT32], attention_signal__ssa_v0: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 8)], attention_signal_ctx: pld.CommCtx):\n2551:         expected_inline2426__ssa_v0: pl.Scalar[pl.INT32] = pl.cast(48, pl.INT32)\n4488:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n4489:     def tp_o_b_publish(tp_rank__ssa_v0: pl.Scalar[pl.INT32], o_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)]], group_base__ssa_v0: pl.Scalar[pl.INT32], publish_all_inline2525__rv_v2: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 4194304)], o_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]], o_window_ctx: pld.CommCtx, o_signal_ctx: pld.CommCtx):\n4490:         mem_vec_3: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 65536)\n4505:     @pl.function(type=pl.FunctionType.Spmd)\n4506:     def tp_o_b_publish_spmd(self, tp_rank__ssa_v0: pl.Scalar[pl.INT32], o_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)]], group_base__ssa_v0: pl.Scalar[pl.INT32], publish_all_inline2525__rv_v2: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 4194304)], o_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 8)]], o_window_ctx: pld.CommCtx, o_signal_ctx: pld.CommCtx):\n4507:         self.tp_o_b_publish(tp_rank__ssa_v0, o_window__ssa_v0, group_base__ssa_v0, publish_all_inline2525__rv_v2, o_signal__ssa_v0, o_window_ctx, o_signal_ctx, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4508:     @pl.function(type=pl.FunctionType.AIC, level=pl.Level.AIC, role=pl.Role.SubWorker)\n4562:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n4563:     def tp_o_rs_complete(attn_out_inline1284__ssa_v0: pl.InOut[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)]], tp_rank__ssa_v0: pl.Scalar[pl.INT32], o_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32], o_signal_ctx: pld.CommCtx):\n4564:         completion_anchor_inline2442__tile: pl.Scalar[pl.BF16] = pl.tensor.read(attn_out_inline1284__ssa_v0, [0, 0])\n4579:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n4580:     def tp_o_rs_reduce(o_window__ssa_v0: pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)], attn_out_inline1284__ssa_v0: pl.Out[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)]], o_window_ctx: pld.CommCtx) -> pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16]:\n4581:         mem_vec_3: pl.Ptr = pl.tile.alloc(pl.Mem.Vec, 16384)\n4598:     @pl.function(type=pl.FunctionType.Spmd)\n4599:     def tp_o_rs_reduce_spmd(self, o_window__ssa_v0: pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 4194304)], attn_out_inline1284__ssa_v0: pl.Out[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 0)]], o_window_ctx: pld.CommCtx) -> pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16]:\n4600:         attn_out_inline1284__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 0)] = self.tp_o_rs_reduce(o_window__ssa_v0, attn_out_inline1284__ssa_v0, o_window_ctx, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.scalar]})\n4601:         return attn_out_inline1284__ssa_v0\n4602:     @pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV, role=pl.Role.SubWorker)\n4603:     def tp_o_rs_wait(tp_rank__ssa_v0: pl.Scalar[pl.INT32], o_signal__ssa_v0: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 8)], o_signal_ctx: pld.CommCtx):\n4604:         expected_inline2475__ssa_v0: pl.Scalar[pl.INT32] = pl.cast(24, pl.INT32)\n4681:     @pl.function(type=pl.FunctionType.Orchestration, level=pl.Level.CHIP, role=pl.Role.Orchestrator)\n4682:     def decode_csa_test(self, x_hc__ssa_v0: pl.Tensor[[T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)], hc_attn_fn__ssa_v0: pl.Tensor[[24, 16384], pl.FP32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 1572864)], hc_attn_scale__ssa_v0: pl.Tensor[[3], pl.FP32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 12)], hc_attn_base__ssa_v0: pl.Tensor[[24], pl.FP32, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 96)], attn_norm_w__ssa_v0: pl.Tensor[[4096], pl.BF16, pl.MemRef(\"mem_ddr_4\", pl.const(0, pl.INT64), 8192)], wq_a__ssa_v0: pl.Tensor[[4096, 1024], pl.BF16, pl.MemRef(\"mem_ddr_5\", pl.const(0, pl.INT64), 8388608)], wq_b__ssa_v0: pl.Tensor[[1024, 32768], pl.INT8, pl.MemRef(\"mem_ddr_6\", pl.const(0, pl.INT64), 33554432)], wq_b_scale__ssa_v0: pl.Tensor[[32768], pl.FP32, pl.MemRef(\"mem_ddr_7\", pl.const(0, pl.INT64), 131072)], wkv__ssa_v0: pl.Tensor[[4096, 512], pl.BF16, pl.MemRef(\"mem_ddr_8\", pl.const(0, pl.INT64), 4194304)], gamma_cq__ssa_v0: pl.Tensor[[1024], pl.BF16, pl.MemRef(\"mem_ddr_9\", pl.const(0, pl.INT64), 2048)], gamma_ckv__ssa_v0: pl.Tensor[[512], pl.BF16, pl.MemRef(\"mem_ddr_10\", pl.const(0, pl.INT64), 1024)], freqs_cos_local__ssa_v0: pl.Tensor[[T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_11\", pl.const(0, pl.INT64), 0)], freqs_sin_local__ssa_v0: pl.Tensor[[T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_12\", pl.const(0, pl.INT64), 0)], freqs_cos__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_13\", pl.const(0, pl.INT64), 0)], freqs_sin__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_14\", pl.const(0, pl.INT64), 0)], cmp_freqs_cos__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_15\", pl.const(0, pl.INT64), 0)], cmp_freqs_sin__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_16\", pl.const(0, pl.INT64), 0)], cmp_wkv__ssa_v0: pl.Tensor[[1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_17\", pl.const(0, pl.INT64), 8388608)], cmp_wgate__ssa_v0: pl.Tensor[[1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_18\", pl.const(0, pl.INT64), 8388608)], cmp_ape__ssa_v0: pl.Tensor[[4, 1024], pl.FP32, pl.MemRef(\"mem_ddr_19\", pl.const(0, pl.INT64), 16384)], cmp_norm_w__ssa_v0: pl.Tensor[[512], pl.BF16, pl.MemRef(\"mem_ddr_20\", pl.const(0, pl.INT64), 1024)], compress_state__ssa_v0: pl.InOut[pl.Tensor[[MAIN_STATE_BLOCK_NUM_DYN, 2, 2048], pl.FP32, pl.MemRef(\"mem_ddr_21\", pl.const(0, pl.INT64), 0)]], compress_state_block_table__ssa_v0: pl.Tensor[[KV_B_DYN, 4], pl.INT32, pl.MemRef(\"mem_ddr_22\", pl.const(0, pl.INT64), 0)], idx_wq_b__ssa_v0: pl.Tensor[[1024, 8192], pl.INT8, pl.MemRef(\"mem_ddr_23\", pl.const(0, pl.INT64), 8388608)], idx_wq_b_scale__ssa_v0: pl.Tensor[[8192], pl.FP32, pl.MemRef(\"mem_ddr_24\", pl.const(0, pl.INT64), 32768)], weights_proj__ssa_v0: pl.Tensor[[4096, 64], pl.BF16, pl.MemRef(\"mem_ddr_25\", pl.const(0, pl.INT64), 524288)], hadamard_idx__ssa_v0: pl.Tensor[[128, 128], pl.BF16, pl.MemRef(\"mem_ddr_26\", pl.const(0, pl.INT64), 32768)], inner_wkv__ssa_v0: pl.Tensor[[256, 4096], pl.BF16, pl.MemRef(\"mem_ddr_27\", pl.const(0, pl.INT64), 2097152)], inner_wgate__ssa_v0: pl.Tensor[[256, 4096], pl.BF16, pl.MemRef(\"mem_ddr_28\", pl.const(0, pl.INT64), 2097152)], inner_ape__ssa_v0: pl.Tensor[[4, 256], pl.FP32, pl.MemRef(\"mem_ddr_29\", pl.const(0, pl.INT64), 4096)], inner_norm_w__ssa_v0: pl.Tensor[[128], pl.BF16, pl.MemRef(\"mem_ddr_30\", pl.const(0, pl.INT64), 256)], inner_compress_state__ssa_v0: pl.InOut[pl.Tensor[[INNER_STATE_BLOCK_NUM_DYN, 2, 512], pl.FP32, pl.MemRef(\"mem_ddr_31\", pl.const(0, pl.INT64), 0)]], inner_compress_state_block_table__ssa_v0: pl.Tensor[[KV_B_DYN, 4], pl.INT32, pl.MemRef(\"mem_ddr_32\", pl.const(0, pl.INT64), 0)], kv_cache__ssa_v0: pl.InOut[pl.Tensor[[ORI_BLOCK_NUM_DYN, 32, 1, 512], pl.BF16, pl.MemRef(\"mem_ddr_33\", pl.const(0, pl.INT64), 0)]], cmp_kv__ssa_v0: pl.InOut[pl.Tensor[[CMP_BLOCK_NUM_DYN, 32, 1, 512], pl.BF16, pl.MemRef(\"mem_ddr_34\", pl.const(0, pl.INT64), 0)]], cmp_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32, pl.MemRef(\"mem_ddr_35\", pl.const(0, pl.INT64), 0)], idx_kv_cache__ssa_v0: pl.InOut[pl.Tensor[[IDX_CACHE_BLOCK_NUM_DYN, 32, 1, 128], pl.INT8, pl.MemRef(\"mem_ddr_36\", pl.const(0, pl.INT64), 0)]], idx_kv_scale__ssa_v0: pl.InOut[pl.Tensor[[IDX_CACHE_BLOCK_NUM_DYN, 32, 1, 1], pl.FP32, pl.MemRef(\"mem_ddr_37\", pl.const(0, pl.INT64), 0)]], idx_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32, pl.MemRef(\"mem_ddr_38\", pl.const(0, pl.INT64), 0)], ori_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_39\", pl.const(0, pl.INT64), 0)], window_swa_indices__ssa_v0: pl.Tensor[[T_DYN, 128], pl.INT32, pl.MemRef(\"mem_ddr_40\", pl.const(0, pl.INT64), 0)], window_swa_lens__ssa_v0: pl.Tensor[[T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_41\", pl.const(0, pl.INT64), 0)], cmp_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_42\", pl.const(0, pl.INT64), 0)], idx_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_43\", pl.const(0, pl.INT64), 0)], state_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_44\", pl.const(0, pl.INT64), 0)], inner_state_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_45\", pl.const(0, pl.INT64), 0)], position_ids_local__ssa_v0: pl.Tensor[[T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_46\", pl.const(0, pl.INT64), 0)], position_ids__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_47\", pl.const(0, pl.INT64), 0)], kv_seq_lens__ssa_v0: pl.Tensor[[B_DYN], pl.INT32, pl.MemRef(\"mem_ddr_48\", pl.const(0, pl.INT64), 0)], attn_sink__ssa_v0: pl.Tensor[[64], pl.FP32, pl.MemRef(\"mem_ddr_49\", pl.const(0, pl.INT64), 256)], wo_a__ssa_v0: pl.Tensor[[4, 1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_50\", pl.const(0, pl.INT64), 33554432)], wo_b__ssa_v0: pl.Tensor[[4096, 4096], pl.INT8, pl.MemRef(\"mem_ddr_51\", pl.const(0, pl.INT64), 16777216)], wo_b_scale__ssa_v0: pl.Tensor[[4096], pl.FP32, pl.MemRef(\"mem_ddr_52\", pl.const(0, pl.INT64), 16384)], x_out__ssa_v0: pl.Out[pl.Tensor[[T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_53\", pl.const(0, pl.INT64), 0)]], gather_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_54\", pl.const(0, pl.INT64), 4194304)]], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_55\", pl.const(0, pl.INT64), 8)]], attention_window__ssa_v0: pl.Out[pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_56\", pl.const(0, pl.INT64), 16777216)]], attention_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_57\", pl.const(0, pl.INT64), 8)]], o_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_58\", pl.const(0, pl.INT64), 4194304)]], o_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_59\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32], tp_rank__ssa_v0: pl.Scalar[pl.INT32], local_t__ssa_v0: pl.Scalar[pl.INT32], gather_window_ctx: pld.CommCtx, gather_signal_ctx: pld.CommCtx, attention_window_ctx: pld.CommCtx, attention_signal_ctx: pld.CommCtx, o_window_ctx: pld.CommCtx, o_signal_ctx: pld.CommCtx):\n4683:         t_dim_inline1251__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_hc__ssa_v0, 0)\n4750:             full_local_inline1644__ssa_v0: pl.Scalar[pl.INDEX] = pl.cast(local_t_inline1640__ssa_v0, pl.INDEX) // 8 * 8\n4751:             ret__tmp_v0_8: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.cp_token_allgather_push_spmd, full_local_inline1644__ssa_v0, gather_window__ssa_v0, group_base__ssa_v0, x_normed_t_inline1243__phi_v4, target_row_inline1642__ssa_v0, local_t_inline1640__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_window_ctx, gather_signal_ctx, core_num=16, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4752:             _push_tid_inline1646__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_8[0]\n4753:             ret__tmp_v0_9: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_payload_wait, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_signal_ctx, deps=[_push_tid_inline1646__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n4754:             _payload_wait_tid_inline1643__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_9[0]\n4756:             full_rows_inline1641__ssa_v0: pl.Scalar[pl.INDEX] = group_rows_inline1639__ssa_v0 // 16 * 16\n4757:             ret__tmp_v0_10: pl.Tuple[pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.cp_token_allgather_readback_spmd, x_normed_full_inline1240__ssa_v0, full_rows_inline1641__ssa_v0, gather_window__ssa_v0, group_rows_inline1639__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, group_base__ssa_v0, gather_window_ctx, gather_signal_ctx, deps=[_push_tid_inline1646__ssa_v0, _payload_wait_tid_inline1643__ssa_v0], core_num=16, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar]})\n4758:             x_normed_full_inline1240__rv_v5: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_91\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_10[0]\n4759:             _readback_tid_inline1633__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_10[1]\n4760:             ret__tmp_v0_11: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_readback_wait, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_signal_ctx, deps=[_readback_tid_inline1633__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n4761:             _readback_wait_tid_inline1630__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_11[0]\n4762:             ret__tmp_v0_12: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_retire, x_normed_full_inline1240__rv_v5, group_base__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_signal_ctx, deps=[_readback_tid_inline1633__ssa_v0, _readback_wait_tid_inline1630__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar]})\n4763:             tid__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_12[0]\n5029:             pack_work_count_inline1228__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline1251__ssa_v0 // 8 * 4\n5030:             ret__tmp_v0_45: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.csa_merge_pack_publish_spmd, attention_grouped_inline1276__ssa_v0, pack_work_count_inline1228__ssa_v0, sparse_blk_mi_inline1234__ssa_v0, sparse_blk_li_inline1283__ssa_v0, sparse_blk_oi_inline1233__ssa_v0, attn_sink__ssa_v0, rope_cos_il_inline1232__ssa_v0, rope_sin_signed_inline1231__ssa_v0, rope_swap_idx_inline1230__ssa_v0, tp_rank__ssa_v0, attention_window__ssa_v0, group_base__ssa_v0, attention_signal__ssa_v0, attention_window_ctx, attention_signal_ctx, deps=[qk_tid_inline1229__ssa_v0, attn_rope_tid_inline1294__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n5031:             publish_tid_inline1260__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_45[0]\n5032:             ret__tmp_v0_46: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.o_group_a2a_wait, tp_rank__ssa_v0, attention_signal__ssa_v0, attention_signal_ctx, deps=[publish_tid_inline1260__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n5033:             wait_tid_inline2436__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_46[0]\n5034:             ret__tmp_v0_47: pl.Tuple[pl.Tensor[[2048, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.o_group_a2a_gather_spmd, attention_local_flat_inline1292__ssa_v0, attention_window__ssa_v0, attention_window_ctx, deps=[wait_tid_inline2436__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input, pl.adir.scalar]})\n5035:             attention_local_flat_inline1292__rv_v2: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_196\", pl.const(0, pl.INT64), 16777216)] = ret__tmp_v0_47[0]\n5036:             gather_tid_inline2431__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_47[1]\n5037:             ret__tmp_v0_48: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.o_group_a2a_complete, attention_local_flat_inline1292__rv_v2, tp_rank__ssa_v0, attention_signal__ssa_v0, group_base__ssa_v0, attention_signal_ctx, deps=[gather_tid_inline2431__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n5038:             tid__ssa_v3: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_48[0]\n5061:                 publish_all_inline2525__rv_v2: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_213\", pl.const(0, pl.INT64), 4194304)] = pl.yield_(publish_all_inline2525__rv_v4)\n5062:             ret__tmp_v0_50: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.tp_o_b_publish_spmd, tp_rank__ssa_v0, o_window__ssa_v0, group_base__ssa_v0, publish_all_inline2525__rv_v2, o_signal__ssa_v0, o_window_ctx, o_signal_ctx, core_num=24, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n5063:             publish_tid_inline2454__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_50[0]\n5064:             ret__tmp_v0_51: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.tp_o_rs_wait, tp_rank__ssa_v0, o_signal__ssa_v0, o_signal_ctx, deps=[publish_tid_inline2454__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n5065:             wait_tid_inline2450__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_51[0]\n5066:             ret__tmp_v0_52: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.tp_o_rs_reduce_spmd, o_window__ssa_v0, attn_out_inline1284__ssa_v0, o_window_ctx, deps=[wait_tid_inline2450__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.scalar]})\n5067:             attn_out_inline1284__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_214\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_52[0]\n5068:             reduce_tid_inline2543__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_52[1]\n5069:             ret__tmp_v0_53: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.tp_o_rs_complete, attn_out_inline1284__ssa_v1, tp_rank__ssa_v0, o_signal__ssa_v0, group_base__ssa_v0, o_signal_ctx, deps=[reduce_tid_inline2543__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n5070:             tid__ssa_v4: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_53[0]\n5150:             t__tmp_v54: pl.Tensor[[T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_53\", rank__idx_v0 * (T_DYN * 4 * 4096) * 4, 0)] = pl.tensor.slice(x_out__ssa_v0, [1, T_DYN, 4, 4096], [rank__idx_v0, 0, 0, 0], [], [0])\n5151:             gather_window_ctx: pld.CommCtx = pld.system.get_comm_ctx(gather_window__ssa_v0)\n5152:             gather_signal_ctx: pld.CommCtx = pld.system.get_comm_ctx(gather_signal__ssa_v0)\n5153:             attention_window_ctx: pld.CommCtx = pld.system.get_comm_ctx(attention_window__ssa_v0)\n5154:             attention_signal_ctx: pld.CommCtx = pld.system.get_comm_ctx(attention_signal__ssa_v0)\n5155:             o_window_ctx: pld.CommCtx = pld.system.get_comm_ctx(o_window__ssa_v0)\n5156:             o_signal_ctx: pld.CommCtx = pld.system.get_comm_ctx(o_signal__ssa_v0)\n5157:             self.decode_csa_test(t__tmp_v1, t__tmp_v2, t__tmp_v3, t__tmp_v4, t__tmp_v5, t__tmp_v6, t__tmp_v7, t__tmp_v8, t__tmp_v9, t__tmp_v10, t__tmp_v11, t__tmp_v12, t__tmp_v13, t__tmp_v14, t__tmp_v15, t__tmp_v16, t__tmp_v17, t__tmp_v18, t__tmp_v19, t__tmp_v20, t__tmp_v21, t__tmp_v22, t__tmp_v23, t__tmp_v24, t__tmp_v25, t__tmp_v26, t__tmp_v27, t__tmp_v28, t__tmp_v29, t__tmp_v30, t__tmp_v31, t__tmp_v32, t__tmp_v33, t__tmp_v34, t__tmp_v35, t__tmp_v36, t__tmp_v37, t__tmp_v38, t__tmp_v39, t__tmp_v40, t__tmp_v41, t__tmp_v42, t__tmp_v43, t__tmp_v44, t__tmp_v45, t__tmp_v46, t__tmp_v47, t__tmp_v48, t__tmp_v49, t__tmp_v50, t__tmp_v51, t__tmp_v52, t__tmp_v53, t__tmp_v54, gather_window__ssa_v0, gather_signal__ssa_v0, attention_window__ssa_v0, attention_signal__ssa_v0, o_window__ssa_v0, o_signal__ssa_v0, 0, rank__idx_v0, 256, gather_window_ctx, gather_signal_ctx, attention_window_ctx, attention_signal_ctx, o_window_ctx, o_signal_ctx, device=rank__idx_v0, attrs={\"arg_directions\": [pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.input, pl.adir.inout, pl.adir.inout, pl.adir.input, pl.adir.inout, pl.adir.inout, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar]})\n5158:         return x_out__ssa_v0"
        }
      },
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "变化在 qk_pv 场景之外；当前图保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/45_after_MaterializeDistTensorCtx.py",
          "line": 3083,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/45_after_MaterializeDistTensorCtx.py",
          "line": 2761,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/45_after_MaterializeDistTensorCtx.py",
          "line": 2951,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/45_after_MaterializeDistTensorCtx.py",
          "line": 3088,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.46.Simplify",
      "index": 46,
      "name": "Simplify",
      "phase": "dist",
      "lens": "dataflow",
      "changed": true,
      "noOp": false,
      "familySourceChanged": true,
      "programSourceChanged": true,
      "visualImpact": "dag-delta",
      "summary": "qk_pv 源 IR 发生可观测改写",
      "observations": {
        "programChanged": true,
        "familyChanged": true
      },
      "programEvidence": null,
      "contract": {
        "intent": "qk_pv 源 IR 发生可观测改写",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "qk_pv 源 IR 发生可观测改写",
        "invalidates": "被替换的局部 IR 形态",
        "validation": "前后 qk_pv family 源码比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 313,
          "loops": 13,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 299,
          "loops": 12,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [
        "scope.qk-pv",
        "kernel.aic",
        "region.aic.iter",
        "region.aic.guard",
        "region.aiv.iter",
        "region.aiv.guard"
      ],
      "delta": [
        {
          "op": "updateNode",
          "id": "scope.qk-pv",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": true,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0",
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                },
                {
                  "name": "qk_it__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0_1"
                },
                {
                  "name": "qk_hb__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "2"
                },
                {
                  "name": "qk_h_idx__idx_v0_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "4"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right",
                "Vec"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": true,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0",
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "kernel.aic",
          "before": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_hb__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "1, 2"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          },
          "after": {
            "sourceFacts": {
              "loops": [
                {
                  "name": "qk_it__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_lane_iters__ssa_v0"
                },
                {
                  "name": "qk_r__idx_v0",
                  "kind": "range",
                  "stage": null,
                  "bounds": "qk_win_rows__ssa_v0, 128"
                },
                {
                  "name": "qk_raw__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_raw__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 512, 256"
                },
                {
                  "name": "qk_oi__tile_l0_ko",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                },
                {
                  "name": "qk_oi__tile_l0_ko_1",
                  "kind": "range",
                  "stage": null,
                  "bounds": "0, 128, 64"
                }
              ],
              "spaces": [
                "Acc",
                "Left",
                "Mat",
                "Right"
              ],
              "split": [
                0
              ],
              "pipelineLowered": false,
              "directed": false,
              "gmPipe": true,
              "freeSplits": [
                "0",
                "0"
              ]
            }
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
                "line": 2774,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/46_after_Simplify.py",
                "line": 2640,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aic.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
                "line": 2784,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aic",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/46_after_Simplify.py",
                "line": 2650,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.iter",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
                "line": 2965,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "loop",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/46_after_Simplify.py",
                "line": 2829,
                "evidence": "observed"
              }
            ]
          }
        },
        {
          "op": "updateNode",
          "id": "region.aiv.guard",
          "before": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/39_after_DeriveCallDirections.py",
                "line": 2975,
                "evidence": "observed"
              }
            ]
          },
          "after": {
            "attributes": {
              "kernel": "kernel.aiv",
              "controlKind": "condition",
              "present": true
            },
            "sourceRefs": [
              {
                "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/46_after_Simplify.py",
                "line": 2839,
                "evidence": "observed"
              }
            ]
          }
        }
      ],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/46_after_Simplify.py",
          "line": 2935,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/46_after_Simplify.py",
          "line": 2627,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/46_after_Simplify.py",
          "line": 2815,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/46_after_Simplify.py",
          "line": 2940,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.47.LegalizeGraphBoundary",
      "index": 47,
      "name": "LegalizeGraphBoundary",
      "phase": "runtime",
      "lens": "call",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "整份程序 IR 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 299,
          "loops": 12,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 299,
          "loops": 12,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/47_after_LegalizeGraphBoundary.py",
          "line": 2935,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/47_after_LegalizeGraphBoundary.py",
          "line": 2627,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/47_after_LegalizeGraphBoundary.py",
          "line": 2815,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/47_after_LegalizeGraphBoundary.py",
          "line": 2940,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.48.MaterializeRuntimeScopes",
      "index": 48,
      "name": "MaterializeRuntimeScopes",
      "phase": "runtime",
      "lens": "call",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "program-source-only",
      "summary": "整份程序 IR 有变化；qk_pv family 与提炼 DAG 保持不变。",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": {
        "before": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/47_after_LegalizeGraphBoundary.py",
          "text": "4455:         return weights_partial_inline2245__ssa_v0\n4456:     @pl.function(type=pl.FunctionType.Orchestration, level=pl.Level.CHIP, role=pl.Role.Orchestrator)\n4457:     def decode_csa_test(self, x_hc__ssa_v0: pl.Tensor[[T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)], hc_attn_fn__ssa_v0: pl.Tensor[[24, 16384], pl.FP32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 1572864)], hc_attn_scale__ssa_v0: pl.Tensor[[3], pl.FP32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 12)], hc_attn_base__ssa_v0: pl.Tensor[[24], pl.FP32, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 96)], attn_norm_w__ssa_v0: pl.Tensor[[4096], pl.BF16, pl.MemRef(\"mem_ddr_4\", pl.const(0, pl.INT64), 8192)], wq_a__ssa_v0: pl.Tensor[[4096, 1024], pl.BF16, pl.MemRef(\"mem_ddr_5\", pl.const(0, pl.INT64), 8388608)], wq_b__ssa_v0: pl.Tensor[[1024, 32768], pl.INT8, pl.MemRef(\"mem_ddr_6\", pl.const(0, pl.INT64), 33554432)], wq_b_scale__ssa_v0: pl.Tensor[[32768], pl.FP32, pl.MemRef(\"mem_ddr_7\", pl.const(0, pl.INT64), 131072)], wkv__ssa_v0: pl.Tensor[[4096, 512], pl.BF16, pl.MemRef(\"mem_ddr_8\", pl.const(0, pl.INT64), 4194304)], gamma_cq__ssa_v0: pl.Tensor[[1024], pl.BF16, pl.MemRef(\"mem_ddr_9\", pl.const(0, pl.INT64), 2048)], gamma_ckv__ssa_v0: pl.Tensor[[512], pl.BF16, pl.MemRef(\"mem_ddr_10\", pl.const(0, pl.INT64), 1024)], freqs_cos_local__ssa_v0: pl.Tensor[[T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_11\", pl.const(0, pl.INT64), 0)], freqs_sin_local__ssa_v0: pl.Tensor[[T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_12\", pl.const(0, pl.INT64), 0)], freqs_cos__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_13\", pl.const(0, pl.INT64), 0)], freqs_sin__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_14\", pl.const(0, pl.INT64), 0)], cmp_freqs_cos__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_15\", pl.const(0, pl.INT64), 0)], cmp_freqs_sin__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_16\", pl.const(0, pl.INT64), 0)], cmp_wkv__ssa_v0: pl.Tensor[[1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_17\", pl.const(0, pl.INT64), 8388608)], cmp_wgate__ssa_v0: pl.Tensor[[1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_18\", pl.const(0, pl.INT64), 8388608)], cmp_ape__ssa_v0: pl.Tensor[[4, 1024], pl.FP32, pl.MemRef(\"mem_ddr_19\", pl.const(0, pl.INT64), 16384)], cmp_norm_w__ssa_v0: pl.Tensor[[512], pl.BF16, pl.MemRef(\"mem_ddr_20\", pl.const(0, pl.INT64), 1024)], compress_state__ssa_v0: pl.InOut[pl.Tensor[[MAIN_STATE_BLOCK_NUM_DYN, 2, 2048], pl.FP32, pl.MemRef(\"mem_ddr_21\", pl.const(0, pl.INT64), 0)]], compress_state_block_table__ssa_v0: pl.Tensor[[KV_B_DYN, 4], pl.INT32, pl.MemRef(\"mem_ddr_22\", pl.const(0, pl.INT64), 0)], idx_wq_b__ssa_v0: pl.Tensor[[1024, 8192], pl.INT8, pl.MemRef(\"mem_ddr_23\", pl.const(0, pl.INT64), 8388608)], idx_wq_b_scale__ssa_v0: pl.Tensor[[8192], pl.FP32, pl.MemRef(\"mem_ddr_24\", pl.const(0, pl.INT64), 32768)], weights_proj__ssa_v0: pl.Tensor[[4096, 64], pl.BF16, pl.MemRef(\"mem_ddr_25\", pl.const(0, pl.INT64), 524288)], hadamard_idx__ssa_v0: pl.Tensor[[128, 128], pl.BF16, pl.MemRef(\"mem_ddr_26\", pl.const(0, pl.INT64), 32768)], inner_wkv__ssa_v0: pl.Tensor[[256, 4096], pl.BF16, pl.MemRef(\"mem_ddr_27\", pl.const(0, pl.INT64), 2097152)], inner_wgate__ssa_v0: pl.Tensor[[256, 4096], pl.BF16, pl.MemRef(\"mem_ddr_28\", pl.const(0, pl.INT64), 2097152)], inner_ape__ssa_v0: pl.Tensor[[4, 256], pl.FP32, pl.MemRef(\"mem_ddr_29\", pl.const(0, pl.INT64), 4096)], inner_norm_w__ssa_v0: pl.Tensor[[128], pl.BF16, pl.MemRef(\"mem_ddr_30\", pl.const(0, pl.INT64), 256)], inner_compress_state__ssa_v0: pl.InOut[pl.Tensor[[INNER_STATE_BLOCK_NUM_DYN, 2, 512], pl.FP32, pl.MemRef(\"mem_ddr_31\", pl.const(0, pl.INT64), 0)]], inner_compress_state_block_table__ssa_v0: pl.Tensor[[KV_B_DYN, 4], pl.INT32, pl.MemRef(\"mem_ddr_32\", pl.const(0, pl.INT64), 0)], kv_cache__ssa_v0: pl.InOut[pl.Tensor[[ORI_BLOCK_NUM_DYN, 32, 1, 512], pl.BF16, pl.MemRef(\"mem_ddr_33\", pl.const(0, pl.INT64), 0)]], cmp_kv__ssa_v0: pl.InOut[pl.Tensor[[CMP_BLOCK_NUM_DYN, 32, 1, 512], pl.BF16, pl.MemRef(\"mem_ddr_34\", pl.const(0, pl.INT64), 0)]], cmp_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32, pl.MemRef(\"mem_ddr_35\", pl.const(0, pl.INT64), 0)], idx_kv_cache__ssa_v0: pl.InOut[pl.Tensor[[IDX_CACHE_BLOCK_NUM_DYN, 32, 1, 128], pl.INT8, pl.MemRef(\"mem_ddr_36\", pl.const(0, pl.INT64), 0)]], idx_kv_scale__ssa_v0: pl.InOut[pl.Tensor[[IDX_CACHE_BLOCK_NUM_DYN, 32, 1, 1], pl.FP32, pl.MemRef(\"mem_ddr_37\", pl.const(0, pl.INT64), 0)]], idx_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32, pl.MemRef(\"mem_ddr_38\", pl.const(0, pl.INT64), 0)], ori_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_39\", pl.const(0, pl.INT64), 0)], window_swa_indices__ssa_v0: pl.Tensor[[T_DYN, 128], pl.INT32, pl.MemRef(\"mem_ddr_40\", pl.const(0, pl.INT64), 0)], window_swa_lens__ssa_v0: pl.Tensor[[T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_41\", pl.const(0, pl.INT64), 0)], cmp_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_42\", pl.const(0, pl.INT64), 0)], idx_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_43\", pl.const(0, pl.INT64), 0)], state_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_44\", pl.const(0, pl.INT64), 0)], inner_state_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_45\", pl.const(0, pl.INT64), 0)], position_ids_local__ssa_v0: pl.Tensor[[T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_46\", pl.const(0, pl.INT64), 0)], position_ids__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_47\", pl.const(0, pl.INT64), 0)], kv_seq_lens__ssa_v0: pl.Tensor[[B_DYN], pl.INT32, pl.MemRef(\"mem_ddr_48\", pl.const(0, pl.INT64), 0)], attn_sink__ssa_v0: pl.Tensor[[64], pl.FP32, pl.MemRef(\"mem_ddr_49\", pl.const(0, pl.INT64), 256)], wo_a__ssa_v0: pl.Tensor[[4, 1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_50\", pl.const(0, pl.INT64), 33554432)], wo_b__ssa_v0: pl.Tensor[[4096, 4096], pl.INT8, pl.MemRef(\"mem_ddr_51\", pl.const(0, pl.INT64), 16777216)], wo_b_scale__ssa_v0: pl.Tensor[[4096], pl.FP32, pl.MemRef(\"mem_ddr_52\", pl.const(0, pl.INT64), 16384)], x_out__ssa_v0: pl.Out[pl.Tensor[[T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_53\", pl.const(0, pl.INT64), 0)]], gather_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_54\", pl.const(0, pl.INT64), 4194304)]], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_55\", pl.const(0, pl.INT64), 8)]], attention_window__ssa_v0: pl.Out[pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_56\", pl.const(0, pl.INT64), 16777216)]], attention_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_57\", pl.const(0, pl.INT64), 8)]], o_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_58\", pl.const(0, pl.INT64), 4194304)]], o_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_59\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32], tp_rank__ssa_v0: pl.Scalar[pl.INT32], local_t__ssa_v0: pl.Scalar[pl.INT32], gather_window_ctx: pld.CommCtx, gather_signal_ctx: pld.CommCtx, attention_window_ctx: pld.CommCtx, attention_signal_ctx: pld.CommCtx, o_window_ctx: pld.CommCtx, o_signal_ctx: pld.CommCtx):\n4458:         t_dim_inline1251__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_hc__ssa_v0, 0)\n4459:         kv_dim_inline1261__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(ori_slot_mapping__ssa_v0, 0)\n4460:         kv_b_dim_inline1264__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(compress_state_block_table__ssa_v0, 0)\n4461:         q_inline1246__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64, 512], pl.BF16, pl.MemRef(\"mem_ddr_60\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64, 512], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4462:         idx_topk_scores_inline1271__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_61\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4463:         idx_topk_inline1280__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.INT32, pl.MemRef(\"mem_ddr_62\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 512], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4464:         post_t_inline1277__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4], pl.FP32, pl.MemRef(\"mem_ddr_63\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 4], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4465:         comb_t_inline1267__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 16], pl.FP32, pl.MemRef(\"mem_ddr_64\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 16], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4466:         x_mixed_inline1253__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_65\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4467:         with pl.scope():\n4468:             t_dim_inline1568__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_hc__ssa_v0, 0)\n4469:             token_tiles_inline1492__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline1568__ssa_v0 + 7) // 8\n4470:             t_linear_inline1486__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline1568__ssa_v0 + 15) // 16 * 16\n4471:             x_flat_inline1497__ssa_v0: pl.Tensor[[t_dim_inline1568__ssa_v0, 16384], pl.FP32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(x_hc__ssa_v0, [t_dim_inline1568__ssa_v0, 16384])\n4472:             scale0_inline1499__ssa_v0: pl.Scalar[pl.FP32] = pl.tensor.read(hc_attn_scale__ssa_v0, [0])\n4473:             scale1_inline1530__ssa_v0: pl.Scalar[pl.FP32] = pl.tensor.read(hc_attn_scale__ssa_v0, [1])\n4474:             scale2_inline1480__ssa_v0: pl.Scalar[pl.FP32] = pl.tensor.read(hc_attn_scale__ssa_v0, [2])\n4475:             hc_base_2d_inline1467__ssa_v0: pl.Tensor[[1, 24], pl.FP32, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 96)] = pl.tensor.reshape(hc_attn_base__ssa_v0, [1, 24])\n4476:             inv_rms_inline1463__ssa_v0: pl.Tensor[[t_linear_inline1486__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_66\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_linear_inline1486__ssa_v0, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4477:             ret__tmp_v0: pl.Tuple[pl.Tensor[[t_linear_inline1486__ssa_v0, 1], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.hc_pre_rms_spmd, t_dim_inline1568__ssa_v0, x_flat_inline1497__ssa_v0, inv_rms_inline1463__ssa_v0, core_num=token_tiles_inline1492__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.output_existing]})\n4478:             inv_rms_inline1463__ssa_v1: pl.Tensor[[t_linear_inline1486__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_67\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0[0]\n4479:             tid__ssa_v5: pl.Scalar[pl.TASK_ID] = ret__tmp_v0[1]\n4480:             mixes_partials_inline1475__ssa_v0: pl.Tensor[[t_linear_inline1486__ssa_v0 * pl.const(4, pl.INDEX), 32], pl.FP32, pl.MemRef(\"mem_ddr_68\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_linear_inline1486__ssa_v0 * 4, 32], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4481:             ret__tmp_v0_1: pl.Tuple[pl.Tensor[[t_linear_inline1486__ssa_v0 * pl.const(4, pl.INDEX), 32], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.hc_pre_linear_spmd, t_dim_inline1568__ssa_v0, x_flat_inline1497__ssa_v0, hc_attn_fn__ssa_v0, t_linear_inline1486__ssa_v0, mixes_partials_inline1475__ssa_v0, core_num=t_linear_inline1486__ssa_v0 // 16 * 4, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing]})\n4482:             mixes_partials_inline1475__ssa_v1: pl.Tensor[[t_linear_inline1486__ssa_v0 * pl.const(4, pl.INDEX), 32], pl.FP32, pl.MemRef(\"mem_ddr_69\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_1[0]\n4483:             tid__ssa_v6: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_1[1]\n4484:             mixes_raw_inline1505__ssa_v0: pl.Tensor[[t_linear_inline1486__ssa_v0, 32], pl.FP32, pl.MemRef(\"mem_ddr_70\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_linear_inline1486__ssa_v0, 32], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4485:             ret__tmp_v0_2: pl.Tuple[pl.Tensor[[t_linear_inline1486__ssa_v0, 32], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.hc_pre_linear_reduce_spmd, mixes_partials_inline1475__ssa_v1, t_linear_inline1486__ssa_v0, mixes_raw_inline1505__ssa_v0, core_num=t_linear_inline1486__ssa_v0 // 16, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.scalar, pl.adir.output_existing]})\n4486:             mixes_raw_inline1505__ssa_v1: pl.Tensor[[t_linear_inline1486__ssa_v0, 32], pl.FP32, pl.MemRef(\"mem_ddr_71\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_2[0]\n4487:             tid__ssa_v7: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_2[1]\n4488:             pre_val_store_inline1529__ssa_v0: pl.Tensor[[t_linear_inline1486__ssa_v0, 8], pl.FP32, pl.MemRef(\"mem_ddr_72\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_linear_inline1486__ssa_v0, 8], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4489:             post_tail_store_inline1544__ssa_v0: pl.Tensor[[8, 8], pl.FP32, pl.MemRef(\"mem_ddr_73\", pl.const(0, pl.INT64), 256)] = pl.tensor.create([8, 8], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4490:             ret__tmp_v0_3: pl.Tuple[pl.Tensor[[t_linear_inline1486__ssa_v0, 8], pl.FP32], pl.Tensor[[T_DYN, 4], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.split_pre_post_spmd, t_dim_inline1568__ssa_v0, inv_rms_inline1463__ssa_v1, hc_attn_base__ssa_v0, mixes_raw_inline1505__ssa_v1, scale0_inline1499__ssa_v0, pre_val_store_inline1529__ssa_v0, scale1_inline1530__ssa_v0, post_t_inline1277__ssa_v0, post_tail_store_inline1544__ssa_v0, core_num=token_tiles_inline1492__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.inout, pl.adir.inout]})\n4491:             pre_val_store_inline1529__ssa_v1: pl.Tensor[[t_linear_inline1486__ssa_v0, 8], pl.FP32, pl.MemRef(\"mem_ddr_74\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_3[0]\n4492:             post_t_inline1277__phi_v2: pl.Tensor[[T_DYN, 4], pl.FP32, pl.MemRef(\"mem_ddr_75\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_3[1]\n4493:             tid__ssa_v8: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_3[2]\n4494:             comb_tail_store_inline1523__ssa_v0: pl.Tensor[[8, 32], pl.FP32, pl.MemRef(\"mem_ddr_76\", pl.const(0, pl.INT64), 1024)] = pl.tensor.create([8, 32], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4495:             ret__tmp_v0_4: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 16], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.comb_sinkhorn_spmd, t_dim_inline1568__ssa_v0, inv_rms_inline1463__ssa_v1, mixes_raw_inline1505__ssa_v1, hc_base_2d_inline1467__ssa_v0, scale2_inline1480__ssa_v0, comb_t_inline1267__ssa_v0, comb_tail_store_inline1523__ssa_v0, core_num=token_tiles_inline1492__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.inout]})\n4496:             comb_t_inline1267__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 16], pl.FP32, pl.MemRef(\"mem_ddr_77\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_4[0]\n4497:             tid__ssa_v9: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_4[1]\n4498:             x_mixed_tail_store_inline1462__ssa_v0: pl.Tensor[[8, 4096], pl.BF16, pl.MemRef(\"mem_ddr_78\", pl.const(0, pl.INT64), 65536)] = pl.tensor.create([8, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4499:             ret__tmp_v0_5: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.mix_x_spmd, t_dim_inline1568__ssa_v0, pre_val_store_inline1529__ssa_v1, x_mixed_inline1253__ssa_v0, x_mixed_tail_store_inline1462__ssa_v0, x_flat_inline1497__ssa_v0, core_num=token_tiles_inline1492__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.output_existing, pl.adir.inout, pl.adir.input]})\n4500:             x_mixed_inline1253__rv_v2: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_79\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_5[0]\n4501:             tid__ssa_v10: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_5[1]\n4502:         idx_cos_il_inline1282__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_80\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4503:         idx_sin_signed_inline1307__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_81\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4504:         cmp_cos_il_full_inline1249__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_82\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4505:         cmp_sin_signed_full_inline1263__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_83\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4506:         ret__tmp_v0_6: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32], pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32], pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32], pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.submit(self.csa_rope_interleave, idx_cos_il_inline1282__ssa_v0, idx_sin_signed_inline1307__ssa_v0, t_dim_inline1251__ssa_v0, freqs_cos_local__ssa_v0, freqs_sin_local__ssa_v0, cmp_cos_il_full_inline1249__ssa_v0, cmp_sin_signed_full_inline1263__ssa_v0, kv_dim_inline1261__ssa_v0, cmp_freqs_cos__ssa_v0, cmp_freqs_sin__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input]})\n4507:         idx_cos_il_inline1282__rv_v2: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_84\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_6[0]\n4508:         idx_sin_signed_inline1307__rv_v2: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_85\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_6[1]\n4509:         cmp_cos_il_full_inline1249__rv_v2: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_86\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_6[2]\n4510:         cmp_sin_signed_full_inline1263__rv_v2: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_87\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_6[3]\n4511:         rope_tid_inline1259__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_6[4]\n4512:         x_normed_t_inline1243__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_88\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4513:         with pl.scope():\n4514:             t_dim_inline1611__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_mixed_inline1253__rv_v2, 0)\n4515:             token_tiles_inline1607__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline1611__ssa_v0 + 7) // 8\n4516:             ret__tmp_v0_7: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.rms_norm_spmd, t_dim_inline1611__ssa_v0, x_mixed_inline1253__rv_v2, x_normed_t_inline1243__ssa_v0, attn_norm_w__ssa_v0, core_num=token_tiles_inline1607__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.inout, pl.adir.input]})\n4517:             x_normed_t_inline1243__phi_v4: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_89\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_7[0]\n4518:             rms_tid_inline1605__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_7[1]\n4519:         kv_wb_blocks_inline1274__ssa_v0: pl.Scalar[pl.INDEX] = kv_dim_inline1261__ssa_v0 // 8\n4520:         x_normed_full_inline1240__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_90\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4521:         with pl.scope():\n4522:             local_rows_inline1634__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_t_inline1243__phi_v4, 0)\n4523:             local_t_inline1640__ssa_v0: pl.Scalar[pl.INT32] = pl.cast(local_rows_inline1634__ssa_v0, pl.INT32)\n4524:             target_row_inline1642__ssa_v0: pl.Scalar[pl.INT32] = tp_rank__ssa_v0 * local_t_inline1640__ssa_v0\n4525:             full_local_inline1644__ssa_v0: pl.Scalar[pl.INDEX] = pl.cast(local_t_inline1640__ssa_v0, pl.INDEX) // 8 * 8\n4526:             ret__tmp_v0_8: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.cp_token_allgather_push_spmd, full_local_inline1644__ssa_v0, gather_window__ssa_v0, group_base__ssa_v0, x_normed_t_inline1243__phi_v4, target_row_inline1642__ssa_v0, local_t_inline1640__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_window_ctx, gather_signal_ctx, core_num=16, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4527:             _push_tid_inline1646__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_8[0]\n4528:             ret__tmp_v0_9: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_payload_wait, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_signal_ctx, deps=[_push_tid_inline1646__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n4529:             _payload_wait_tid_inline1643__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_9[0]\n4530:             group_rows_inline1639__ssa_v0: pl.Scalar[pl.INDEX] = local_rows_inline1634__ssa_v0 * 2\n4531:             full_rows_inline1641__ssa_v0: pl.Scalar[pl.INDEX] = group_rows_inline1639__ssa_v0 // 16 * 16\n4532:             ret__tmp_v0_10: pl.Tuple[pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.cp_token_allgather_readback_spmd, x_normed_full_inline1240__ssa_v0, full_rows_inline1641__ssa_v0, gather_window__ssa_v0, group_rows_inline1639__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, group_base__ssa_v0, gather_window_ctx, gather_signal_ctx, deps=[_push_tid_inline1646__ssa_v0, _payload_wait_tid_inline1643__ssa_v0], core_num=16, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar]})\n4533:             x_normed_full_inline1240__rv_v5: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_91\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_10[0]\n4534:             _readback_tid_inline1633__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_10[1]\n4535:             ret__tmp_v0_11: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_readback_wait, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_signal_ctx, deps=[_readback_tid_inline1633__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n4536:             _readback_wait_tid_inline1630__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_11[0]\n4537:             ret__tmp_v0_12: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_retire, x_normed_full_inline1240__rv_v5, group_base__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_signal_ctx, deps=[_readback_tid_inline1633__ssa_v0, _readback_wait_tid_inline1630__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar]})\n4538:             tid__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_12[0]\n4539:             _gathered_normed_inline1281__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_92\", pl.const(0, pl.INT64), 0)] = x_normed_full_inline1240__rv_v5\n4540:             gather_signal__ssa_v1: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_93\", pl.const(0, pl.INT64), 8)] = gather_signal__ssa_v0\n4541:         kv_full_inline1265__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 512], pl.BF16, pl.MemRef(\"mem_ddr_94\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 512], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4542:         qr_inline1255__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 1024], pl.INT8, pl.MemRef(\"mem_ddr_95\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 1024], dtype=pl.INT8, layout=pl.TensorLayout.ND)\n4543:         qr_scale_inline1310__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_96\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4544:         position_ids_t1_inline1288__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 1], pl.INT32, pl.MemRef(\"mem_ddr_46\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(position_ids_local__ssa_v0, [t_dim_inline1251__ssa_v0, 1])\n4545:         attention_local_flat_inline1292__ssa_v0: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_97\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.create([2048, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4546:         attn_out_inline1284__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_98\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4547:         with pl.scope():\n4548:             late_dep_inline1297__ssa_v0: pl.Scalar[pl.TASK_ID] = pl.system.task_dummy(deps=[rope_tid_inline1259__ssa_v0])\n4549:             kv_cos_il_inline1258__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_99\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4550:             kv_sin_signed_inline1301__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_100\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4551:             kv_swap_idx_inline1305__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.INT32, pl.MemRef(\"mem_ddr_101\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 64], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4552:             t_dim_inline1682__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(freqs_cos__ssa_v0, 0)\n4553:             rope_cos_view_inline1679__ssa_v0: pl.Tensor[[t_dim_inline1682__ssa_v0, 64], pl.BF16, pl.MemRef(\"mem_ddr_13\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(freqs_cos__ssa_v0, [t_dim_inline1682__ssa_v0, 64])\n4554:             rope_sin_view_inline1674__ssa_v0: pl.Tensor[[t_dim_inline1682__ssa_v0, 64], pl.BF16, pl.MemRef(\"mem_ddr_14\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(freqs_sin__ssa_v0, [t_dim_inline1682__ssa_v0, 64])\n4555:             rope_cos_il_view_inline1670__ssa_v0: pl.Tensor[[t_dim_inline1682__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_99\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_cos_il_inline1258__ssa_v0, [t_dim_inline1682__ssa_v0, 64])\n4556:             rope_sin_signed_view_inline1668__ssa_v0: pl.Tensor[[t_dim_inline1682__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_100\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_sin_signed_inline1301__ssa_v0, [t_dim_inline1682__ssa_v0, 64])\n4557:             rope_swap_idx_view_inline1694__ssa_v0: pl.Tensor[[t_dim_inline1682__ssa_v0, 64], pl.INT32, pl.MemRef(\"mem_ddr_101\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_swap_idx_inline1305__ssa_v0, [t_dim_inline1682__ssa_v0, 64])\n4558:             token_tiles_inline1673__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline1682__ssa_v0 + 7) // 8\n4559:             ret__tmp_v0_13: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.q_rope_prepare_spmd, t_dim_inline1682__ssa_v0, rope_cos_view_inline1679__ssa_v0, rope_sin_view_inline1674__ssa_v0, rope_cos_il_view_inline1670__ssa_v0, rope_sin_signed_view_inline1668__ssa_v0, rope_swap_idx_view_inline1694__ssa_v0, core_num=token_tiles_inline1673__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing, pl.adir.output_existing]})\n4560:             tid__ssa_v11: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_13[0]\n4561:             q_cos_il_inline1311__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_102\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4562:             q_sin_signed_inline1295__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_103\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4563:             q_swap_idx_inline1313__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.INT32, pl.MemRef(\"mem_ddr_104\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4564:             t_dim_inline1728__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(freqs_cos_local__ssa_v0, 0)\n4565:             rope_cos_view_inline1725__ssa_v0: pl.Tensor[[t_dim_inline1728__ssa_v0, 64], pl.BF16, pl.MemRef(\"mem_ddr_11\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(freqs_cos_local__ssa_v0, [t_dim_inline1728__ssa_v0, 64])\n4566:             rope_sin_view_inline1720__ssa_v0: pl.Tensor[[t_dim_inline1728__ssa_v0, 64], pl.BF16, pl.MemRef(\"mem_ddr_12\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(freqs_sin_local__ssa_v0, [t_dim_inline1728__ssa_v0, 64])\n4567:             rope_cos_il_view_inline1716__ssa_v0: pl.Tensor[[t_dim_inline1728__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_102\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(q_cos_il_inline1311__ssa_v0, [t_dim_inline1728__ssa_v0, 64])\n4568:             rope_sin_signed_view_inline1714__ssa_v0: pl.Tensor[[t_dim_inline1728__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_103\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(q_sin_signed_inline1295__ssa_v0, [t_dim_inline1728__ssa_v0, 64])\n4569:             rope_swap_idx_view_inline1740__ssa_v0: pl.Tensor[[t_dim_inline1728__ssa_v0, 64], pl.INT32, pl.MemRef(\"mem_ddr_104\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(q_swap_idx_inline1313__ssa_v0, [t_dim_inline1728__ssa_v0, 64])\n4570:             token_tiles_inline1719__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline1728__ssa_v0 + 7) // 8\n4571:             ret__tmp_v0_14: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.q_rope_prepare_spmd_0, t_dim_inline1728__ssa_v0, rope_cos_view_inline1725__ssa_v0, rope_sin_view_inline1720__ssa_v0, rope_cos_il_view_inline1716__ssa_v0, rope_sin_signed_view_inline1714__ssa_v0, rope_swap_idx_view_inline1740__ssa_v0, core_num=token_tiles_inline1719__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing, pl.adir.output_existing]})\n4572:             tid__ssa_v12: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_14[0]\n4573:             t_dim_inline1813__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_t_inline1243__phi_v4, 0)\n4574:             for tile_base_inline1799__idx_v0 in pl.range(0, t_dim_inline1813__ssa_v0, 512):\n4575:                 tile_rows_inline1798__ssa_v0: pl.Scalar[pl.INDEX] = pl.min(t_dim_inline1813__ssa_v0 - tile_base_inline1799__idx_v0, 512)\n4576:                 with pl.scope():\n4577:                     x_view_inline1797__ssa_v0: pl.Tensor[[t_dim_inline1813__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_89\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(x_normed_t_inline1243__phi_v4, [t_dim_inline1813__ssa_v0, 4096])\n4578:                     qr_t_matmul_inline1793__ssa_v0: pl.Scalar[pl.INDEX] = (tile_rows_inline1798__ssa_v0 + 15) // 16 * 16\n4579:                     qproj_t_matmul_inline1791__ssa_v0: pl.Scalar[pl.INDEX] = (tile_rows_inline1798__ssa_v0 + 15) // 16 * 16\n4580:                     qproj_full_rows_inline1804__ssa_v0: pl.Scalar[pl.INDEX] = tile_rows_inline1798__ssa_v0 // 64 * 64\n4581:                     qr_fp32_inline1834__ssa_v0: pl.Tensor[[qr_t_matmul_inline1793__ssa_v0, 1024], pl.FP32, pl.MemRef(\"mem_ddr_105\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([qr_t_matmul_inline1793__ssa_v0, 1024], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4582:                     qr_fp32_inline1834__rv_v2: pl.Tensor[[qr_t_matmul_inline1793__ssa_v0, 1024], pl.FP32, pl.MemRef(\"mem_ddr_106\", pl.const(0, pl.INT64), 0)] = self.qr_proj_seed(qr_fp32_inline1834__ssa_v0, qr_t_matmul_inline1793__ssa_v0, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar]})\n4583:                     ret__tmp_v0_15: pl.Tuple[pl.Tensor[[qr_t_matmul_inline1793__ssa_v0, 1024], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qr_proj_matmul_spmd, qr_fp32_inline1834__rv_v2, qr_t_matmul_inline1793__ssa_v0, tile_rows_inline1798__ssa_v0, tile_base_inline1799__idx_v0, x_view_inline1797__ssa_v0, wq_a__ssa_v0, core_num=16, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.input]})\n4584:                     qr_fp32_inline1834__rv_v7: pl.Tensor[[qr_t_matmul_inline1793__ssa_v0, 1024], pl.FP32, pl.MemRef(\"mem_ddr_107\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_15[0]\n4585:                     tid__ssa_v13: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_15[1]\n4586:                     qr_view_inline1775__ssa_v0: pl.Tensor[[t_dim_inline1813__ssa_v0, 1024], pl.INT8, pl.MemRef(\"mem_ddr_95\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(qr_inline1255__ssa_v0, [t_dim_inline1813__ssa_v0, 1024])\n4587:                     qr_scale_view_inline1796__ssa_v0: pl.Tensor[[t_dim_inline1813__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_96\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(qr_scale_inline1310__ssa_v0, [t_dim_inline1813__ssa_v0, 1])\n4588:                     qr_i8_matmul_inline1787__ssa_v0: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1024], pl.INT8, pl.MemRef(\"mem_ddr_108\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([qproj_t_matmul_inline1791__ssa_v0, 1024], dtype=pl.INT8, layout=pl.TensorLayout.ND)\n4589:                     qr_scale_pad_store_inline1814__ssa_v0: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_109\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([qproj_t_matmul_inline1791__ssa_v0, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND, manual_dep=True)\n4590:                     qr_token_tiles_inline1878__ssa_v0: pl.Scalar[pl.INDEX] = (tile_rows_inline1798__ssa_v0 + 7) // 8\n4591:                     ret__tmp_v0_16: pl.Tuple[pl.Scalar[pl.INDEX], pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1], pl.FP32], pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1024], pl.INT8], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qr_rms_norm_quant_spmd, tile_rows_inline1798__ssa_v0, tile_base_inline1799__idx_v0, qr_fp32_inline1834__rv_v7, gamma_cq__ssa_v0, qr_scale_pad_store_inline1814__ssa_v0, qr_scale_view_inline1796__ssa_v0, qr_i8_matmul_inline1787__ssa_v0, qr_view_inline1775__ssa_v0, core_num=qr_token_tiles_inline1878__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.inout]})\n4592:                     out_tg_inline1826__ssa_v0: pl.Scalar[pl.INDEX] = ret__tmp_v0_16[0]\n4593:                     qr_scale_pad_store_inline1814__ssa_v1: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_110\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_16[1]\n4594:                     qr_i8_matmul_inline1787__rv_v2: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1024], pl.INT8, pl.MemRef(\"mem_ddr_111\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_16[2]\n4595:                     tid__ssa_v14: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_16[3]\n4596:                     q_proj_i32_inline1835__ssa_v0: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 32768], pl.INT32, pl.MemRef(\"mem_ddr_112\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([qproj_t_matmul_inline1791__ssa_v0, 32768], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4597:                     q_proj_i32_inline1835__rv_v5: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 32768], pl.INT32, pl.MemRef(\"mem_ddr_113\", pl.const(0, pl.INT64), 0)] = self.qproj_matmul_spmd(q_proj_i32_inline1835__ssa_v0, qproj_full_rows_inline1804__ssa_v0, qr_i8_matmul_inline1787__rv_v2, wq_b__ssa_v0, qproj_t_matmul_inline1791__ssa_v0, tile_rows_inline1798__ssa_v0, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.scalar], \"core_num\": 64})\n4598:                     q_flat_inline1856__ssa_v0: pl.Tensor[[t_dim_inline1813__ssa_v0, 32768], pl.BF16, pl.MemRef(\"mem_ddr_60\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(q_inline1246__ssa_v0, [t_dim_inline1813__ssa_v0, 32768])\n4599:                     ret__tmp_v0_17: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qproj_dequant_rms_nope_rope_spmd, out_tg_inline1826__ssa_v0, q_flat_inline1856__ssa_v0, tile_rows_inline1798__ssa_v0, tile_base_inline1799__idx_v0, qr_scale_pad_store_inline1814__ssa_v1, q_cos_il_inline1311__ssa_v0, q_sin_signed_inline1295__ssa_v0, q_swap_idx_inline1313__ssa_v0, q_proj_i32_inline1835__rv_v5, wq_b_scale__ssa_v0, core_num=16, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input]})\n4600:                     tid__ssa_v15: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_17[0]\n4601:             t_dim_inline1923__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_full_inline1240__rv_v5, 0)\n4602:             for tile_base_inline1954__idx_v0 in pl.range(0, t_dim_inline1923__ssa_v0, 512):\n4603:                 tile_rows_inline1928__ssa_v0: pl.Scalar[pl.INDEX] = pl.min(t_dim_inline1923__ssa_v0 - tile_base_inline1954__idx_v0, 512)\n4604:                 with pl.scope():\n4605:                     x_view_inline1914__ssa_v0: pl.Tensor[[t_dim_inline1923__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_91\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(x_normed_full_inline1240__rv_v5, [t_dim_inline1923__ssa_v0, 4096])\n4606:                     t_matmul_inline1930__ssa_v0: pl.Scalar[pl.INDEX] = (tile_rows_inline1928__ssa_v0 + 15) // 16 * 16\n4607:                     kv_fp32_inline1920__ssa_v0: pl.Tensor[[t_matmul_inline1930__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_114\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_matmul_inline1930__ssa_v0, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4608:                     kv_fp32_inline1920__rv_v2: pl.Tensor[[t_matmul_inline1930__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_115\", pl.const(0, pl.INT64), 0)] = self.kv_proj_seed(kv_fp32_inline1920__ssa_v0, t_matmul_inline1930__ssa_v0, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar]})\n4609:                     ret__tmp_v0_18: pl.Tuple[pl.Tensor[[t_matmul_inline1930__ssa_v0, 512], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.kv_proj_matmul_spmd, kv_fp32_inline1920__rv_v2, t_matmul_inline1930__ssa_v0, tile_rows_inline1928__ssa_v0, tile_base_inline1954__idx_v0, x_view_inline1914__ssa_v0, wkv__ssa_v0, deps=[late_dep_inline1297__ssa_v0], core_num=32, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.input]})\n4610:                     kv_fp32_inline1920__rv_v7: pl.Tensor[[t_matmul_inline1930__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_116\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_18[0]\n4611:                     _kv_tid_inline1935__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_18[1]\n4612:                     kv_view_inline1909__ssa_v0: pl.Tensor[[t_dim_inline1923__ssa_v0, 512], pl.BF16, pl.MemRef(\"mem_ddr_94\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_full_inline1265__ssa_v0, [t_dim_inline1923__ssa_v0, 512])\n4613:                     kv_token_tiles_inline1972__ssa_v0: pl.Scalar[pl.INDEX] = (tile_rows_inline1928__ssa_v0 + 15) // 16\n4614:                     self.kv_rms_norm_rope_spmd(tile_rows_inline1928__ssa_v0, tile_base_inline1954__idx_v0, kv_fp32_inline1920__rv_v7, kv_view_inline1909__ssa_v0, gamma_ckv__ssa_v0, kv_cos_il_inline1258__ssa_v0, kv_sin_signed_inline1301__ssa_v0, kv_swap_idx_inline1305__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.inout, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input], \"core_num\": kv_token_tiles_inline1972__ssa_v0})\n4615:             ori_block_num_inline1291__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(kv_cache__ssa_v0, 0)\n4616:             kv_cache_flat_inline1312__ssa_v0: pl.Tensor[[ori_block_num_inline1291__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16, pl.MemRef(\"mem_ddr_33\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_cache__ssa_v0, [ori_block_num_inline1291__ssa_v0 * 32, 512])\n4617:             ret__tmp_v0_19: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.csa_cache_writeback_spmd, kv_cache_flat_inline1312__ssa_v0, ori_slot_mapping__ssa_v0, kv_full_inline1265__ssa_v0, core_num=kv_wb_blocks_inline1274__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input, pl.adir.input]})\n4618:             ori_cache_write_tid_inline1279__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_19[0]\n4619:             cmp_positions_inline1320__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0], pl.INT32, pl.MemRef(\"mem_ddr_47\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(position_ids__ssa_v0, [kv_dim_inline1261__ssa_v0])\n4620:             cmp_slots_inline1296__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0], pl.INT64, pl.MemRef(\"mem_ddr_42\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(cmp_slot_mapping__ssa_v0, [kv_dim_inline1261__ssa_v0])\n4621:             cmp_state_slots_inline1247__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0], pl.INT64, pl.MemRef(\"mem_ddr_44\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(state_slot_mapping__ssa_v0, [kv_dim_inline1261__ssa_v0])\n4622:             idx_slots_inline1322__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0], pl.INT64, pl.MemRef(\"mem_ddr_43\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_slot_mapping__ssa_v0, [kv_dim_inline1261__ssa_v0])\n4623:             idx_positions_inline1323__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0], pl.INT32, pl.MemRef(\"mem_ddr_46\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(position_ids_local__ssa_v0, [t_dim_inline1251__ssa_v0])\n4624:             inner_state_slots_inline1257__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0], pl.INT64, pl.MemRef(\"mem_ddr_45\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(inner_state_slot_mapping__ssa_v0, [kv_dim_inline1261__ssa_v0])\n4625:             cmp_state_table_inline1275__ssa_v0: pl.Tensor[[kv_b_dim_inline1264__ssa_v0, 4], pl.INT32, pl.MemRef(\"mem_ddr_22\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(compress_state_block_table__ssa_v0, [kv_b_dim_inline1264__ssa_v0, 4])\n4626:             inner_state_table_inline1324__ssa_v0: pl.Tensor[[kv_b_dim_inline1264__ssa_v0, 4], pl.INT32, pl.MemRef(\"mem_ddr_32\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(inner_compress_state_block_table__ssa_v0, [kv_b_dim_inline1264__ssa_v0, 4])\n4627:             cmp_out_inline1299__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_117\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4628:             b_dim_inline2018__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(cmp_state_table_inline1275__ssa_v0, 0)\n4629:             bs_inline2038__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_full_inline1240__rv_v5, 0)\n4630:             s_dim_inline2020__ssa_v0: pl.Scalar[pl.INDEX] = bs_inline2038__ssa_v0 // b_dim_inline2018__ssa_v0\n4631:             t_matmul_inline2013__ssa_v0: pl.Scalar[pl.INDEX] = (bs_inline2038__ssa_v0 + 15) // 16 * 16\n4632:             rms_blocks_inline2061__ssa_v0: pl.Scalar[pl.INDEX] = (bs_inline2038__ssa_v0 + 15) // 16\n4633:             x_flat_inline2021__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_118\", pl.const(0, pl.INT64), 0)] = x_normed_full_inline1240__rv_v5\n4634:             cmp4_kv_proj_pad_inline2031__ssa_v0: pl.Tensor[[512, 1024], pl.FP32, pl.MemRef(\"mem_ddr_119\", pl.const(0, pl.INT64), 2097152)] = pl.tensor.create([512, 1024], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4635:             cmp4_score_proj_pad_inline2019__ssa_v0: pl.Tensor[[512, 1024], pl.FP32, pl.MemRef(\"mem_ddr_120\", pl.const(0, pl.INT64), 2097152)] = pl.tensor.create([512, 1024], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4636:             compress_state_block_num_inline2051__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(compress_state__ssa_v0, 0)\n4637:             cmp_block_num_inline2055__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(cmp_kv__ssa_v0, 0)\n4638:             compress_state_flat_inline2023__ssa_v0: pl.Tensor[[compress_state_block_num_inline2051__ssa_v0 * pl.const(2, pl.INDEX), 2048], pl.FP32, pl.MemRef(\"mem_ddr_21\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(compress_state__ssa_v0, [compress_state_block_num_inline2051__ssa_v0 * 2, 2048])\n4639:             kv_flat_inline2039__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_121\", pl.const(0, pl.INT64), 0)] = cmp_out_inline1299__ssa_v0\n4640:             cmp_kv_cache_flat_inline2036__ssa_v0: pl.Tensor[[cmp_block_num_inline2055__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16, pl.MemRef(\"mem_ddr_34\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(cmp_kv__ssa_v0, [cmp_block_num_inline2055__ssa_v0 * 32, 512])\n4641:             ret__tmp_v0_20: pl.Tuple[pl.Tensor[[512, 1024], pl.FP32], pl.Tensor[[512, 1024], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.kv_score_proj_spmd, bs_inline2038__ssa_v0, x_flat_inline2021__ssa_v0, cmp_wkv__ssa_v0, cmp_wgate__ssa_v0, cmp4_kv_proj_pad_inline2031__ssa_v0, cmp4_score_proj_pad_inline2019__ssa_v0, deps=[late_dep_inline1297__ssa_v0], core_num=t_matmul_inline2013__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing]})\n4642:             cmp4_kv_proj_pad_inline2031__ssa_v1: pl.Tensor[[512, 1024], pl.FP32, pl.MemRef(\"mem_ddr_122\", pl.const(0, pl.INT64), 2097152)] = ret__tmp_v0_20[0]\n4643:             cmp4_score_proj_pad_inline2019__ssa_v1: pl.Tensor[[512, 1024], pl.FP32, pl.MemRef(\"mem_ddr_123\", pl.const(0, pl.INT64), 2097152)] = ret__tmp_v0_20[1]\n4644:             _kv_score_tid_inline2015__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_20[2]\n4645:             pooled_kv_inline2008__ssa_v0: pl.Tensor[[512, 512], pl.FP32, pl.MemRef(\"mem_ddr_124\", pl.const(0, pl.INT64), 1048576)] = pl.tensor.create([512, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4646:             ret__tmp_v0_21: pl.Tuple[pl.Tensor[[512, 512], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.scatter_softmax_pool_spmd, cmp_positions_inline1320__ssa_v0, s_dim_inline2020__ssa_v0, pooled_kv_inline2008__ssa_v0, cmp4_score_proj_pad_inline2019__ssa_v1, cmp_ape__ssa_v0, cmp4_kv_proj_pad_inline2031__ssa_v1, cmp_state_table_inline1275__ssa_v0, compress_state_flat_inline2023__ssa_v0, deps=[_kv_score_tid_inline2015__ssa_v0], core_num=b_dim_inline2018__ssa_v0, attrs={\"arg_directions\": [pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input]})\n4647:             pooled_kv_inline2008__rv_v2: pl.Tensor[[512, 512], pl.FP32, pl.MemRef(\"mem_ddr_125\", pl.const(0, pl.INT64), 1048576)] = ret__tmp_v0_21[0]\n4648:             pool_tid_inline1994__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_21[1]\n4649:             ret__tmp_v0_22: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.compress_state_commit_spmd, compress_state_flat_inline2023__ssa_v0, s_dim_inline2020__ssa_v0, cmp_state_slots_inline1247__ssa_v0, cmp_positions_inline1320__ssa_v0, cmp4_kv_proj_pad_inline2031__ssa_v1, cmp4_score_proj_pad_inline2019__ssa_v1, cmp_ape__ssa_v0, deps=[pool_tid_inline1994__ssa_v0], core_num=b_dim_inline2018__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input]})\n4650:             tid__ssa_v16: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_22[0]\n4651:             normed_kv_inline2016__ssa_v0: pl.Tensor[[512, 512], pl.FP32, pl.MemRef(\"mem_ddr_126\", pl.const(0, pl.INT64), 1048576)] = pl.tensor.create([512, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4652:             norm_w_2d_inline2060__ssa_v0: pl.Tensor[[1, 512], pl.BF16, pl.MemRef(\"mem_ddr_20\", pl.const(0, pl.INT64), 1024)] = pl.tensor.reshape(cmp_norm_w__ssa_v0, [1, 512])\n4653:             ret__tmp_v0_23: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.rmsnorm_rope_cache_write_spmd, bs_inline2038__ssa_v0, cmp_cos_il_full_inline1249__rv_v2, cmp_sin_signed_full_inline1263__rv_v2, pooled_kv_inline2008__rv_v2, normed_kv_inline2016__ssa_v0, norm_w_2d_inline2060__ssa_v0, cmp_kv_cache_flat_inline2036__ssa_v0, kv_flat_inline2039__ssa_v0, cmp_slots_inline1296__ssa_v0, deps=[pool_tid_inline1994__ssa_v0], core_num=rms_blocks_inline2061__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing, pl.adir.input]})\n4654:             cache_write_tid_inline2062__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_23[0]\n4655:             cmp_out_inline1299__ssa_v1: pl.Tensor[[kv_dim_inline1261__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_127\", pl.const(0, pl.INT64), 0)] = cmp_out_inline1299__ssa_v0\n4656:             cmp_cache_write_tid_inline1237__ssa_v0: pl.Scalar[pl.TASK_ID] = cache_write_tid_inline2062__ssa_v0\n4657:             cache_ready_dep_inline1304__ssa_v0: pl.Scalar[pl.TASK_ID] = pl.system.task_dummy(deps=[ori_cache_write_tid_inline1279__ssa_v0, cmp_cache_write_tid_inline1237__ssa_v0])\n4658:             idx_kv_unused_inline1241__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 128], pl.FP32, pl.MemRef(\"mem_ddr_128\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 128], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4659:             b_dim_inline2158__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(inner_state_table_inline1324__ssa_v0, 0)\n4660:             bs_inline2140__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_full_inline1240__rv_v5, 0)\n4661:             s_dim_inline2127__ssa_v0: pl.Scalar[pl.INDEX] = bs_inline2140__ssa_v0 // b_dim_inline2158__ssa_v0\n4662:             t_matmul_inline2119__ssa_v0: pl.Scalar[pl.INDEX] = (bs_inline2140__ssa_v0 + 15) // 16 * 16\n4663:             rms_blocks_inline2124__ssa_v0: pl.Scalar[pl.INDEX] = (bs_inline2140__ssa_v0 + 15) // 16\n4664:             x_flat_inline2162__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_129\", pl.const(0, pl.INT64), 0)] = x_normed_full_inline1240__rv_v5\n4665:             kv_proj_pad_inline2129__ssa_v0: pl.Tensor[[512, 256], pl.FP32, pl.MemRef(\"mem_ddr_130\", pl.const(0, pl.INT64), 524288)] = pl.tensor.create([512, 256], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4666:             score_proj_pad_inline2143__ssa_v0: pl.Tensor[[512, 256], pl.FP32, pl.MemRef(\"mem_ddr_131\", pl.const(0, pl.INT64), 524288)] = pl.tensor.create([512, 256], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4667:             compress_state_block_num_inline2109__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(inner_compress_state__ssa_v0, 0)\n4668:             idx_block_num_inline2101__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(idx_kv_cache__ssa_v0, 0)\n4669:             compress_state_flat_inline2139__ssa_v0: pl.Tensor[[compress_state_block_num_inline2109__ssa_v0 * pl.const(2, pl.INDEX), 512], pl.FP32, pl.MemRef(\"mem_ddr_31\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(inner_compress_state__ssa_v0, [compress_state_block_num_inline2109__ssa_v0 * 2, 512])\n4670:             kv_flat_inline2098__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 128], pl.FP32, pl.MemRef(\"mem_ddr_132\", pl.const(0, pl.INT64), 0)] = idx_kv_unused_inline1241__ssa_v0\n4671:             idx_kv_cache_flat_inline2161__ssa_v0: pl.Tensor[[idx_block_num_inline2101__ssa_v0 * pl.const(32, pl.INDEX), 128], pl.INT8, pl.MemRef(\"mem_ddr_36\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_kv_cache__ssa_v0, [idx_block_num_inline2101__ssa_v0 * 32, 128])\n4672:             idx_kv_scale_flat_inline2116__ssa_v0: pl.Tensor[[idx_block_num_inline2101__ssa_v0 * pl.const(32, pl.INDEX), 1], pl.FP32, pl.MemRef(\"mem_ddr_37\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_kv_scale__ssa_v0, [idx_block_num_inline2101__ssa_v0 * 32, 1])\n4673:             ret__tmp_v0_24: pl.Tuple[pl.Tensor[[512, 256], pl.FP32], pl.Tensor[[512, 256], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.kv_score_proj_spmd_0, bs_inline2140__ssa_v0, x_flat_inline2162__ssa_v0, inner_wkv__ssa_v0, inner_wgate__ssa_v0, kv_proj_pad_inline2129__ssa_v0, score_proj_pad_inline2143__ssa_v0, deps=[late_dep_inline1297__ssa_v0], core_num=t_matmul_inline2119__ssa_v0 // 2, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing]})\n4674:             kv_proj_pad_inline2129__ssa_v1: pl.Tensor[[512, 256], pl.FP32, pl.MemRef(\"mem_ddr_133\", pl.const(0, pl.INT64), 524288)] = ret__tmp_v0_24[0]\n4675:             score_proj_pad_inline2143__ssa_v1: pl.Tensor[[512, 256], pl.FP32, pl.MemRef(\"mem_ddr_134\", pl.const(0, pl.INT64), 524288)] = ret__tmp_v0_24[1]\n4676:             _kv_score_tid_inline2110__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_24[2]\n4677:             pooled_kv_inline2131__ssa_v0: pl.Tensor[[512, 128], pl.FP32, pl.MemRef(\"mem_ddr_135\", pl.const(0, pl.INT64), 262144)] = pl.tensor.create([512, 128], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4678:             ret__tmp_v0_25: pl.Tuple[pl.Tensor[[512, 128], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.scatter_softmax_pool_spmd_0, cmp_positions_inline1320__ssa_v0, s_dim_inline2127__ssa_v0, pooled_kv_inline2131__ssa_v0, score_proj_pad_inline2143__ssa_v1, inner_ape__ssa_v0, kv_proj_pad_inline2129__ssa_v1, inner_state_table_inline1324__ssa_v0, compress_state_flat_inline2139__ssa_v0, deps=[_kv_score_tid_inline2110__ssa_v0], core_num=b_dim_inline2158__ssa_v0, attrs={\"arg_directions\": [pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input]})\n4679:             pooled_kv_inline2131__rv_v2: pl.Tensor[[512, 128], pl.FP32, pl.MemRef(\"mem_ddr_136\", pl.const(0, pl.INT64), 262144)] = ret__tmp_v0_25[0]\n4680:             pool_tid_inline2128__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_25[1]\n4681:             ret__tmp_v0_26: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.compress_state_commit_spmd_0, compress_state_flat_inline2139__ssa_v0, s_dim_inline2127__ssa_v0, inner_state_slots_inline1257__ssa_v0, cmp_positions_inline1320__ssa_v0, kv_proj_pad_inline2129__ssa_v1, score_proj_pad_inline2143__ssa_v1, inner_ape__ssa_v0, deps=[pool_tid_inline2128__ssa_v0], core_num=b_dim_inline2158__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input]})\n4682:             tid__ssa_v17: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_26[0]\n4683:             normed_kv_inline2164__ssa_v0: pl.Tensor[[512, 128], pl.BF16, pl.MemRef(\"mem_ddr_137\", pl.const(0, pl.INT64), 131072)] = pl.tensor.create([512, 128], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4684:             norm_w_2d_inline2173__ssa_v0: pl.Tensor[[1, 128], pl.BF16, pl.MemRef(\"mem_ddr_30\", pl.const(0, pl.INT64), 256)] = pl.tensor.reshape(inner_norm_w__ssa_v0, [1, 128])\n4685:             ret__tmp_v0_27: pl.Tuple[pl.Tensor[[512, 128], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.rmsnorm_rope_spmd, bs_inline2140__ssa_v0, cmp_cos_il_full_inline1249__rv_v2, cmp_sin_signed_full_inline1263__rv_v2, pooled_kv_inline2131__rv_v2, normed_kv_inline2164__ssa_v0, norm_w_2d_inline2173__ssa_v0, deps=[pool_tid_inline2128__ssa_v0], core_num=rms_blocks_inline2124__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.input]})\n4686:             normed_kv_inline2164__ssa_v4: pl.Tensor[[512, 128], pl.BF16, pl.MemRef(\"mem_ddr_138\", pl.const(0, pl.INT64), 131072)] = ret__tmp_v0_27[0]\n4687:             rms_tid_inline2093__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_27[1]\n4688:             kv_final_inline2118__ssa_v0: pl.Tensor[[512, 128], pl.FP32, pl.MemRef(\"mem_ddr_139\", pl.const(0, pl.INT64), 262144)] = pl.tensor.create([512, 128], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4689:             ret__tmp_v0_28: pl.Tuple[pl.Tensor[[512, 128], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.kv_hadamard_spmd, normed_kv_inline2164__ssa_v4, kv_final_inline2118__ssa_v0, hadamard_idx__ssa_v0, deps=[rms_tid_inline2093__ssa_v0], core_num=rms_blocks_inline2124__ssa_v0, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.input]})\n4690:             kv_final_inline2118__rv_v2: pl.Tensor[[512, 128], pl.FP32, pl.MemRef(\"mem_ddr_140\", pl.const(0, pl.INT64), 262144)] = ret__tmp_v0_28[0]\n4691:             hadamard_tid_inline2075__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_28[1]\n4692:             ret__tmp_v0_29: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.kv_and_cache_write_spmd, bs_inline2140__ssa_v0, kv_final_inline2118__rv_v2, idx_kv_cache_flat_inline2161__ssa_v0, kv_flat_inline2098__ssa_v0, idx_slots_inline1322__ssa_v0, idx_kv_scale_flat_inline2116__ssa_v0, deps=[hadamard_tid_inline2075__ssa_v0], core_num=rms_blocks_inline2124__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing, pl.adir.input, pl.adir.output_existing]})\n4693:             _write_tid_inline2106__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_29[0]\n4694:             idx_cache_write_tid_inline1316__ssa_v0: pl.Scalar[pl.TASK_ID] = _write_tid_inline2106__ssa_v0\n4695:             bs_inline2301__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_t_inline1243__phi_v4, 0)\n4696:             bs_heads_inline2228__ssa_v0: pl.Scalar[pl.INDEX] = bs_inline2301__ssa_v0 * 64\n4697:             row_blocks_inline2258__ssa_v0: pl.Scalar[pl.INDEX] = (bs_inline2301__ssa_v0 + 15) // 16\n4698:             qr_acc_pad_inline2225__ssa_v0: pl.Tensor[[256, 8192], pl.INT32, pl.MemRef(\"mem_ddr_141\", pl.const(0, pl.INT64), 8388608)] = pl.tensor.create([256, 8192], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4699:             ret__tmp_v0_30: pl.Tuple[pl.Tensor[[256, 8192], pl.INT32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.idx_qr_proj_matmul_spmd, bs_inline2301__ssa_v0, qr_acc_pad_inline2225__ssa_v0, qr_inline1255__ssa_v0, idx_wq_b__ssa_v0, core_num=row_blocks_inline2258__ssa_v0 * 8, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.input, pl.adir.input]})\n4700:             qr_acc_pad_inline2225__rv_v2: pl.Tensor[[256, 8192], pl.INT32, pl.MemRef(\"mem_ddr_142\", pl.const(0, pl.INT64), 8388608)] = ret__tmp_v0_30[0]\n4701:             tid__ssa_v18: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_30[1]\n4702:             qr_proj_inline2268__ssa_v0: pl.Tensor[[bs_inline2301__ssa_v0, 8192], pl.FP32, pl.MemRef(\"mem_ddr_143\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([bs_inline2301__ssa_v0, 8192], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4703:             ret__tmp_v0_31: pl.Tuple[pl.Tensor[[bs_inline2301__ssa_v0, 8192], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.idx_qr_proj_dequant_spmd, idx_wq_b_scale__ssa_v0, qr_proj_inline2268__ssa_v0, bs_inline2301__ssa_v0, qr_acc_pad_inline2225__rv_v2, qr_scale_inline1310__ssa_v0, core_num=8, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input]})\n4704:             qr_proj_inline2268__rv_v2: pl.Tensor[[bs_inline2301__ssa_v0, 8192], pl.FP32, pl.MemRef(\"mem_ddr_144\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_31[0]\n4705:             tid__ssa_v19: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_31[1]\n4706:             qr_proj_flat_inline2295__ssa_v0: pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.FP32, pl.MemRef(\"mem_ddr_144\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(qr_proj_inline2268__rv_v2, [bs_heads_inline2228__ssa_v0, 128])\n4707:             qr_bf16_inline2223__ssa_v0: pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.BF16, pl.MemRef(\"mem_ddr_145\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([bs_heads_inline2228__ssa_v0, 128], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4708:             rope_swap_idx_t_inline2189__ssa_v0: pl.Tensor[[32, 64], pl.INT32, pl.MemRef(\"mem_ddr_146\", pl.const(0, pl.INT64), 8192)] = pl.tensor.create([32, 64], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4709:             ret__tmp_v0_32: pl.Tuple[pl.Tensor[[32, 64], pl.INT32], pl.Scalar[pl.TASK_ID]] = pl.submit(self.qr_rope_swap_idx, rope_swap_idx_t_inline2189__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.output_existing]})\n4710:             rope_swap_idx_t_inline2189__ssa_v1: pl.Tensor[[32, 64], pl.INT32, pl.MemRef(\"mem_ddr_147\", pl.const(0, pl.INT64), 8192)] = ret__tmp_v0_32[0]\n4711:             tid__ssa_v1: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_32[1]\n4712:             ret__tmp_v0_33: pl.Tuple[pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qr_rope_spmd, rope_swap_idx_t_inline2189__ssa_v1, idx_cos_il_inline1282__rv_v2, idx_sin_signed_inline1307__rv_v2, qr_proj_flat_inline2295__ssa_v0, qr_bf16_inline2223__ssa_v0, core_num=bs_heads_inline2228__ssa_v0 // 32, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing]})\n4713:             qr_bf16_inline2223__ssa_v1: pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.BF16, pl.MemRef(\"mem_ddr_148\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_33[0]\n4714:             tid__ssa_v20: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_33[1]\n4715:             qh_acc_gm_inline2179__ssa_v0: pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.FP32, pl.MemRef(\"mem_ddr_149\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([bs_heads_inline2228__ssa_v0, 128], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4716:             ret__tmp_v0_34: pl.Tuple[pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qr_hadamard_matmul_spmd, qr_bf16_inline2223__ssa_v1, hadamard_idx__ssa_v0, qh_acc_gm_inline2179__ssa_v0, core_num=bs_heads_inline2228__ssa_v0 // 64, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.input, pl.adir.output_existing]})\n4717:             qh_acc_gm_inline2179__ssa_v1: pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.FP32, pl.MemRef(\"mem_ddr_150\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_34[0]\n4718:             tid__ssa_v21: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_34[1]\n4719:             qr_hadamard_i8_inline2177__ssa_v0: pl.Tensor[[16384, 128], pl.INT8, pl.MemRef(\"mem_ddr_151\", pl.const(0, pl.INT64), 2097152)] = pl.tensor.create([16384, 128], dtype=pl.INT8, layout=pl.TensorLayout.ND)\n4720:             qr_hadamard_scale_dq_inline2234__ssa_v0: pl.Tensor[[16384, 1], pl.FP32, pl.MemRef(\"mem_ddr_152\", pl.const(0, pl.INT64), 65536)] = pl.tensor.create([16384, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4721:             ret__tmp_v0_35: pl.Tuple[pl.Tensor[[16384, 1], pl.FP32], pl.Tensor[[16384, 128], pl.INT8], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qr_hadamard_quant_spmd, qh_acc_gm_inline2179__ssa_v1, qr_hadamard_scale_dq_inline2234__ssa_v0, qr_hadamard_i8_inline2177__ssa_v0, core_num=bs_heads_inline2228__ssa_v0 // 64, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.output_existing]})\n4722:             qr_hadamard_scale_dq_inline2234__ssa_v1: pl.Tensor[[16384, 1], pl.FP32, pl.MemRef(\"mem_ddr_153\", pl.const(0, pl.INT64), 65536)] = ret__tmp_v0_35[0]\n4723:             qr_hadamard_i8_inline2177__rv_v2: pl.Tensor[[16384, 128], pl.INT8, pl.MemRef(\"mem_ddr_154\", pl.const(0, pl.INT64), 2097152)] = ret__tmp_v0_35[1]\n4724:             qh_quant_tid_inline2182__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_35[2]\n4725:             x_flat_inline2242__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_155\", pl.const(0, pl.INT64), 0)] = x_normed_t_inline1243__phi_v4\n4726:             weights_inline2244__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_156\", pl.const(0, pl.INT64), 65536)] = pl.tensor.create([256, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4727:             weights_partial_inline2245__ssa_v0: pl.Tensor[[1024, 64], pl.FP32, pl.MemRef(\"mem_ddr_157\", pl.const(0, pl.INT64), 262144)] = pl.tensor.create([1024, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4728:             ret__tmp_v0_36: pl.Tuple[pl.Tensor[[1024, 64], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.weights_proj_spmd, bs_inline2301__ssa_v0, x_flat_inline2242__ssa_v0, weights_proj__ssa_v0, weights_partial_inline2245__ssa_v0, deps=[late_dep_inline1297__ssa_v0], core_num=row_blocks_inline2258__ssa_v0 * 4, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.output_existing]})\n4729:             weights_partial_inline2245__ssa_v1: pl.Tensor[[1024, 64], pl.FP32, pl.MemRef(\"mem_ddr_158\", pl.const(0, pl.INT64), 262144)] = ret__tmp_v0_36[0]\n4730:             _weights_tid_inline2286__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_36[1]\n4731:             ret__tmp_v0_37: pl.Tuple[pl.Tensor[[256, 64], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.weights_proj_reduce_spmd, weights_partial_inline2245__ssa_v1, weights_inline2244__ssa_v0, core_num=row_blocks_inline2258__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing]})\n4732:             weights_inline2244__ssa_v1: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_159\", pl.const(0, pl.INT64), 65536)] = ret__tmp_v0_37[0]\n4733:             weights_tid_inline2256__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_37[1]\n4734:             bs_inline61_inline2238__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(idx_positions_inline1323__ssa_v0, 0)\n4735:             b_dim_inline57_inline2261__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(idx_block_table__ssa_v0, 0)\n4736:             idx_block_num_inline53_inline2264__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(idx_kv_cache__ssa_v0, 0)\n4737:             idx_table_len_inline55_inline2193__ssa_v0: pl.Scalar[pl.INDEX] = b_dim_inline57_inline2261__ssa_v0 * 8192\n4738:             kv_cache_i8_flat_inline46_inline2265__ssa_v0: pl.Tensor[[idx_block_num_inline53_inline2264__ssa_v0 * pl.const(32, pl.INDEX), 128], pl.INT8, pl.MemRef(\"mem_ddr_36\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_kv_cache__ssa_v0, [idx_block_num_inline53_inline2264__ssa_v0 * 32, 128])\n4739:             kv_scale_flat_inline50_inline2214__ssa_v0: pl.Tensor[[idx_block_num_inline53_inline2264__ssa_v0 * pl.const(32, pl.INDEX), 1], pl.FP32, pl.MemRef(\"mem_ddr_37\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_kv_scale__ssa_v0, [idx_block_num_inline53_inline2264__ssa_v0 * 32, 1])\n4740:             idx_block_table_flat_inline47_inline2186__ssa_v0: pl.Tensor[[idx_table_len_inline55_inline2193__ssa_v0], pl.INT32, pl.MemRef(\"mem_ddr_38\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_block_table__ssa_v0, [idx_table_len_inline55_inline2193__ssa_v0])\n4741:             pair_arena_inline71_inline2266__ssa_v0: pl.Tensor[[4192, 1024], pl.FP32, pl.MemRef(\"mem_ddr_160\", pl.const(0, pl.INT64), 17170432)] = pl.tensor.create([4192, 1024], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4742:             with pl.scope():\n4743:                 score_arena_inline44_inline2267__ssa_v0: pl.Tensor[[bs_inline61_inline2238__ssa_v0, 262144], pl.FP32, pl.MemRef(\"mem_ddr_161\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([bs_inline61_inline2238__ssa_v0, 262144], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4744:                 gm_pipe_buffer_0: pl.Tensor[[1], pl.FP32, pl.MemRef(\"mem_ddr_162\", pl.const(0, pl.INT64), 4)] = pl.tensor.create([1], dtype=pl.FP32, layout=pl.TensorLayout.ND, manual_dep=True)\n4745:                 ret__tmp_v0_38: pl.Tuple[pl.Tensor[[bs_inline61_inline2238__ssa_v0, 262144], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.indexer_score_leaf_wave_spmd, idx_positions_inline1323__ssa_v0, score_arena_inline44_inline2267__ssa_v0, kv_seq_lens__ssa_v0, qr_hadamard_i8_inline2177__rv_v2, qr_hadamard_scale_dq_inline2234__ssa_v1, weights_inline2244__ssa_v1, idx_block_table_flat_inline47_inline2186__ssa_v0, kv_cache_i8_flat_inline46_inline2265__ssa_v0, kv_scale_flat_inline50_inline2214__ssa_v0, gm_pipe_buffer_0, deps=[qh_quant_tid_inline2182__ssa_v0, weights_tid_inline2256__ssa_v0, idx_cache_write_tid_inline1316__ssa_v0], core_num=24, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing]})\n4746:                 score_arena_inline44_inline2267__rv_v2: pl.Tensor[[bs_inline61_inline2238__ssa_v0, 262144], pl.FP32, pl.MemRef(\"mem_ddr_163\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_38[0]\n4747:                 score_tid_inline45_inline2269__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_38[1]\n4748:                 ret__tmp_v0_39: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.decode_csa_test_indexer_topk_group_wave, idx_positions_inline1323__ssa_v0, kv_seq_lens__ssa_v0, score_arena_inline44_inline2267__rv_v2, pair_arena_inline71_inline2266__ssa_v0, deps=[score_tid_inline45_inline2269__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.inout]})\n4749:                 topk_tid_inline36_inline2174__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_39[0]\n4750:                 ret__tmp_v0_40: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.decode_csa_test_indexer_topk_query_merge, idx_positions_inline1323__ssa_v0, kv_seq_lens__ssa_v0, pair_arena_inline71_inline2266__ssa_v0, idx_topk_scores_inline1271__ssa_v0, idx_topk_inline1280__ssa_v0, deps=[topk_tid_inline36_inline2174__ssa_v0], core_num=bs_inline61_inline2238__ssa_v0, attrs={\"arg_directions\": [pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.output_existing, pl.adir.output_existing]})\n4751:                 _score_tid_inline29_inline2247__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_40[0]\n4752:             idx_topk_scores_inline1271__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_164\", pl.const(0, pl.INT64), 0)] = idx_topk_scores_inline1271__ssa_v0\n4753:             idx_topk_inline1280__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.INT32, pl.MemRef(\"mem_ddr_165\", pl.const(0, pl.INT64), 0)] = idx_topk_inline1280__ssa_v0\n4754:             idx_topk_scores_inline1271__ssa_v2: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_166\", pl.const(0, pl.INT64), 0)] = idx_topk_scores_inline1271__ssa_v1\n4755:             idx_topk_inline1280__ssa_v2: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.INT32, pl.MemRef(\"mem_ddr_167\", pl.const(0, pl.INT64), 0)] = idx_topk_inline1280__ssa_v1\n4756:             ori_block_num_inline2362__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(kv_cache__ssa_v0, 0)\n4757:             t_dim_inline2369__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(q_inline1246__ssa_v0, 0)\n4758:             t_heads_inline2364__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline2369__ssa_v0 * 64\n4759:             t_blk_inline2373__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline2369__ssa_v0 * 320\n4760:             qk_items_inline2347__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline2369__ssa_v0 * 5\n4761:             rope_cs_blocks_inline2380__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline2369__ssa_v0 // 8\n4762:             ori_kv_flat_inline2344__ssa_v0: pl.Tensor[[ori_block_num_inline2362__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16, pl.MemRef(\"mem_ddr_33\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_cache__ssa_v0, [ori_block_num_inline2362__ssa_v0 * 32, 512])\n4763:             ret__tmp_v0_41: pl.Tuple[pl.Tensor[[ori_block_num_inline2362__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.submit(self.kv_touch, ori_kv_flat_inline2344__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.inout]})\n4764:             ori_kv_flat_inline2344__ssa_v1: pl.Tensor[[ori_block_num_inline2362__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16, pl.MemRef(\"mem_ddr_168\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_41[0]\n4765:             tid__ssa_v2: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_41[1]\n4766:             sparse_bias_inline2381__ssa_v0: pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32, pl.MemRef(\"mem_ddr_169\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline2369__ssa_v0, 640], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4767:             cmp_sparse_indices_inline2383__ssa_v0: pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32, pl.MemRef(\"mem_ddr_170\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline2369__ssa_v0, 512], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4768:             valid_block_mask_inline2385__ssa_v0: pl.Tensor[[t_dim_inline2369__ssa_v0, 5], pl.INT32, pl.MemRef(\"mem_ddr_171\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline2369__ssa_v0, 5], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4769:             qk_order_inline2351__ssa_v0: pl.Tensor[[1280], pl.INT32, pl.MemRef(\"mem_ddr_172\", pl.const(0, pl.INT64), 5120)] = pl.tensor.create([1280], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4770:             qk_wcur_inline2412__ssa_v0: pl.Tensor[[1], pl.INT32, pl.MemRef(\"mem_ddr_173\", pl.const(0, pl.INT64), 4)] = pl.tensor.create([1], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4771:             ret__tmp_v0_42: pl.Tuple[pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32], pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.submit(self.csa_slots_build_valid_qk_plan, cmp_sparse_indices_inline2383__ssa_v0, sparse_bias_inline2381__ssa_v0, t_dim_inline2369__ssa_v0, idx_topk_inline1280__ssa_v2, position_ids_t1_inline1288__ssa_v0, valid_block_mask_inline2385__ssa_v0, window_swa_indices__ssa_v0, qk_wcur_inline2412__ssa_v0, qk_order_inline2351__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.input, pl.adir.inout, pl.adir.output_existing]})\n4772:             cmp_sparse_indices_inline2383__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32, pl.MemRef(\"mem_ddr_174\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_42[0]\n4773:             sparse_bias_inline2381__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32, pl.MemRef(\"mem_ddr_175\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_42[1]\n4774:             qk_plan_tid_inline2387__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_42[2]\n4775:             cmp_block_num_inline2376__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(cmp_kv__ssa_v0, 0)\n4776:             cmp_kv_flat_inline2401__ssa_v0: pl.Tensor[[cmp_block_num_inline2376__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16, pl.MemRef(\"mem_ddr_34\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(cmp_kv__ssa_v0, [cmp_block_num_inline2376__ssa_v0 * 32, 512])\n4777:             q_flat_inline2355__ssa_v0: pl.Tensor[[t_heads_inline2364__ssa_v0, 512], pl.BF16, pl.MemRef(\"mem_ddr_60\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(q_inline1246__ssa_v0, [t_heads_inline2364__ssa_v0, 512])\n4778:             sparse_blk_mi_inline2404__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_176\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_blk_inline2373__ssa_v0, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4779:             sparse_blk_li_inline2405__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_177\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_blk_inline2373__ssa_v0, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4780:             sparse_blk_oi_inline2398__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_178\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_blk_inline2373__ssa_v0, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4781:             gm_pipe_buffer_1: pl.Tensor[[1], pl.FP32, pl.MemRef(\"mem_ddr_179\", pl.const(0, pl.INT64), 4)] = pl.tensor.create([1], dtype=pl.FP32, layout=pl.TensorLayout.ND, manual_dep=True)\n4782:             ret__tmp_v0_43: pl.Tuple[pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qk_pv_spmd, qk_items_inline2347__ssa_v0, sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0, qk_order_inline2351__ssa_v0, sparse_bias_inline2381__rv_v2, valid_block_mask_inline2385__ssa_v0, position_ids_t1_inline1288__ssa_v0, window_swa_indices__ssa_v0, ori_kv_flat_inline2344__ssa_v1, cmp_sparse_indices_inline2383__rv_v2, cmp_block_table__ssa_v0, cmp_kv_flat_inline2401__ssa_v0, q_flat_inline2355__ssa_v0, gm_pipe_buffer_1, deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], core_num=24, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.output_existing, pl.adir.output_existing, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing]})\n4783:             sparse_blk_li_inline2405__rv_v2: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_180\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_43[0]\n4784:             sparse_blk_mi_inline2404__rv_v2: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_181\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_43[1]\n4785:             sparse_blk_oi_inline2398__rv_v2: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_182\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_43[2]\n4786:             qk_tid_inline2349__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_43[3]\n4787:             rope_cos_il_inline2316__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_183\", pl.const(0, pl.INT64), 65536)] = pl.tensor.create([256, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4788:             rope_sin_signed_inline2315__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_184\", pl.const(0, pl.INT64), 65536)] = pl.tensor.create([256, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4789:             rope_swap_idx_inline2314__ssa_v0: pl.Tensor[[16, 64], pl.INT32, pl.MemRef(\"mem_ddr_185\", pl.const(0, pl.INT64), 4096)] = pl.tensor.create([16, 64], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4790:             ret__tmp_v0_44: pl.Tuple[pl.Tensor[[16, 64], pl.INT32], pl.Tensor[[256, 64], pl.FP32], pl.Tensor[[256, 64], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.submit(self.rope_cs, rope_swap_idx_inline2314__ssa_v0, rope_cos_il_inline2316__ssa_v0, rope_sin_signed_inline2315__ssa_v0, rope_cs_blocks_inline2380__ssa_v0, freqs_cos_local__ssa_v0, freqs_sin_local__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.output_existing, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input]})\n4791:             rope_swap_idx_inline2314__ssa_v1: pl.Tensor[[16, 64], pl.INT32, pl.MemRef(\"mem_ddr_186\", pl.const(0, pl.INT64), 4096)] = ret__tmp_v0_44[0]\n4792:             rope_cos_il_inline2316__rv_v2: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_187\", pl.const(0, pl.INT64), 65536)] = ret__tmp_v0_44[1]\n4793:             rope_sin_signed_inline2315__rv_v2: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_188\", pl.const(0, pl.INT64), 65536)] = ret__tmp_v0_44[2]\n4794:             rope_tid_inline2402__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_44[3]\n4795:             sparse_blk_mi_inline1234__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_189\", pl.const(0, pl.INT64), 0)] = sparse_blk_mi_inline2404__rv_v2\n4796:             sparse_blk_li_inline1283__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_190\", pl.const(0, pl.INT64), 0)] = sparse_blk_li_inline2405__rv_v2\n4797:             sparse_blk_oi_inline1233__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_191\", pl.const(0, pl.INT64), 0)] = sparse_blk_oi_inline2398__rv_v2\n4798:             rope_cos_il_inline1232__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_192\", pl.const(0, pl.INT64), 65536)] = rope_cos_il_inline2316__rv_v2\n4799:             rope_sin_signed_inline1231__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_193\", pl.const(0, pl.INT64), 65536)] = rope_sin_signed_inline2315__rv_v2\n4800:             rope_swap_idx_inline1230__ssa_v0: pl.Tensor[[16, 64], pl.INT32, pl.MemRef(\"mem_ddr_194\", pl.const(0, pl.INT64), 4096)] = rope_swap_idx_inline2314__ssa_v1\n4801:             qk_tid_inline1229__ssa_v0: pl.Scalar[pl.TASK_ID] = qk_tid_inline2349__ssa_v0\n4802:             attn_rope_tid_inline1294__ssa_v0: pl.Scalar[pl.TASK_ID] = rope_tid_inline2402__ssa_v0\n4803:             attention_grouped_inline1276__ssa_v0: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_195\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.create([2048, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4804:             pack_work_count_inline1228__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline1251__ssa_v0 // 8 * 4\n4805:             ret__tmp_v0_45: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.csa_merge_pack_publish_spmd, attention_grouped_inline1276__ssa_v0, pack_work_count_inline1228__ssa_v0, sparse_blk_mi_inline1234__ssa_v0, sparse_blk_li_inline1283__ssa_v0, sparse_blk_oi_inline1233__ssa_v0, attn_sink__ssa_v0, rope_cos_il_inline1232__ssa_v0, rope_sin_signed_inline1231__ssa_v0, rope_swap_idx_inline1230__ssa_v0, tp_rank__ssa_v0, attention_window__ssa_v0, group_base__ssa_v0, attention_signal__ssa_v0, attention_window_ctx, attention_signal_ctx, deps=[qk_tid_inline1229__ssa_v0, attn_rope_tid_inline1294__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4806:             publish_tid_inline1260__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_45[0]\n4807:             ret__tmp_v0_46: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.o_group_a2a_wait, tp_rank__ssa_v0, attention_signal__ssa_v0, attention_signal_ctx, deps=[publish_tid_inline1260__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n4808:             wait_tid_inline2436__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_46[0]\n4809:             ret__tmp_v0_47: pl.Tuple[pl.Tensor[[2048, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.o_group_a2a_gather_spmd, attention_local_flat_inline1292__ssa_v0, attention_window__ssa_v0, attention_window_ctx, deps=[wait_tid_inline2436__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input, pl.adir.scalar]})\n4810:             attention_local_flat_inline1292__rv_v2: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_196\", pl.const(0, pl.INT64), 16777216)] = ret__tmp_v0_47[0]\n4811:             gather_tid_inline2431__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_47[1]\n4812:             ret__tmp_v0_48: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.o_group_a2a_complete, attention_local_flat_inline1292__rv_v2, tp_rank__ssa_v0, attention_signal__ssa_v0, group_base__ssa_v0, attention_signal_ctx, deps=[gather_tid_inline2431__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4813:             tid__ssa_v3: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_48[0]\n4814:             attention_local_flat_inline1292__ssa_v6: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_197\", pl.const(0, pl.INT64), 16777216)] = attention_local_flat_inline1292__rv_v2\n4815:             attention_signal__ssa_v1: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_198\", pl.const(0, pl.INT64), 8)] = attention_signal__ssa_v0\n4816:             attention_local_groups_inline1321__ssa_v0: pl.Tensor[[4, 512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_197\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.reshape(attention_local_flat_inline1292__ssa_v6, [4, 512, 4096])\n4817:             attn_2d_inline2548__ssa_v0: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_197\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.reshape(attention_local_groups_inline1321__ssa_v0, [2048, 4096])\n4818:             wo_a_flat_inline2521__ssa_v0: pl.Tensor[[4096, 4096], pl.BF16, pl.MemRef(\"mem_ddr_50\", pl.const(0, pl.INT64), 33554432)] = pl.tensor.reshape(wo_a__ssa_v0, [4096, 4096])\n4819:             publish_all_inline2525__ssa_v0: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_199\", pl.const(0, pl.INT64), 4194304)] = pl.tensor.create([512, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4820:             for owner_inline2504__idx_v0, (publish_all_inline2525__iter_v1,) in pl.parallel(2, init_values=(publish_all_inline2525__ssa_v0,)):\n4821:                 own_base_inline2502__ssa_v0: pl.Scalar[pl.INDEX] = owner_inline2504__idx_v0 * 256\n4822:                 own_a_fp32_inline2500__ssa_v0: pl.Tensor[[256, 4096], pl.FP32, pl.MemRef(\"mem_ddr_200\", pl.const(0, pl.INT64), 4194304)] = pl.tensor.create([256, 4096], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4823:                 own_a_i8_inline2497__ssa_v0: pl.Tensor[[256, 4096], pl.INT8, pl.MemRef(\"mem_ddr_201\", pl.const(0, pl.INT64), 1048576)] = pl.tensor.create([256, 4096], dtype=pl.INT8, layout=pl.TensorLayout.ND)\n4824:                 own_scale_inline2494__ssa_v0: pl.Tensor[[4, 256], pl.FP32, pl.MemRef(\"mem_ddr_202\", pl.const(0, pl.INT64), 4096)] = pl.tensor.create([4, 256], dtype=pl.FP32, layout=pl.TensorLayout.ND, manual_dep=True)\n4825:                 own_b_i32_inline2528__ssa_v0: pl.Tensor[[256, 16384], pl.INT32, pl.MemRef(\"mem_ddr_203\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.create([256, 16384], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4826:                 for local_group_inline2514__idx_v0, (own_a_fp32_inline2500__iter_v1, own_a_i8_inline2497__iter_v1, own_b_i32_inline2528__iter_v1, own_scale_inline2494__iter_v1) in pl.parallel(4, init_values=(own_a_fp32_inline2500__ssa_v0, own_a_i8_inline2497__ssa_v0, own_b_i32_inline2528__ssa_v0, own_scale_inline2494__ssa_v0)):\n4827:                     attention_row_inline2526__ssa_v0: pl.Scalar[pl.INDEX] = local_group_inline2514__idx_v0 * 512 + own_base_inline2502__ssa_v0\n4828:                     o_a_col_inline2496__ssa_v0: pl.Scalar[pl.INDEX] = local_group_inline2514__idx_v0 * 1024\n4829:                     own_a_fp32_inline2500__ssa_v3: pl.Tensor[[256, 4096], pl.FP32, pl.MemRef(\"mem_ddr_204\", pl.const(0, pl.INT64), 4194304)] = self.tp_o_a_spmd(attention_row_inline2526__ssa_v0, o_a_col_inline2496__ssa_v0, attn_2d_inline2548__ssa_v0, wo_a_flat_inline2521__ssa_v0, own_a_fp32_inline2500__iter_v1, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.output_existing], \"core_num\": 16})\n4830:                     ret__tmp_v0_49: pl.Tuple[pl.Tensor[[4, 256], pl.FP32], pl.Tensor[[256, 4096], pl.INT8]] = self.tp_o_a_quant_spmd(own_a_i8_inline2497__iter_v1, own_scale_inline2494__iter_v1, own_a_fp32_inline2500__ssa_v3, o_a_col_inline2496__ssa_v0, local_group_inline2514__idx_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.output_existing, pl.adir.input, pl.adir.scalar, pl.adir.scalar], \"core_num\": 6})\n4831:                     own_scale_inline2494__rv_v4: pl.Tensor[[4, 256], pl.FP32, pl.MemRef(\"mem_ddr_205\", pl.const(0, pl.INT64), 4096)] = ret__tmp_v0_49[0]\n4832:                     own_a_i8_inline2497__rv_v7: pl.Tensor[[256, 4096], pl.INT8, pl.MemRef(\"mem_ddr_206\", pl.const(0, pl.INT64), 1048576)] = ret__tmp_v0_49[1]\n4833:                     own_b_i32_inline2528__rv_v4: pl.Tensor[[256, 16384], pl.INT32, pl.MemRef(\"mem_ddr_207\", pl.const(0, pl.INT64), 16777216)] = self.tp_o_b_spmd(own_b_i32_inline2528__iter_v1, own_a_i8_inline2497__rv_v7, o_a_col_inline2496__ssa_v0, wo_b__ssa_v0, local_group_inline2514__idx_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input, pl.adir.scalar, pl.adir.input, pl.adir.scalar], \"core_num\": 16})\n4834:                     own_a_fp32_inline2500__rv_v2, own_a_i8_inline2497__rv_v2, own_b_i32_inline2528__rv_v2, own_scale_inline2494__rv_v2 = pl.yield_(own_a_fp32_inline2500__ssa_v3, own_a_i8_inline2497__rv_v7, own_b_i32_inline2528__rv_v4, own_scale_inline2494__rv_v4)\n4835:                 publish_all_inline2525__rv_v4: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_212\", pl.const(0, pl.INT64), 4194304)] = self.tp_o_b_dequant_spmd(publish_all_inline2525__iter_v1, own_b_i32_inline2528__rv_v2, own_scale_inline2494__rv_v2, wo_b_scale__ssa_v0, owner_inline2504__idx_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar], \"core_num\": 12})\n4836:                 publish_all_inline2525__rv_v2: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_213\", pl.const(0, pl.INT64), 4194304)] = pl.yield_(publish_all_inline2525__rv_v4)\n4837:             ret__tmp_v0_50: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.tp_o_b_publish_spmd, tp_rank__ssa_v0, o_window__ssa_v0, group_base__ssa_v0, publish_all_inline2525__rv_v2, o_signal__ssa_v0, o_window_ctx, o_signal_ctx, core_num=24, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4838:             publish_tid_inline2454__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_50[0]\n4839:             ret__tmp_v0_51: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.tp_o_rs_wait, tp_rank__ssa_v0, o_signal__ssa_v0, o_signal_ctx, deps=[publish_tid_inline2454__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n4840:             wait_tid_inline2450__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_51[0]\n4841:             ret__tmp_v0_52: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.tp_o_rs_reduce_spmd, o_window__ssa_v0, attn_out_inline1284__ssa_v0, o_window_ctx, deps=[wait_tid_inline2450__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.scalar]})\n4842:             attn_out_inline1284__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_214\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_52[0]\n4843:             reduce_tid_inline2543__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_52[1]\n4844:             ret__tmp_v0_53: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.tp_o_rs_complete, attn_out_inline1284__ssa_v1, tp_rank__ssa_v0, o_signal__ssa_v0, group_base__ssa_v0, o_signal_ctx, deps=[reduce_tid_inline2543__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4845:             tid__ssa_v4: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_53[0]\n4846:             _o_reduced_inline1269__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_215\", pl.const(0, pl.INT64), 0)] = attn_out_inline1284__ssa_v1\n4847:             o_signal__ssa_v1: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_216\", pl.const(0, pl.INT64), 8)] = o_signal__ssa_v0\n4848:         with pl.scope():\n4849:             t_dim_inline2576__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(attn_out_inline1284__ssa_v1, 0)\n4850:             residual_flat_inline2567__ssa_v0: pl.Tensor[[t_dim_inline2576__ssa_v0, 16384], pl.FP32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(x_hc__ssa_v0, [t_dim_inline2576__ssa_v0, 16384])\n4851:             y_flat_inline2568__ssa_v0: pl.Tensor[[t_dim_inline2576__ssa_v0, 16384], pl.FP32, pl.MemRef(\"mem_ddr_53\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(x_out__ssa_v0, [t_dim_inline2576__ssa_v0, 16384])\n4852:             token_tiles_inline2571__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline2576__ssa_v0 + 3) // 4\n4853:             self.hc_post_spmd(y_flat_inline2568__ssa_v0, t_dim_inline2576__ssa_v0, attn_out_inline1284__ssa_v1, post_t_inline1277__phi_v2, comb_t_inline1267__ssa_v1, residual_flat_inline2567__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input], \"core_num\": token_tiles_inline2571__ssa_v0})\n4854:         return x_out__ssa_v0"
        },
        "after": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/48_after_MaterializeRuntimeScopes.py",
          "text": "4455:         return weights_partial_inline2245__ssa_v0\n4456:     @pl.function(type=pl.FunctionType.Orchestration, level=pl.Level.CHIP, role=pl.Role.Orchestrator, auto_scope=False)\n4457:     def decode_csa_test(self, x_hc__ssa_v0: pl.Tensor[[T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)], hc_attn_fn__ssa_v0: pl.Tensor[[24, 16384], pl.FP32, pl.MemRef(\"mem_ddr_1\", pl.const(0, pl.INT64), 1572864)], hc_attn_scale__ssa_v0: pl.Tensor[[3], pl.FP32, pl.MemRef(\"mem_ddr_2\", pl.const(0, pl.INT64), 12)], hc_attn_base__ssa_v0: pl.Tensor[[24], pl.FP32, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 96)], attn_norm_w__ssa_v0: pl.Tensor[[4096], pl.BF16, pl.MemRef(\"mem_ddr_4\", pl.const(0, pl.INT64), 8192)], wq_a__ssa_v0: pl.Tensor[[4096, 1024], pl.BF16, pl.MemRef(\"mem_ddr_5\", pl.const(0, pl.INT64), 8388608)], wq_b__ssa_v0: pl.Tensor[[1024, 32768], pl.INT8, pl.MemRef(\"mem_ddr_6\", pl.const(0, pl.INT64), 33554432)], wq_b_scale__ssa_v0: pl.Tensor[[32768], pl.FP32, pl.MemRef(\"mem_ddr_7\", pl.const(0, pl.INT64), 131072)], wkv__ssa_v0: pl.Tensor[[4096, 512], pl.BF16, pl.MemRef(\"mem_ddr_8\", pl.const(0, pl.INT64), 4194304)], gamma_cq__ssa_v0: pl.Tensor[[1024], pl.BF16, pl.MemRef(\"mem_ddr_9\", pl.const(0, pl.INT64), 2048)], gamma_ckv__ssa_v0: pl.Tensor[[512], pl.BF16, pl.MemRef(\"mem_ddr_10\", pl.const(0, pl.INT64), 1024)], freqs_cos_local__ssa_v0: pl.Tensor[[T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_11\", pl.const(0, pl.INT64), 0)], freqs_sin_local__ssa_v0: pl.Tensor[[T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_12\", pl.const(0, pl.INT64), 0)], freqs_cos__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_13\", pl.const(0, pl.INT64), 0)], freqs_sin__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_14\", pl.const(0, pl.INT64), 0)], cmp_freqs_cos__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_15\", pl.const(0, pl.INT64), 0)], cmp_freqs_sin__ssa_v0: pl.Tensor[[KV_T_DYN, 64], pl.BF16, pl.MemRef(\"mem_ddr_16\", pl.const(0, pl.INT64), 0)], cmp_wkv__ssa_v0: pl.Tensor[[1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_17\", pl.const(0, pl.INT64), 8388608)], cmp_wgate__ssa_v0: pl.Tensor[[1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_18\", pl.const(0, pl.INT64), 8388608)], cmp_ape__ssa_v0: pl.Tensor[[4, 1024], pl.FP32, pl.MemRef(\"mem_ddr_19\", pl.const(0, pl.INT64), 16384)], cmp_norm_w__ssa_v0: pl.Tensor[[512], pl.BF16, pl.MemRef(\"mem_ddr_20\", pl.const(0, pl.INT64), 1024)], compress_state__ssa_v0: pl.InOut[pl.Tensor[[MAIN_STATE_BLOCK_NUM_DYN, 2, 2048], pl.FP32, pl.MemRef(\"mem_ddr_21\", pl.const(0, pl.INT64), 0)]], compress_state_block_table__ssa_v0: pl.Tensor[[KV_B_DYN, 4], pl.INT32, pl.MemRef(\"mem_ddr_22\", pl.const(0, pl.INT64), 0)], idx_wq_b__ssa_v0: pl.Tensor[[1024, 8192], pl.INT8, pl.MemRef(\"mem_ddr_23\", pl.const(0, pl.INT64), 8388608)], idx_wq_b_scale__ssa_v0: pl.Tensor[[8192], pl.FP32, pl.MemRef(\"mem_ddr_24\", pl.const(0, pl.INT64), 32768)], weights_proj__ssa_v0: pl.Tensor[[4096, 64], pl.BF16, pl.MemRef(\"mem_ddr_25\", pl.const(0, pl.INT64), 524288)], hadamard_idx__ssa_v0: pl.Tensor[[128, 128], pl.BF16, pl.MemRef(\"mem_ddr_26\", pl.const(0, pl.INT64), 32768)], inner_wkv__ssa_v0: pl.Tensor[[256, 4096], pl.BF16, pl.MemRef(\"mem_ddr_27\", pl.const(0, pl.INT64), 2097152)], inner_wgate__ssa_v0: pl.Tensor[[256, 4096], pl.BF16, pl.MemRef(\"mem_ddr_28\", pl.const(0, pl.INT64), 2097152)], inner_ape__ssa_v0: pl.Tensor[[4, 256], pl.FP32, pl.MemRef(\"mem_ddr_29\", pl.const(0, pl.INT64), 4096)], inner_norm_w__ssa_v0: pl.Tensor[[128], pl.BF16, pl.MemRef(\"mem_ddr_30\", pl.const(0, pl.INT64), 256)], inner_compress_state__ssa_v0: pl.InOut[pl.Tensor[[INNER_STATE_BLOCK_NUM_DYN, 2, 512], pl.FP32, pl.MemRef(\"mem_ddr_31\", pl.const(0, pl.INT64), 0)]], inner_compress_state_block_table__ssa_v0: pl.Tensor[[KV_B_DYN, 4], pl.INT32, pl.MemRef(\"mem_ddr_32\", pl.const(0, pl.INT64), 0)], kv_cache__ssa_v0: pl.InOut[pl.Tensor[[ORI_BLOCK_NUM_DYN, 32, 1, 512], pl.BF16, pl.MemRef(\"mem_ddr_33\", pl.const(0, pl.INT64), 0)]], cmp_kv__ssa_v0: pl.InOut[pl.Tensor[[CMP_BLOCK_NUM_DYN, 32, 1, 512], pl.BF16, pl.MemRef(\"mem_ddr_34\", pl.const(0, pl.INT64), 0)]], cmp_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32, pl.MemRef(\"mem_ddr_35\", pl.const(0, pl.INT64), 0)], idx_kv_cache__ssa_v0: pl.InOut[pl.Tensor[[IDX_CACHE_BLOCK_NUM_DYN, 32, 1, 128], pl.INT8, pl.MemRef(\"mem_ddr_36\", pl.const(0, pl.INT64), 0)]], idx_kv_scale__ssa_v0: pl.InOut[pl.Tensor[[IDX_CACHE_BLOCK_NUM_DYN, 32, 1, 1], pl.FP32, pl.MemRef(\"mem_ddr_37\", pl.const(0, pl.INT64), 0)]], idx_block_table__ssa_v0: pl.Tensor[[B_DYN, 8192], pl.INT32, pl.MemRef(\"mem_ddr_38\", pl.const(0, pl.INT64), 0)], ori_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_39\", pl.const(0, pl.INT64), 0)], window_swa_indices__ssa_v0: pl.Tensor[[T_DYN, 128], pl.INT32, pl.MemRef(\"mem_ddr_40\", pl.const(0, pl.INT64), 0)], window_swa_lens__ssa_v0: pl.Tensor[[T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_41\", pl.const(0, pl.INT64), 0)], cmp_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_42\", pl.const(0, pl.INT64), 0)], idx_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_43\", pl.const(0, pl.INT64), 0)], state_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_44\", pl.const(0, pl.INT64), 0)], inner_state_slot_mapping__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT64, pl.MemRef(\"mem_ddr_45\", pl.const(0, pl.INT64), 0)], position_ids_local__ssa_v0: pl.Tensor[[T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_46\", pl.const(0, pl.INT64), 0)], position_ids__ssa_v0: pl.Tensor[[KV_T_DYN], pl.INT32, pl.MemRef(\"mem_ddr_47\", pl.const(0, pl.INT64), 0)], kv_seq_lens__ssa_v0: pl.Tensor[[B_DYN], pl.INT32, pl.MemRef(\"mem_ddr_48\", pl.const(0, pl.INT64), 0)], attn_sink__ssa_v0: pl.Tensor[[64], pl.FP32, pl.MemRef(\"mem_ddr_49\", pl.const(0, pl.INT64), 256)], wo_a__ssa_v0: pl.Tensor[[4, 1024, 4096], pl.BF16, pl.MemRef(\"mem_ddr_50\", pl.const(0, pl.INT64), 33554432)], wo_b__ssa_v0: pl.Tensor[[4096, 4096], pl.INT8, pl.MemRef(\"mem_ddr_51\", pl.const(0, pl.INT64), 16777216)], wo_b_scale__ssa_v0: pl.Tensor[[4096], pl.FP32, pl.MemRef(\"mem_ddr_52\", pl.const(0, pl.INT64), 16384)], x_out__ssa_v0: pl.Out[pl.Tensor[[T_DYN, 4, 4096], pl.FP32, pl.MemRef(\"mem_ddr_53\", pl.const(0, pl.INT64), 0)]], gather_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_54\", pl.const(0, pl.INT64), 4194304)]], gather_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_55\", pl.const(0, pl.INT64), 8)]], attention_window__ssa_v0: pl.Out[pld.DistributedTensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_56\", pl.const(0, pl.INT64), 16777216)]], attention_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_57\", pl.const(0, pl.INT64), 8)]], o_window__ssa_v0: pl.Out[pld.DistributedTensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_58\", pl.const(0, pl.INT64), 4194304)]], o_signal__ssa_v0: pl.InOut[pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_59\", pl.const(0, pl.INT64), 8)]], group_base__ssa_v0: pl.Scalar[pl.INT32], tp_rank__ssa_v0: pl.Scalar[pl.INT32], local_t__ssa_v0: pl.Scalar[pl.INT32], gather_window_ctx: pld.CommCtx, gather_signal_ctx: pld.CommCtx, attention_window_ctx: pld.CommCtx, attention_signal_ctx: pld.CommCtx, o_window_ctx: pld.CommCtx, o_signal_ctx: pld.CommCtx):\n4458:         with pl.scope():\n4459:             t_dim_inline1251__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_hc__ssa_v0, 0)\n4460:             kv_dim_inline1261__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(ori_slot_mapping__ssa_v0, 0)\n4461:             kv_b_dim_inline1264__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(compress_state_block_table__ssa_v0, 0)\n4462:             q_inline1246__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64, 512], pl.BF16, pl.MemRef(\"mem_ddr_60\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64, 512], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4463:             idx_topk_scores_inline1271__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_61\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4464:             idx_topk_inline1280__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.INT32, pl.MemRef(\"mem_ddr_62\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 512], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4465:             post_t_inline1277__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4], pl.FP32, pl.MemRef(\"mem_ddr_63\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 4], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4466:             comb_t_inline1267__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 16], pl.FP32, pl.MemRef(\"mem_ddr_64\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 16], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4467:             x_mixed_inline1253__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_65\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4468:             with pl.scope():\n4469:                 t_dim_inline1568__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_hc__ssa_v0, 0)\n4470:                 token_tiles_inline1492__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline1568__ssa_v0 + 7) // 8\n4471:                 t_linear_inline1486__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline1568__ssa_v0 + 15) // 16 * 16\n4472:                 x_flat_inline1497__ssa_v0: pl.Tensor[[t_dim_inline1568__ssa_v0, 16384], pl.FP32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(x_hc__ssa_v0, [t_dim_inline1568__ssa_v0, 16384])\n4473:                 scale0_inline1499__ssa_v0: pl.Scalar[pl.FP32] = pl.tensor.read(hc_attn_scale__ssa_v0, [0])\n4474:                 scale1_inline1530__ssa_v0: pl.Scalar[pl.FP32] = pl.tensor.read(hc_attn_scale__ssa_v0, [1])\n4475:                 scale2_inline1480__ssa_v0: pl.Scalar[pl.FP32] = pl.tensor.read(hc_attn_scale__ssa_v0, [2])\n4476:                 hc_base_2d_inline1467__ssa_v0: pl.Tensor[[1, 24], pl.FP32, pl.MemRef(\"mem_ddr_3\", pl.const(0, pl.INT64), 96)] = pl.tensor.reshape(hc_attn_base__ssa_v0, [1, 24])\n4477:                 inv_rms_inline1463__ssa_v0: pl.Tensor[[t_linear_inline1486__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_66\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_linear_inline1486__ssa_v0, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4478:                 ret__tmp_v0: pl.Tuple[pl.Tensor[[t_linear_inline1486__ssa_v0, 1], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.hc_pre_rms_spmd, t_dim_inline1568__ssa_v0, x_flat_inline1497__ssa_v0, inv_rms_inline1463__ssa_v0, core_num=token_tiles_inline1492__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.output_existing]})\n4479:                 inv_rms_inline1463__ssa_v1: pl.Tensor[[t_linear_inline1486__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_67\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0[0]\n4480:                 tid__ssa_v5: pl.Scalar[pl.TASK_ID] = ret__tmp_v0[1]\n4481:                 mixes_partials_inline1475__ssa_v0: pl.Tensor[[t_linear_inline1486__ssa_v0 * pl.const(4, pl.INDEX), 32], pl.FP32, pl.MemRef(\"mem_ddr_68\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_linear_inline1486__ssa_v0 * 4, 32], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4482:                 ret__tmp_v0_1: pl.Tuple[pl.Tensor[[t_linear_inline1486__ssa_v0 * pl.const(4, pl.INDEX), 32], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.hc_pre_linear_spmd, t_dim_inline1568__ssa_v0, x_flat_inline1497__ssa_v0, hc_attn_fn__ssa_v0, t_linear_inline1486__ssa_v0, mixes_partials_inline1475__ssa_v0, core_num=t_linear_inline1486__ssa_v0 // 16 * 4, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing]})\n4483:                 mixes_partials_inline1475__ssa_v1: pl.Tensor[[t_linear_inline1486__ssa_v0 * pl.const(4, pl.INDEX), 32], pl.FP32, pl.MemRef(\"mem_ddr_69\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_1[0]\n4484:                 tid__ssa_v6: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_1[1]\n4485:                 mixes_raw_inline1505__ssa_v0: pl.Tensor[[t_linear_inline1486__ssa_v0, 32], pl.FP32, pl.MemRef(\"mem_ddr_70\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_linear_inline1486__ssa_v0, 32], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4486:                 ret__tmp_v0_2: pl.Tuple[pl.Tensor[[t_linear_inline1486__ssa_v0, 32], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.hc_pre_linear_reduce_spmd, mixes_partials_inline1475__ssa_v1, t_linear_inline1486__ssa_v0, mixes_raw_inline1505__ssa_v0, core_num=t_linear_inline1486__ssa_v0 // 16, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.scalar, pl.adir.output_existing]})\n4487:                 mixes_raw_inline1505__ssa_v1: pl.Tensor[[t_linear_inline1486__ssa_v0, 32], pl.FP32, pl.MemRef(\"mem_ddr_71\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_2[0]\n4488:                 tid__ssa_v7: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_2[1]\n4489:                 pre_val_store_inline1529__ssa_v0: pl.Tensor[[t_linear_inline1486__ssa_v0, 8], pl.FP32, pl.MemRef(\"mem_ddr_72\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_linear_inline1486__ssa_v0, 8], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4490:                 post_tail_store_inline1544__ssa_v0: pl.Tensor[[8, 8], pl.FP32, pl.MemRef(\"mem_ddr_73\", pl.const(0, pl.INT64), 256)] = pl.tensor.create([8, 8], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4491:                 ret__tmp_v0_3: pl.Tuple[pl.Tensor[[t_linear_inline1486__ssa_v0, 8], pl.FP32], pl.Tensor[[T_DYN, 4], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.split_pre_post_spmd, t_dim_inline1568__ssa_v0, inv_rms_inline1463__ssa_v1, hc_attn_base__ssa_v0, mixes_raw_inline1505__ssa_v1, scale0_inline1499__ssa_v0, pre_val_store_inline1529__ssa_v0, scale1_inline1530__ssa_v0, post_t_inline1277__ssa_v0, post_tail_store_inline1544__ssa_v0, core_num=token_tiles_inline1492__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.inout, pl.adir.inout]})\n4492:                 pre_val_store_inline1529__ssa_v1: pl.Tensor[[t_linear_inline1486__ssa_v0, 8], pl.FP32, pl.MemRef(\"mem_ddr_74\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_3[0]\n4493:                 post_t_inline1277__phi_v2: pl.Tensor[[T_DYN, 4], pl.FP32, pl.MemRef(\"mem_ddr_75\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_3[1]\n4494:                 tid__ssa_v8: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_3[2]\n4495:                 comb_tail_store_inline1523__ssa_v0: pl.Tensor[[8, 32], pl.FP32, pl.MemRef(\"mem_ddr_76\", pl.const(0, pl.INT64), 1024)] = pl.tensor.create([8, 32], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4496:                 ret__tmp_v0_4: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 16], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.comb_sinkhorn_spmd, t_dim_inline1568__ssa_v0, inv_rms_inline1463__ssa_v1, mixes_raw_inline1505__ssa_v1, hc_base_2d_inline1467__ssa_v0, scale2_inline1480__ssa_v0, comb_t_inline1267__ssa_v0, comb_tail_store_inline1523__ssa_v0, core_num=token_tiles_inline1492__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.inout]})\n4497:                 comb_t_inline1267__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 16], pl.FP32, pl.MemRef(\"mem_ddr_77\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_4[0]\n4498:                 tid__ssa_v9: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_4[1]\n4499:                 x_mixed_tail_store_inline1462__ssa_v0: pl.Tensor[[8, 4096], pl.BF16, pl.MemRef(\"mem_ddr_78\", pl.const(0, pl.INT64), 65536)] = pl.tensor.create([8, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4500:                 ret__tmp_v0_5: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.mix_x_spmd, t_dim_inline1568__ssa_v0, pre_val_store_inline1529__ssa_v1, x_mixed_inline1253__ssa_v0, x_mixed_tail_store_inline1462__ssa_v0, x_flat_inline1497__ssa_v0, core_num=token_tiles_inline1492__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.output_existing, pl.adir.inout, pl.adir.input]})\n4501:                 x_mixed_inline1253__rv_v2: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_79\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_5[0]\n4502:                 tid__ssa_v10: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_5[1]\n4503:             idx_cos_il_inline1282__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_80\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4504:             idx_sin_signed_inline1307__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_81\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4505:             cmp_cos_il_full_inline1249__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_82\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4506:             cmp_sin_signed_full_inline1263__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_83\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4507:             ret__tmp_v0_6: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32], pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32], pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32], pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.submit(self.csa_rope_interleave, idx_cos_il_inline1282__ssa_v0, idx_sin_signed_inline1307__ssa_v0, t_dim_inline1251__ssa_v0, freqs_cos_local__ssa_v0, freqs_sin_local__ssa_v0, cmp_cos_il_full_inline1249__ssa_v0, cmp_sin_signed_full_inline1263__ssa_v0, kv_dim_inline1261__ssa_v0, cmp_freqs_cos__ssa_v0, cmp_freqs_sin__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input]})\n4508:             idx_cos_il_inline1282__rv_v2: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_84\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_6[0]\n4509:             idx_sin_signed_inline1307__rv_v2: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_85\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_6[1]\n4510:             cmp_cos_il_full_inline1249__rv_v2: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_86\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_6[2]\n4511:             cmp_sin_signed_full_inline1263__rv_v2: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_87\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_6[3]\n4512:             rope_tid_inline1259__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_6[4]\n4513:             x_normed_t_inline1243__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_88\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4514:             with pl.scope():\n4515:                 t_dim_inline1611__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_mixed_inline1253__rv_v2, 0)\n4516:                 token_tiles_inline1607__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline1611__ssa_v0 + 7) // 8\n4517:                 ret__tmp_v0_7: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.rms_norm_spmd, t_dim_inline1611__ssa_v0, x_mixed_inline1253__rv_v2, x_normed_t_inline1243__ssa_v0, attn_norm_w__ssa_v0, core_num=token_tiles_inline1607__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.inout, pl.adir.input]})\n4518:                 x_normed_t_inline1243__phi_v4: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_89\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_7[0]\n4519:                 rms_tid_inline1605__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_7[1]\n4520:             kv_wb_blocks_inline1274__ssa_v0: pl.Scalar[pl.INDEX] = kv_dim_inline1261__ssa_v0 // 8\n4521:             x_normed_full_inline1240__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_90\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4522:             with pl.scope():\n4523:                 local_rows_inline1634__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_t_inline1243__phi_v4, 0)\n4524:                 local_t_inline1640__ssa_v0: pl.Scalar[pl.INT32] = pl.cast(local_rows_inline1634__ssa_v0, pl.INT32)\n4525:                 target_row_inline1642__ssa_v0: pl.Scalar[pl.INT32] = tp_rank__ssa_v0 * local_t_inline1640__ssa_v0\n4526:                 full_local_inline1644__ssa_v0: pl.Scalar[pl.INDEX] = pl.cast(local_t_inline1640__ssa_v0, pl.INDEX) // 8 * 8\n4527:                 ret__tmp_v0_8: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.cp_token_allgather_push_spmd, full_local_inline1644__ssa_v0, gather_window__ssa_v0, group_base__ssa_v0, x_normed_t_inline1243__phi_v4, target_row_inline1642__ssa_v0, local_t_inline1640__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_window_ctx, gather_signal_ctx, core_num=16, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4528:                 _push_tid_inline1646__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_8[0]\n4529:                 ret__tmp_v0_9: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_payload_wait, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_signal_ctx, deps=[_push_tid_inline1646__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n4530:                 _payload_wait_tid_inline1643__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_9[0]\n4531:                 group_rows_inline1639__ssa_v0: pl.Scalar[pl.INDEX] = local_rows_inline1634__ssa_v0 * 2\n4532:                 full_rows_inline1641__ssa_v0: pl.Scalar[pl.INDEX] = group_rows_inline1639__ssa_v0 // 16 * 16\n4533:                 ret__tmp_v0_10: pl.Tuple[pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.cp_token_allgather_readback_spmd, x_normed_full_inline1240__ssa_v0, full_rows_inline1641__ssa_v0, gather_window__ssa_v0, group_rows_inline1639__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, group_base__ssa_v0, gather_window_ctx, gather_signal_ctx, deps=[_push_tid_inline1646__ssa_v0, _payload_wait_tid_inline1643__ssa_v0], core_num=16, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar]})\n4534:                 x_normed_full_inline1240__rv_v5: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_91\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_10[0]\n4535:                 _readback_tid_inline1633__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_10[1]\n4536:                 ret__tmp_v0_11: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_readback_wait, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_signal_ctx, deps=[_readback_tid_inline1633__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n4537:                 _readback_wait_tid_inline1630__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_11[0]\n4538:                 ret__tmp_v0_12: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.cp_token_allgather_retire, x_normed_full_inline1240__rv_v5, group_base__ssa_v0, tp_rank__ssa_v0, gather_signal__ssa_v0, gather_signal_ctx, deps=[_readback_tid_inline1633__ssa_v0, _readback_wait_tid_inline1630__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.inout, pl.adir.scalar]})\n4539:                 tid__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_12[0]\n4540:                 _gathered_normed_inline1281__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_92\", pl.const(0, pl.INT64), 0)] = x_normed_full_inline1240__rv_v5\n4541:                 gather_signal__ssa_v1: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_93\", pl.const(0, pl.INT64), 8)] = gather_signal__ssa_v0\n4542:             kv_full_inline1265__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 512], pl.BF16, pl.MemRef(\"mem_ddr_94\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 512], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4543:             qr_inline1255__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 1024], pl.INT8, pl.MemRef(\"mem_ddr_95\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 1024], dtype=pl.INT8, layout=pl.TensorLayout.ND)\n4544:             qr_scale_inline1310__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_96\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4545:             position_ids_t1_inline1288__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 1], pl.INT32, pl.MemRef(\"mem_ddr_46\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(position_ids_local__ssa_v0, [t_dim_inline1251__ssa_v0, 1])\n4546:             attention_local_flat_inline1292__ssa_v0: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_97\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.create([2048, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4547:             attn_out_inline1284__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_98\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4548:             with pl.scope():\n4549:                 late_dep_inline1297__ssa_v0: pl.Scalar[pl.TASK_ID] = pl.system.task_dummy(deps=[rope_tid_inline1259__ssa_v0])\n4550:                 kv_cos_il_inline1258__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_99\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4551:                 kv_sin_signed_inline1301__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_100\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4552:                 kv_swap_idx_inline1305__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 64], pl.INT32, pl.MemRef(\"mem_ddr_101\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 64], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4553:                 t_dim_inline1682__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(freqs_cos__ssa_v0, 0)\n4554:                 rope_cos_view_inline1679__ssa_v0: pl.Tensor[[t_dim_inline1682__ssa_v0, 64], pl.BF16, pl.MemRef(\"mem_ddr_13\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(freqs_cos__ssa_v0, [t_dim_inline1682__ssa_v0, 64])\n4555:                 rope_sin_view_inline1674__ssa_v0: pl.Tensor[[t_dim_inline1682__ssa_v0, 64], pl.BF16, pl.MemRef(\"mem_ddr_14\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(freqs_sin__ssa_v0, [t_dim_inline1682__ssa_v0, 64])\n4556:                 rope_cos_il_view_inline1670__ssa_v0: pl.Tensor[[t_dim_inline1682__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_99\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_cos_il_inline1258__ssa_v0, [t_dim_inline1682__ssa_v0, 64])\n4557:                 rope_sin_signed_view_inline1668__ssa_v0: pl.Tensor[[t_dim_inline1682__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_100\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_sin_signed_inline1301__ssa_v0, [t_dim_inline1682__ssa_v0, 64])\n4558:                 rope_swap_idx_view_inline1694__ssa_v0: pl.Tensor[[t_dim_inline1682__ssa_v0, 64], pl.INT32, pl.MemRef(\"mem_ddr_101\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_swap_idx_inline1305__ssa_v0, [t_dim_inline1682__ssa_v0, 64])\n4559:                 token_tiles_inline1673__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline1682__ssa_v0 + 7) // 8\n4560:                 ret__tmp_v0_13: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.q_rope_prepare_spmd, t_dim_inline1682__ssa_v0, rope_cos_view_inline1679__ssa_v0, rope_sin_view_inline1674__ssa_v0, rope_cos_il_view_inline1670__ssa_v0, rope_sin_signed_view_inline1668__ssa_v0, rope_swap_idx_view_inline1694__ssa_v0, core_num=token_tiles_inline1673__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing, pl.adir.output_existing]})\n4561:                 tid__ssa_v11: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_13[0]\n4562:                 q_cos_il_inline1311__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_102\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4563:                 q_sin_signed_inline1295__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_103\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4564:                 q_swap_idx_inline1313__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 64], pl.INT32, pl.MemRef(\"mem_ddr_104\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline1251__ssa_v0, 64], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4565:                 t_dim_inline1728__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(freqs_cos_local__ssa_v0, 0)\n4566:                 rope_cos_view_inline1725__ssa_v0: pl.Tensor[[t_dim_inline1728__ssa_v0, 64], pl.BF16, pl.MemRef(\"mem_ddr_11\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(freqs_cos_local__ssa_v0, [t_dim_inline1728__ssa_v0, 64])\n4567:                 rope_sin_view_inline1720__ssa_v0: pl.Tensor[[t_dim_inline1728__ssa_v0, 64], pl.BF16, pl.MemRef(\"mem_ddr_12\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(freqs_sin_local__ssa_v0, [t_dim_inline1728__ssa_v0, 64])\n4568:                 rope_cos_il_view_inline1716__ssa_v0: pl.Tensor[[t_dim_inline1728__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_102\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(q_cos_il_inline1311__ssa_v0, [t_dim_inline1728__ssa_v0, 64])\n4569:                 rope_sin_signed_view_inline1714__ssa_v0: pl.Tensor[[t_dim_inline1728__ssa_v0, 64], pl.FP32, pl.MemRef(\"mem_ddr_103\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(q_sin_signed_inline1295__ssa_v0, [t_dim_inline1728__ssa_v0, 64])\n4570:                 rope_swap_idx_view_inline1740__ssa_v0: pl.Tensor[[t_dim_inline1728__ssa_v0, 64], pl.INT32, pl.MemRef(\"mem_ddr_104\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(q_swap_idx_inline1313__ssa_v0, [t_dim_inline1728__ssa_v0, 64])\n4571:                 token_tiles_inline1719__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline1728__ssa_v0 + 7) // 8\n4572:                 ret__tmp_v0_14: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.q_rope_prepare_spmd_0, t_dim_inline1728__ssa_v0, rope_cos_view_inline1725__ssa_v0, rope_sin_view_inline1720__ssa_v0, rope_cos_il_view_inline1716__ssa_v0, rope_sin_signed_view_inline1714__ssa_v0, rope_swap_idx_view_inline1740__ssa_v0, core_num=token_tiles_inline1719__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing, pl.adir.output_existing]})\n4573:                 tid__ssa_v12: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_14[0]\n4574:                 t_dim_inline1813__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_t_inline1243__phi_v4, 0)\n4575:                 for tile_base_inline1799__idx_v0 in pl.range(0, t_dim_inline1813__ssa_v0, 512):\n4576:                     with pl.scope():\n4577:                         tile_rows_inline1798__ssa_v0: pl.Scalar[pl.INDEX] = pl.min(t_dim_inline1813__ssa_v0 - tile_base_inline1799__idx_v0, 512)\n4578:                         with pl.scope():\n4579:                             x_view_inline1797__ssa_v0: pl.Tensor[[t_dim_inline1813__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_89\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(x_normed_t_inline1243__phi_v4, [t_dim_inline1813__ssa_v0, 4096])\n4580:                             qr_t_matmul_inline1793__ssa_v0: pl.Scalar[pl.INDEX] = (tile_rows_inline1798__ssa_v0 + 15) // 16 * 16\n4581:                             qproj_t_matmul_inline1791__ssa_v0: pl.Scalar[pl.INDEX] = (tile_rows_inline1798__ssa_v0 + 15) // 16 * 16\n4582:                             qproj_full_rows_inline1804__ssa_v0: pl.Scalar[pl.INDEX] = tile_rows_inline1798__ssa_v0 // 64 * 64\n4583:                             qr_fp32_inline1834__ssa_v0: pl.Tensor[[qr_t_matmul_inline1793__ssa_v0, 1024], pl.FP32, pl.MemRef(\"mem_ddr_105\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([qr_t_matmul_inline1793__ssa_v0, 1024], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4584:                             qr_fp32_inline1834__rv_v2: pl.Tensor[[qr_t_matmul_inline1793__ssa_v0, 1024], pl.FP32, pl.MemRef(\"mem_ddr_106\", pl.const(0, pl.INT64), 0)] = self.qr_proj_seed(qr_fp32_inline1834__ssa_v0, qr_t_matmul_inline1793__ssa_v0, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar]})\n4585:                             ret__tmp_v0_15: pl.Tuple[pl.Tensor[[qr_t_matmul_inline1793__ssa_v0, 1024], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qr_proj_matmul_spmd, qr_fp32_inline1834__rv_v2, qr_t_matmul_inline1793__ssa_v0, tile_rows_inline1798__ssa_v0, tile_base_inline1799__idx_v0, x_view_inline1797__ssa_v0, wq_a__ssa_v0, core_num=16, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.input]})\n4586:                             qr_fp32_inline1834__rv_v7: pl.Tensor[[qr_t_matmul_inline1793__ssa_v0, 1024], pl.FP32, pl.MemRef(\"mem_ddr_107\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_15[0]\n4587:                             tid__ssa_v13: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_15[1]\n4588:                             qr_view_inline1775__ssa_v0: pl.Tensor[[t_dim_inline1813__ssa_v0, 1024], pl.INT8, pl.MemRef(\"mem_ddr_95\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(qr_inline1255__ssa_v0, [t_dim_inline1813__ssa_v0, 1024])\n4589:                             qr_scale_view_inline1796__ssa_v0: pl.Tensor[[t_dim_inline1813__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_96\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(qr_scale_inline1310__ssa_v0, [t_dim_inline1813__ssa_v0, 1])\n4590:                             qr_i8_matmul_inline1787__ssa_v0: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1024], pl.INT8, pl.MemRef(\"mem_ddr_108\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([qproj_t_matmul_inline1791__ssa_v0, 1024], dtype=pl.INT8, layout=pl.TensorLayout.ND)\n4591:                             qr_scale_pad_store_inline1814__ssa_v0: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_109\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([qproj_t_matmul_inline1791__ssa_v0, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND, manual_dep=True)\n4592:                             qr_token_tiles_inline1878__ssa_v0: pl.Scalar[pl.INDEX] = (tile_rows_inline1798__ssa_v0 + 7) // 8\n4593:                             ret__tmp_v0_16: pl.Tuple[pl.Scalar[pl.INDEX], pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1], pl.FP32], pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1024], pl.INT8], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qr_rms_norm_quant_spmd, tile_rows_inline1798__ssa_v0, tile_base_inline1799__idx_v0, qr_fp32_inline1834__rv_v7, gamma_cq__ssa_v0, qr_scale_pad_store_inline1814__ssa_v0, qr_scale_view_inline1796__ssa_v0, qr_i8_matmul_inline1787__ssa_v0, qr_view_inline1775__ssa_v0, core_num=qr_token_tiles_inline1878__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.inout, pl.adir.inout, pl.adir.inout]})\n4594:                             out_tg_inline1826__ssa_v0: pl.Scalar[pl.INDEX] = ret__tmp_v0_16[0]\n4595:                             qr_scale_pad_store_inline1814__ssa_v1: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_110\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_16[1]\n4596:                             qr_i8_matmul_inline1787__rv_v2: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 1024], pl.INT8, pl.MemRef(\"mem_ddr_111\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_16[2]\n4597:                             tid__ssa_v14: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_16[3]\n4598:                             q_proj_i32_inline1835__ssa_v0: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 32768], pl.INT32, pl.MemRef(\"mem_ddr_112\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([qproj_t_matmul_inline1791__ssa_v0, 32768], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4599:                             q_proj_i32_inline1835__rv_v5: pl.Tensor[[qproj_t_matmul_inline1791__ssa_v0, 32768], pl.INT32, pl.MemRef(\"mem_ddr_113\", pl.const(0, pl.INT64), 0)] = self.qproj_matmul_spmd(q_proj_i32_inline1835__ssa_v0, qproj_full_rows_inline1804__ssa_v0, qr_i8_matmul_inline1787__rv_v2, wq_b__ssa_v0, qproj_t_matmul_inline1791__ssa_v0, tile_rows_inline1798__ssa_v0, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.scalar], \"core_num\": 64})\n4600:                             q_flat_inline1856__ssa_v0: pl.Tensor[[t_dim_inline1813__ssa_v0, 32768], pl.BF16, pl.MemRef(\"mem_ddr_60\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(q_inline1246__ssa_v0, [t_dim_inline1813__ssa_v0, 32768])\n4601:                             ret__tmp_v0_17: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qproj_dequant_rms_nope_rope_spmd, out_tg_inline1826__ssa_v0, q_flat_inline1856__ssa_v0, tile_rows_inline1798__ssa_v0, tile_base_inline1799__idx_v0, qr_scale_pad_store_inline1814__ssa_v1, q_cos_il_inline1311__ssa_v0, q_sin_signed_inline1295__ssa_v0, q_swap_idx_inline1313__ssa_v0, q_proj_i32_inline1835__rv_v5, wq_b_scale__ssa_v0, core_num=16, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input]})\n4602:                             tid__ssa_v15: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_17[0]\n4603:                 t_dim_inline1923__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_full_inline1240__rv_v5, 0)\n4604:                 for tile_base_inline1954__idx_v0 in pl.range(0, t_dim_inline1923__ssa_v0, 512):\n4605:                     with pl.scope():\n4606:                         tile_rows_inline1928__ssa_v0: pl.Scalar[pl.INDEX] = pl.min(t_dim_inline1923__ssa_v0 - tile_base_inline1954__idx_v0, 512)\n4607:                         with pl.scope():\n4608:                             x_view_inline1914__ssa_v0: pl.Tensor[[t_dim_inline1923__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_91\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(x_normed_full_inline1240__rv_v5, [t_dim_inline1923__ssa_v0, 4096])\n4609:                             t_matmul_inline1930__ssa_v0: pl.Scalar[pl.INDEX] = (tile_rows_inline1928__ssa_v0 + 15) // 16 * 16\n4610:                             kv_fp32_inline1920__ssa_v0: pl.Tensor[[t_matmul_inline1930__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_114\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_matmul_inline1930__ssa_v0, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4611:                             kv_fp32_inline1920__rv_v2: pl.Tensor[[t_matmul_inline1930__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_115\", pl.const(0, pl.INT64), 0)] = self.kv_proj_seed(kv_fp32_inline1920__ssa_v0, t_matmul_inline1930__ssa_v0, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar]})\n4612:                             ret__tmp_v0_18: pl.Tuple[pl.Tensor[[t_matmul_inline1930__ssa_v0, 512], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.kv_proj_matmul_spmd, kv_fp32_inline1920__rv_v2, t_matmul_inline1930__ssa_v0, tile_rows_inline1928__ssa_v0, tile_base_inline1954__idx_v0, x_view_inline1914__ssa_v0, wkv__ssa_v0, deps=[late_dep_inline1297__ssa_v0], core_num=32, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.input]})\n4613:                             kv_fp32_inline1920__rv_v7: pl.Tensor[[t_matmul_inline1930__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_116\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_18[0]\n4614:                             _kv_tid_inline1935__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_18[1]\n4615:                             kv_view_inline1909__ssa_v0: pl.Tensor[[t_dim_inline1923__ssa_v0, 512], pl.BF16, pl.MemRef(\"mem_ddr_94\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_full_inline1265__ssa_v0, [t_dim_inline1923__ssa_v0, 512])\n4616:                             kv_token_tiles_inline1972__ssa_v0: pl.Scalar[pl.INDEX] = (tile_rows_inline1928__ssa_v0 + 15) // 16\n4617:                             self.kv_rms_norm_rope_spmd(tile_rows_inline1928__ssa_v0, tile_base_inline1954__idx_v0, kv_fp32_inline1920__rv_v7, kv_view_inline1909__ssa_v0, gamma_ckv__ssa_v0, kv_cos_il_inline1258__ssa_v0, kv_sin_signed_inline1301__ssa_v0, kv_swap_idx_inline1305__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.inout, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input], \"core_num\": kv_token_tiles_inline1972__ssa_v0})\n4618:                 ori_block_num_inline1291__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(kv_cache__ssa_v0, 0)\n4619:                 kv_cache_flat_inline1312__ssa_v0: pl.Tensor[[ori_block_num_inline1291__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16, pl.MemRef(\"mem_ddr_33\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_cache__ssa_v0, [ori_block_num_inline1291__ssa_v0 * 32, 512])\n4620:                 ret__tmp_v0_19: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.csa_cache_writeback_spmd, kv_cache_flat_inline1312__ssa_v0, ori_slot_mapping__ssa_v0, kv_full_inline1265__ssa_v0, core_num=kv_wb_blocks_inline1274__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input, pl.adir.input]})\n4621:                 ori_cache_write_tid_inline1279__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_19[0]\n4622:                 cmp_positions_inline1320__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0], pl.INT32, pl.MemRef(\"mem_ddr_47\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(position_ids__ssa_v0, [kv_dim_inline1261__ssa_v0])\n4623:                 cmp_slots_inline1296__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0], pl.INT64, pl.MemRef(\"mem_ddr_42\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(cmp_slot_mapping__ssa_v0, [kv_dim_inline1261__ssa_v0])\n4624:                 cmp_state_slots_inline1247__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0], pl.INT64, pl.MemRef(\"mem_ddr_44\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(state_slot_mapping__ssa_v0, [kv_dim_inline1261__ssa_v0])\n4625:                 idx_slots_inline1322__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0], pl.INT64, pl.MemRef(\"mem_ddr_43\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_slot_mapping__ssa_v0, [kv_dim_inline1261__ssa_v0])\n4626:                 idx_positions_inline1323__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0], pl.INT32, pl.MemRef(\"mem_ddr_46\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(position_ids_local__ssa_v0, [t_dim_inline1251__ssa_v0])\n4627:                 inner_state_slots_inline1257__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0], pl.INT64, pl.MemRef(\"mem_ddr_45\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(inner_state_slot_mapping__ssa_v0, [kv_dim_inline1261__ssa_v0])\n4628:                 cmp_state_table_inline1275__ssa_v0: pl.Tensor[[kv_b_dim_inline1264__ssa_v0, 4], pl.INT32, pl.MemRef(\"mem_ddr_22\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(compress_state_block_table__ssa_v0, [kv_b_dim_inline1264__ssa_v0, 4])\n4629:                 inner_state_table_inline1324__ssa_v0: pl.Tensor[[kv_b_dim_inline1264__ssa_v0, 4], pl.INT32, pl.MemRef(\"mem_ddr_32\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(inner_compress_state_block_table__ssa_v0, [kv_b_dim_inline1264__ssa_v0, 4])\n4630:                 cmp_out_inline1299__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_117\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4631:                 b_dim_inline2018__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(cmp_state_table_inline1275__ssa_v0, 0)\n4632:                 bs_inline2038__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_full_inline1240__rv_v5, 0)\n4633:                 s_dim_inline2020__ssa_v0: pl.Scalar[pl.INDEX] = bs_inline2038__ssa_v0 // b_dim_inline2018__ssa_v0\n4634:                 t_matmul_inline2013__ssa_v0: pl.Scalar[pl.INDEX] = (bs_inline2038__ssa_v0 + 15) // 16 * 16\n4635:                 rms_blocks_inline2061__ssa_v0: pl.Scalar[pl.INDEX] = (bs_inline2038__ssa_v0 + 15) // 16\n4636:                 x_flat_inline2021__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_118\", pl.const(0, pl.INT64), 0)] = x_normed_full_inline1240__rv_v5\n4637:                 cmp4_kv_proj_pad_inline2031__ssa_v0: pl.Tensor[[512, 1024], pl.FP32, pl.MemRef(\"mem_ddr_119\", pl.const(0, pl.INT64), 2097152)] = pl.tensor.create([512, 1024], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4638:                 cmp4_score_proj_pad_inline2019__ssa_v0: pl.Tensor[[512, 1024], pl.FP32, pl.MemRef(\"mem_ddr_120\", pl.const(0, pl.INT64), 2097152)] = pl.tensor.create([512, 1024], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4639:                 compress_state_block_num_inline2051__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(compress_state__ssa_v0, 0)\n4640:                 cmp_block_num_inline2055__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(cmp_kv__ssa_v0, 0)\n4641:                 compress_state_flat_inline2023__ssa_v0: pl.Tensor[[compress_state_block_num_inline2051__ssa_v0 * pl.const(2, pl.INDEX), 2048], pl.FP32, pl.MemRef(\"mem_ddr_21\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(compress_state__ssa_v0, [compress_state_block_num_inline2051__ssa_v0 * 2, 2048])\n4642:                 kv_flat_inline2039__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_121\", pl.const(0, pl.INT64), 0)] = cmp_out_inline1299__ssa_v0\n4643:                 cmp_kv_cache_flat_inline2036__ssa_v0: pl.Tensor[[cmp_block_num_inline2055__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16, pl.MemRef(\"mem_ddr_34\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(cmp_kv__ssa_v0, [cmp_block_num_inline2055__ssa_v0 * 32, 512])\n4644:                 ret__tmp_v0_20: pl.Tuple[pl.Tensor[[512, 1024], pl.FP32], pl.Tensor[[512, 1024], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.kv_score_proj_spmd, bs_inline2038__ssa_v0, x_flat_inline2021__ssa_v0, cmp_wkv__ssa_v0, cmp_wgate__ssa_v0, cmp4_kv_proj_pad_inline2031__ssa_v0, cmp4_score_proj_pad_inline2019__ssa_v0, deps=[late_dep_inline1297__ssa_v0], core_num=t_matmul_inline2013__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing]})\n4645:                 cmp4_kv_proj_pad_inline2031__ssa_v1: pl.Tensor[[512, 1024], pl.FP32, pl.MemRef(\"mem_ddr_122\", pl.const(0, pl.INT64), 2097152)] = ret__tmp_v0_20[0]\n4646:                 cmp4_score_proj_pad_inline2019__ssa_v1: pl.Tensor[[512, 1024], pl.FP32, pl.MemRef(\"mem_ddr_123\", pl.const(0, pl.INT64), 2097152)] = ret__tmp_v0_20[1]\n4647:                 _kv_score_tid_inline2015__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_20[2]\n4648:                 pooled_kv_inline2008__ssa_v0: pl.Tensor[[512, 512], pl.FP32, pl.MemRef(\"mem_ddr_124\", pl.const(0, pl.INT64), 1048576)] = pl.tensor.create([512, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4649:                 ret__tmp_v0_21: pl.Tuple[pl.Tensor[[512, 512], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.scatter_softmax_pool_spmd, cmp_positions_inline1320__ssa_v0, s_dim_inline2020__ssa_v0, pooled_kv_inline2008__ssa_v0, cmp4_score_proj_pad_inline2019__ssa_v1, cmp_ape__ssa_v0, cmp4_kv_proj_pad_inline2031__ssa_v1, cmp_state_table_inline1275__ssa_v0, compress_state_flat_inline2023__ssa_v0, deps=[_kv_score_tid_inline2015__ssa_v0], core_num=b_dim_inline2018__ssa_v0, attrs={\"arg_directions\": [pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input]})\n4650:                 pooled_kv_inline2008__rv_v2: pl.Tensor[[512, 512], pl.FP32, pl.MemRef(\"mem_ddr_125\", pl.const(0, pl.INT64), 1048576)] = ret__tmp_v0_21[0]\n4651:                 pool_tid_inline1994__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_21[1]\n4652:                 ret__tmp_v0_22: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.compress_state_commit_spmd, compress_state_flat_inline2023__ssa_v0, s_dim_inline2020__ssa_v0, cmp_state_slots_inline1247__ssa_v0, cmp_positions_inline1320__ssa_v0, cmp4_kv_proj_pad_inline2031__ssa_v1, cmp4_score_proj_pad_inline2019__ssa_v1, cmp_ape__ssa_v0, deps=[pool_tid_inline1994__ssa_v0], core_num=b_dim_inline2018__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input]})\n4653:                 tid__ssa_v16: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_22[0]\n4654:                 normed_kv_inline2016__ssa_v0: pl.Tensor[[512, 512], pl.FP32, pl.MemRef(\"mem_ddr_126\", pl.const(0, pl.INT64), 1048576)] = pl.tensor.create([512, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4655:                 norm_w_2d_inline2060__ssa_v0: pl.Tensor[[1, 512], pl.BF16, pl.MemRef(\"mem_ddr_20\", pl.const(0, pl.INT64), 1024)] = pl.tensor.reshape(cmp_norm_w__ssa_v0, [1, 512])\n4656:                 ret__tmp_v0_23: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.rmsnorm_rope_cache_write_spmd, bs_inline2038__ssa_v0, cmp_cos_il_full_inline1249__rv_v2, cmp_sin_signed_full_inline1263__rv_v2, pooled_kv_inline2008__rv_v2, normed_kv_inline2016__ssa_v0, norm_w_2d_inline2060__ssa_v0, cmp_kv_cache_flat_inline2036__ssa_v0, kv_flat_inline2039__ssa_v0, cmp_slots_inline1296__ssa_v0, deps=[pool_tid_inline1994__ssa_v0], core_num=rms_blocks_inline2061__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing, pl.adir.input]})\n4657:                 cache_write_tid_inline2062__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_23[0]\n4658:                 cmp_out_inline1299__ssa_v1: pl.Tensor[[kv_dim_inline1261__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_127\", pl.const(0, pl.INT64), 0)] = cmp_out_inline1299__ssa_v0\n4659:                 cmp_cache_write_tid_inline1237__ssa_v0: pl.Scalar[pl.TASK_ID] = cache_write_tid_inline2062__ssa_v0\n4660:                 cache_ready_dep_inline1304__ssa_v0: pl.Scalar[pl.TASK_ID] = pl.system.task_dummy(deps=[ori_cache_write_tid_inline1279__ssa_v0, cmp_cache_write_tid_inline1237__ssa_v0])\n4661:                 idx_kv_unused_inline1241__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 128], pl.FP32, pl.MemRef(\"mem_ddr_128\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([kv_dim_inline1261__ssa_v0, 128], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4662:                 b_dim_inline2158__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(inner_state_table_inline1324__ssa_v0, 0)\n4663:                 bs_inline2140__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_full_inline1240__rv_v5, 0)\n4664:                 s_dim_inline2127__ssa_v0: pl.Scalar[pl.INDEX] = bs_inline2140__ssa_v0 // b_dim_inline2158__ssa_v0\n4665:                 t_matmul_inline2119__ssa_v0: pl.Scalar[pl.INDEX] = (bs_inline2140__ssa_v0 + 15) // 16 * 16\n4666:                 rms_blocks_inline2124__ssa_v0: pl.Scalar[pl.INDEX] = (bs_inline2140__ssa_v0 + 15) // 16\n4667:                 x_flat_inline2162__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_129\", pl.const(0, pl.INT64), 0)] = x_normed_full_inline1240__rv_v5\n4668:                 kv_proj_pad_inline2129__ssa_v0: pl.Tensor[[512, 256], pl.FP32, pl.MemRef(\"mem_ddr_130\", pl.const(0, pl.INT64), 524288)] = pl.tensor.create([512, 256], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4669:                 score_proj_pad_inline2143__ssa_v0: pl.Tensor[[512, 256], pl.FP32, pl.MemRef(\"mem_ddr_131\", pl.const(0, pl.INT64), 524288)] = pl.tensor.create([512, 256], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4670:                 compress_state_block_num_inline2109__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(inner_compress_state__ssa_v0, 0)\n4671:                 idx_block_num_inline2101__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(idx_kv_cache__ssa_v0, 0)\n4672:                 compress_state_flat_inline2139__ssa_v0: pl.Tensor[[compress_state_block_num_inline2109__ssa_v0 * pl.const(2, pl.INDEX), 512], pl.FP32, pl.MemRef(\"mem_ddr_31\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(inner_compress_state__ssa_v0, [compress_state_block_num_inline2109__ssa_v0 * 2, 512])\n4673:                 kv_flat_inline2098__ssa_v0: pl.Tensor[[kv_dim_inline1261__ssa_v0, 128], pl.FP32, pl.MemRef(\"mem_ddr_132\", pl.const(0, pl.INT64), 0)] = idx_kv_unused_inline1241__ssa_v0\n4674:                 idx_kv_cache_flat_inline2161__ssa_v0: pl.Tensor[[idx_block_num_inline2101__ssa_v0 * pl.const(32, pl.INDEX), 128], pl.INT8, pl.MemRef(\"mem_ddr_36\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_kv_cache__ssa_v0, [idx_block_num_inline2101__ssa_v0 * 32, 128])\n4675:                 idx_kv_scale_flat_inline2116__ssa_v0: pl.Tensor[[idx_block_num_inline2101__ssa_v0 * pl.const(32, pl.INDEX), 1], pl.FP32, pl.MemRef(\"mem_ddr_37\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_kv_scale__ssa_v0, [idx_block_num_inline2101__ssa_v0 * 32, 1])\n4676:                 ret__tmp_v0_24: pl.Tuple[pl.Tensor[[512, 256], pl.FP32], pl.Tensor[[512, 256], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.kv_score_proj_spmd_0, bs_inline2140__ssa_v0, x_flat_inline2162__ssa_v0, inner_wkv__ssa_v0, inner_wgate__ssa_v0, kv_proj_pad_inline2129__ssa_v0, score_proj_pad_inline2143__ssa_v0, deps=[late_dep_inline1297__ssa_v0], core_num=t_matmul_inline2119__ssa_v0 // 2, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing]})\n4677:                 kv_proj_pad_inline2129__ssa_v1: pl.Tensor[[512, 256], pl.FP32, pl.MemRef(\"mem_ddr_133\", pl.const(0, pl.INT64), 524288)] = ret__tmp_v0_24[0]\n4678:                 score_proj_pad_inline2143__ssa_v1: pl.Tensor[[512, 256], pl.FP32, pl.MemRef(\"mem_ddr_134\", pl.const(0, pl.INT64), 524288)] = ret__tmp_v0_24[1]\n4679:                 _kv_score_tid_inline2110__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_24[2]\n4680:                 pooled_kv_inline2131__ssa_v0: pl.Tensor[[512, 128], pl.FP32, pl.MemRef(\"mem_ddr_135\", pl.const(0, pl.INT64), 262144)] = pl.tensor.create([512, 128], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4681:                 ret__tmp_v0_25: pl.Tuple[pl.Tensor[[512, 128], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.scatter_softmax_pool_spmd_0, cmp_positions_inline1320__ssa_v0, s_dim_inline2127__ssa_v0, pooled_kv_inline2131__ssa_v0, score_proj_pad_inline2143__ssa_v1, inner_ape__ssa_v0, kv_proj_pad_inline2129__ssa_v1, inner_state_table_inline1324__ssa_v0, compress_state_flat_inline2139__ssa_v0, deps=[_kv_score_tid_inline2110__ssa_v0], core_num=b_dim_inline2158__ssa_v0, attrs={\"arg_directions\": [pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input]})\n4682:                 pooled_kv_inline2131__rv_v2: pl.Tensor[[512, 128], pl.FP32, pl.MemRef(\"mem_ddr_136\", pl.const(0, pl.INT64), 262144)] = ret__tmp_v0_25[0]\n4683:                 pool_tid_inline2128__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_25[1]\n4684:                 ret__tmp_v0_26: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.compress_state_commit_spmd_0, compress_state_flat_inline2139__ssa_v0, s_dim_inline2127__ssa_v0, inner_state_slots_inline1257__ssa_v0, cmp_positions_inline1320__ssa_v0, kv_proj_pad_inline2129__ssa_v1, score_proj_pad_inline2143__ssa_v1, inner_ape__ssa_v0, deps=[pool_tid_inline2128__ssa_v0], core_num=b_dim_inline2158__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input]})\n4685:                 tid__ssa_v17: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_26[0]\n4686:                 normed_kv_inline2164__ssa_v0: pl.Tensor[[512, 128], pl.BF16, pl.MemRef(\"mem_ddr_137\", pl.const(0, pl.INT64), 131072)] = pl.tensor.create([512, 128], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4687:                 norm_w_2d_inline2173__ssa_v0: pl.Tensor[[1, 128], pl.BF16, pl.MemRef(\"mem_ddr_30\", pl.const(0, pl.INT64), 256)] = pl.tensor.reshape(inner_norm_w__ssa_v0, [1, 128])\n4688:                 ret__tmp_v0_27: pl.Tuple[pl.Tensor[[512, 128], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.rmsnorm_rope_spmd, bs_inline2140__ssa_v0, cmp_cos_il_full_inline1249__rv_v2, cmp_sin_signed_full_inline1263__rv_v2, pooled_kv_inline2131__rv_v2, normed_kv_inline2164__ssa_v0, norm_w_2d_inline2173__ssa_v0, deps=[pool_tid_inline2128__ssa_v0], core_num=rms_blocks_inline2124__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing, pl.adir.input]})\n4689:                 normed_kv_inline2164__ssa_v4: pl.Tensor[[512, 128], pl.BF16, pl.MemRef(\"mem_ddr_138\", pl.const(0, pl.INT64), 131072)] = ret__tmp_v0_27[0]\n4690:                 rms_tid_inline2093__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_27[1]\n4691:                 kv_final_inline2118__ssa_v0: pl.Tensor[[512, 128], pl.FP32, pl.MemRef(\"mem_ddr_139\", pl.const(0, pl.INT64), 262144)] = pl.tensor.create([512, 128], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4692:                 ret__tmp_v0_28: pl.Tuple[pl.Tensor[[512, 128], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.kv_hadamard_spmd, normed_kv_inline2164__ssa_v4, kv_final_inline2118__ssa_v0, hadamard_idx__ssa_v0, deps=[rms_tid_inline2093__ssa_v0], core_num=rms_blocks_inline2124__ssa_v0, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.input]})\n4693:                 kv_final_inline2118__rv_v2: pl.Tensor[[512, 128], pl.FP32, pl.MemRef(\"mem_ddr_140\", pl.const(0, pl.INT64), 262144)] = ret__tmp_v0_28[0]\n4694:                 hadamard_tid_inline2075__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_28[1]\n4695:                 ret__tmp_v0_29: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.kv_and_cache_write_spmd, bs_inline2140__ssa_v0, kv_final_inline2118__rv_v2, idx_kv_cache_flat_inline2161__ssa_v0, kv_flat_inline2098__ssa_v0, idx_slots_inline1322__ssa_v0, idx_kv_scale_flat_inline2116__ssa_v0, deps=[hadamard_tid_inline2075__ssa_v0], core_num=rms_blocks_inline2124__ssa_v0, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.output_existing, pl.adir.output_existing, pl.adir.input, pl.adir.output_existing]})\n4696:                 _write_tid_inline2106__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_29[0]\n4697:                 idx_cache_write_tid_inline1316__ssa_v0: pl.Scalar[pl.TASK_ID] = _write_tid_inline2106__ssa_v0\n4698:                 bs_inline2301__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(x_normed_t_inline1243__phi_v4, 0)\n4699:                 bs_heads_inline2228__ssa_v0: pl.Scalar[pl.INDEX] = bs_inline2301__ssa_v0 * 64\n4700:                 row_blocks_inline2258__ssa_v0: pl.Scalar[pl.INDEX] = (bs_inline2301__ssa_v0 + 15) // 16\n4701:                 qr_acc_pad_inline2225__ssa_v0: pl.Tensor[[256, 8192], pl.INT32, pl.MemRef(\"mem_ddr_141\", pl.const(0, pl.INT64), 8388608)] = pl.tensor.create([256, 8192], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4702:                 ret__tmp_v0_30: pl.Tuple[pl.Tensor[[256, 8192], pl.INT32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.idx_qr_proj_matmul_spmd, bs_inline2301__ssa_v0, qr_acc_pad_inline2225__ssa_v0, qr_inline1255__ssa_v0, idx_wq_b__ssa_v0, core_num=row_blocks_inline2258__ssa_v0 * 8, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.input, pl.adir.input]})\n4703:                 qr_acc_pad_inline2225__rv_v2: pl.Tensor[[256, 8192], pl.INT32, pl.MemRef(\"mem_ddr_142\", pl.const(0, pl.INT64), 8388608)] = ret__tmp_v0_30[0]\n4704:                 tid__ssa_v18: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_30[1]\n4705:                 qr_proj_inline2268__ssa_v0: pl.Tensor[[bs_inline2301__ssa_v0, 8192], pl.FP32, pl.MemRef(\"mem_ddr_143\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([bs_inline2301__ssa_v0, 8192], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4706:                 ret__tmp_v0_31: pl.Tuple[pl.Tensor[[bs_inline2301__ssa_v0, 8192], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.idx_qr_proj_dequant_spmd, idx_wq_b_scale__ssa_v0, qr_proj_inline2268__ssa_v0, bs_inline2301__ssa_v0, qr_acc_pad_inline2225__rv_v2, qr_scale_inline1310__ssa_v0, core_num=8, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input]})\n4707:                 qr_proj_inline2268__rv_v2: pl.Tensor[[bs_inline2301__ssa_v0, 8192], pl.FP32, pl.MemRef(\"mem_ddr_144\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_31[0]\n4708:                 tid__ssa_v19: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_31[1]\n4709:                 qr_proj_flat_inline2295__ssa_v0: pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.FP32, pl.MemRef(\"mem_ddr_144\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(qr_proj_inline2268__rv_v2, [bs_heads_inline2228__ssa_v0, 128])\n4710:                 qr_bf16_inline2223__ssa_v0: pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.BF16, pl.MemRef(\"mem_ddr_145\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([bs_heads_inline2228__ssa_v0, 128], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4711:                 rope_swap_idx_t_inline2189__ssa_v0: pl.Tensor[[32, 64], pl.INT32, pl.MemRef(\"mem_ddr_146\", pl.const(0, pl.INT64), 8192)] = pl.tensor.create([32, 64], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4712:                 ret__tmp_v0_32: pl.Tuple[pl.Tensor[[32, 64], pl.INT32], pl.Scalar[pl.TASK_ID]] = pl.submit(self.qr_rope_swap_idx, rope_swap_idx_t_inline2189__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.output_existing]})\n4713:                 rope_swap_idx_t_inline2189__ssa_v1: pl.Tensor[[32, 64], pl.INT32, pl.MemRef(\"mem_ddr_147\", pl.const(0, pl.INT64), 8192)] = ret__tmp_v0_32[0]\n4714:                 tid__ssa_v1: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_32[1]\n4715:                 ret__tmp_v0_33: pl.Tuple[pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qr_rope_spmd, rope_swap_idx_t_inline2189__ssa_v1, idx_cos_il_inline1282__rv_v2, idx_sin_signed_inline1307__rv_v2, qr_proj_flat_inline2295__ssa_v0, qr_bf16_inline2223__ssa_v0, core_num=bs_heads_inline2228__ssa_v0 // 32, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing]})\n4716:                 qr_bf16_inline2223__ssa_v1: pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.BF16, pl.MemRef(\"mem_ddr_148\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_33[0]\n4717:                 tid__ssa_v20: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_33[1]\n4718:                 qh_acc_gm_inline2179__ssa_v0: pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.FP32, pl.MemRef(\"mem_ddr_149\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([bs_heads_inline2228__ssa_v0, 128], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4719:                 ret__tmp_v0_34: pl.Tuple[pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qr_hadamard_matmul_spmd, qr_bf16_inline2223__ssa_v1, hadamard_idx__ssa_v0, qh_acc_gm_inline2179__ssa_v0, core_num=bs_heads_inline2228__ssa_v0 // 64, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.input, pl.adir.output_existing]})\n4720:                 qh_acc_gm_inline2179__ssa_v1: pl.Tensor[[bs_heads_inline2228__ssa_v0, 128], pl.FP32, pl.MemRef(\"mem_ddr_150\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_34[0]\n4721:                 tid__ssa_v21: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_34[1]\n4722:                 qr_hadamard_i8_inline2177__ssa_v0: pl.Tensor[[16384, 128], pl.INT8, pl.MemRef(\"mem_ddr_151\", pl.const(0, pl.INT64), 2097152)] = pl.tensor.create([16384, 128], dtype=pl.INT8, layout=pl.TensorLayout.ND)\n4723:                 qr_hadamard_scale_dq_inline2234__ssa_v0: pl.Tensor[[16384, 1], pl.FP32, pl.MemRef(\"mem_ddr_152\", pl.const(0, pl.INT64), 65536)] = pl.tensor.create([16384, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4724:                 ret__tmp_v0_35: pl.Tuple[pl.Tensor[[16384, 1], pl.FP32], pl.Tensor[[16384, 128], pl.INT8], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qr_hadamard_quant_spmd, qh_acc_gm_inline2179__ssa_v1, qr_hadamard_scale_dq_inline2234__ssa_v0, qr_hadamard_i8_inline2177__ssa_v0, core_num=bs_heads_inline2228__ssa_v0 // 64, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.output_existing]})\n4725:                 qr_hadamard_scale_dq_inline2234__ssa_v1: pl.Tensor[[16384, 1], pl.FP32, pl.MemRef(\"mem_ddr_153\", pl.const(0, pl.INT64), 65536)] = ret__tmp_v0_35[0]\n4726:                 qr_hadamard_i8_inline2177__rv_v2: pl.Tensor[[16384, 128], pl.INT8, pl.MemRef(\"mem_ddr_154\", pl.const(0, pl.INT64), 2097152)] = ret__tmp_v0_35[1]\n4727:                 qh_quant_tid_inline2182__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_35[2]\n4728:                 x_flat_inline2242__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_155\", pl.const(0, pl.INT64), 0)] = x_normed_t_inline1243__phi_v4\n4729:                 weights_inline2244__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_156\", pl.const(0, pl.INT64), 65536)] = pl.tensor.create([256, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4730:                 weights_partial_inline2245__ssa_v0: pl.Tensor[[1024, 64], pl.FP32, pl.MemRef(\"mem_ddr_157\", pl.const(0, pl.INT64), 262144)] = pl.tensor.create([1024, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4731:                 ret__tmp_v0_36: pl.Tuple[pl.Tensor[[1024, 64], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.weights_proj_spmd, bs_inline2301__ssa_v0, x_flat_inline2242__ssa_v0, weights_proj__ssa_v0, weights_partial_inline2245__ssa_v0, deps=[late_dep_inline1297__ssa_v0], core_num=row_blocks_inline2258__ssa_v0 * 4, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.output_existing]})\n4732:                 weights_partial_inline2245__ssa_v1: pl.Tensor[[1024, 64], pl.FP32, pl.MemRef(\"mem_ddr_158\", pl.const(0, pl.INT64), 262144)] = ret__tmp_v0_36[0]\n4733:                 _weights_tid_inline2286__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_36[1]\n4734:                 ret__tmp_v0_37: pl.Tuple[pl.Tensor[[256, 64], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.weights_proj_reduce_spmd, weights_partial_inline2245__ssa_v1, weights_inline2244__ssa_v0, core_num=row_blocks_inline2258__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing]})\n4735:                 weights_inline2244__ssa_v1: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_159\", pl.const(0, pl.INT64), 65536)] = ret__tmp_v0_37[0]\n4736:                 weights_tid_inline2256__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_37[1]\n4737:                 bs_inline61_inline2238__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(idx_positions_inline1323__ssa_v0, 0)\n4738:                 b_dim_inline57_inline2261__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(idx_block_table__ssa_v0, 0)\n4739:                 idx_block_num_inline53_inline2264__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(idx_kv_cache__ssa_v0, 0)\n4740:                 idx_table_len_inline55_inline2193__ssa_v0: pl.Scalar[pl.INDEX] = b_dim_inline57_inline2261__ssa_v0 * 8192\n4741:                 kv_cache_i8_flat_inline46_inline2265__ssa_v0: pl.Tensor[[idx_block_num_inline53_inline2264__ssa_v0 * pl.const(32, pl.INDEX), 128], pl.INT8, pl.MemRef(\"mem_ddr_36\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_kv_cache__ssa_v0, [idx_block_num_inline53_inline2264__ssa_v0 * 32, 128])\n4742:                 kv_scale_flat_inline50_inline2214__ssa_v0: pl.Tensor[[idx_block_num_inline53_inline2264__ssa_v0 * pl.const(32, pl.INDEX), 1], pl.FP32, pl.MemRef(\"mem_ddr_37\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_kv_scale__ssa_v0, [idx_block_num_inline53_inline2264__ssa_v0 * 32, 1])\n4743:                 idx_block_table_flat_inline47_inline2186__ssa_v0: pl.Tensor[[idx_table_len_inline55_inline2193__ssa_v0], pl.INT32, pl.MemRef(\"mem_ddr_38\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(idx_block_table__ssa_v0, [idx_table_len_inline55_inline2193__ssa_v0])\n4744:                 pair_arena_inline71_inline2266__ssa_v0: pl.Tensor[[4192, 1024], pl.FP32, pl.MemRef(\"mem_ddr_160\", pl.const(0, pl.INT64), 17170432)] = pl.tensor.create([4192, 1024], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4745:                 with pl.scope():\n4746:                     score_arena_inline44_inline2267__ssa_v0: pl.Tensor[[bs_inline61_inline2238__ssa_v0, 262144], pl.FP32, pl.MemRef(\"mem_ddr_161\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([bs_inline61_inline2238__ssa_v0, 262144], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4747:                     gm_pipe_buffer_0: pl.Tensor[[1], pl.FP32, pl.MemRef(\"mem_ddr_162\", pl.const(0, pl.INT64), 4)] = pl.tensor.create([1], dtype=pl.FP32, layout=pl.TensorLayout.ND, manual_dep=True)\n4748:                     ret__tmp_v0_38: pl.Tuple[pl.Tensor[[bs_inline61_inline2238__ssa_v0, 262144], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.indexer_score_leaf_wave_spmd, idx_positions_inline1323__ssa_v0, score_arena_inline44_inline2267__ssa_v0, kv_seq_lens__ssa_v0, qr_hadamard_i8_inline2177__rv_v2, qr_hadamard_scale_dq_inline2234__ssa_v1, weights_inline2244__ssa_v1, idx_block_table_flat_inline47_inline2186__ssa_v0, kv_cache_i8_flat_inline46_inline2265__ssa_v0, kv_scale_flat_inline50_inline2214__ssa_v0, gm_pipe_buffer_0, deps=[qh_quant_tid_inline2182__ssa_v0, weights_tid_inline2256__ssa_v0, idx_cache_write_tid_inline1316__ssa_v0], core_num=24, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing]})\n4749:                     score_arena_inline44_inline2267__rv_v2: pl.Tensor[[bs_inline61_inline2238__ssa_v0, 262144], pl.FP32, pl.MemRef(\"mem_ddr_163\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_38[0]\n4750:                     score_tid_inline45_inline2269__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_38[1]\n4751:                     ret__tmp_v0_39: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.decode_csa_test_indexer_topk_group_wave, idx_positions_inline1323__ssa_v0, kv_seq_lens__ssa_v0, score_arena_inline44_inline2267__rv_v2, pair_arena_inline71_inline2266__ssa_v0, deps=[score_tid_inline45_inline2269__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.inout]})\n4752:                     topk_tid_inline36_inline2174__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_39[0]\n4753:                     ret__tmp_v0_40: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.decode_csa_test_indexer_topk_query_merge, idx_positions_inline1323__ssa_v0, kv_seq_lens__ssa_v0, pair_arena_inline71_inline2266__ssa_v0, idx_topk_scores_inline1271__ssa_v0, idx_topk_inline1280__ssa_v0, deps=[topk_tid_inline36_inline2174__ssa_v0], core_num=bs_inline61_inline2238__ssa_v0, attrs={\"arg_directions\": [pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.output_existing, pl.adir.output_existing]})\n4754:                     _score_tid_inline29_inline2247__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_40[0]\n4755:                 idx_topk_scores_inline1271__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_164\", pl.const(0, pl.INT64), 0)] = idx_topk_scores_inline1271__ssa_v0\n4756:                 idx_topk_inline1280__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.INT32, pl.MemRef(\"mem_ddr_165\", pl.const(0, pl.INT64), 0)] = idx_topk_inline1280__ssa_v0\n4757:                 idx_topk_scores_inline1271__ssa_v2: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_166\", pl.const(0, pl.INT64), 0)] = idx_topk_scores_inline1271__ssa_v1\n4758:                 idx_topk_inline1280__ssa_v2: pl.Tensor[[t_dim_inline1251__ssa_v0, 512], pl.INT32, pl.MemRef(\"mem_ddr_167\", pl.const(0, pl.INT64), 0)] = idx_topk_inline1280__ssa_v1\n4759:                 ori_block_num_inline2362__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(kv_cache__ssa_v0, 0)\n4760:                 t_dim_inline2369__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(q_inline1246__ssa_v0, 0)\n4761:                 t_heads_inline2364__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline2369__ssa_v0 * 64\n4762:                 t_blk_inline2373__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline2369__ssa_v0 * 320\n4763:                 qk_items_inline2347__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline2369__ssa_v0 * 5\n4764:                 rope_cs_blocks_inline2380__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline2369__ssa_v0 // 8\n4765:                 ori_kv_flat_inline2344__ssa_v0: pl.Tensor[[ori_block_num_inline2362__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16, pl.MemRef(\"mem_ddr_33\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(kv_cache__ssa_v0, [ori_block_num_inline2362__ssa_v0 * 32, 512])\n4766:                 ret__tmp_v0_41: pl.Tuple[pl.Tensor[[ori_block_num_inline2362__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.submit(self.kv_touch, ori_kv_flat_inline2344__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.inout]})\n4767:                 ori_kv_flat_inline2344__ssa_v1: pl.Tensor[[ori_block_num_inline2362__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16, pl.MemRef(\"mem_ddr_168\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_41[0]\n4768:                 tid__ssa_v2: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_41[1]\n4769:                 sparse_bias_inline2381__ssa_v0: pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32, pl.MemRef(\"mem_ddr_169\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline2369__ssa_v0, 640], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4770:                 cmp_sparse_indices_inline2383__ssa_v0: pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32, pl.MemRef(\"mem_ddr_170\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline2369__ssa_v0, 512], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4771:                 valid_block_mask_inline2385__ssa_v0: pl.Tensor[[t_dim_inline2369__ssa_v0, 5], pl.INT32, pl.MemRef(\"mem_ddr_171\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_dim_inline2369__ssa_v0, 5], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4772:                 qk_order_inline2351__ssa_v0: pl.Tensor[[1280], pl.INT32, pl.MemRef(\"mem_ddr_172\", pl.const(0, pl.INT64), 5120)] = pl.tensor.create([1280], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4773:                 qk_wcur_inline2412__ssa_v0: pl.Tensor[[1], pl.INT32, pl.MemRef(\"mem_ddr_173\", pl.const(0, pl.INT64), 4)] = pl.tensor.create([1], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4774:                 ret__tmp_v0_42: pl.Tuple[pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32], pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.submit(self.csa_slots_build_valid_qk_plan, cmp_sparse_indices_inline2383__ssa_v0, sparse_bias_inline2381__ssa_v0, t_dim_inline2369__ssa_v0, idx_topk_inline1280__ssa_v2, position_ids_t1_inline1288__ssa_v0, valid_block_mask_inline2385__ssa_v0, window_swa_indices__ssa_v0, qk_wcur_inline2412__ssa_v0, qk_order_inline2351__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.inout, pl.adir.input, pl.adir.inout, pl.adir.output_existing]})\n4775:                 cmp_sparse_indices_inline2383__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 512], pl.INT32, pl.MemRef(\"mem_ddr_174\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_42[0]\n4776:                 sparse_bias_inline2381__rv_v2: pl.Tensor[[t_dim_inline2369__ssa_v0, 640], pl.FP32, pl.MemRef(\"mem_ddr_175\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_42[1]\n4777:                 qk_plan_tid_inline2387__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_42[2]\n4778:                 cmp_block_num_inline2376__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(cmp_kv__ssa_v0, 0)\n4779:                 cmp_kv_flat_inline2401__ssa_v0: pl.Tensor[[cmp_block_num_inline2376__ssa_v0 * pl.const(32, pl.INDEX), 512], pl.BF16, pl.MemRef(\"mem_ddr_34\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(cmp_kv__ssa_v0, [cmp_block_num_inline2376__ssa_v0 * 32, 512])\n4780:                 q_flat_inline2355__ssa_v0: pl.Tensor[[t_heads_inline2364__ssa_v0, 512], pl.BF16, pl.MemRef(\"mem_ddr_60\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(q_inline1246__ssa_v0, [t_heads_inline2364__ssa_v0, 512])\n4781:                 sparse_blk_mi_inline2404__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_176\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_blk_inline2373__ssa_v0, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4782:                 sparse_blk_li_inline2405__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_177\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_blk_inline2373__ssa_v0, 1], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4783:                 sparse_blk_oi_inline2398__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_178\", pl.const(0, pl.INT64), 0)] = pl.tensor.create([t_blk_inline2373__ssa_v0, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4784:                 gm_pipe_buffer_1: pl.Tensor[[1], pl.FP32, pl.MemRef(\"mem_ddr_179\", pl.const(0, pl.INT64), 4)] = pl.tensor.create([1], dtype=pl.FP32, layout=pl.TensorLayout.ND, manual_dep=True)\n4785:                 ret__tmp_v0_43: pl.Tuple[pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32], pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.qk_pv_spmd, qk_items_inline2347__ssa_v0, sparse_blk_li_inline2405__ssa_v0, sparse_blk_mi_inline2404__ssa_v0, sparse_blk_oi_inline2398__ssa_v0, qk_order_inline2351__ssa_v0, sparse_bias_inline2381__rv_v2, valid_block_mask_inline2385__ssa_v0, position_ids_t1_inline1288__ssa_v0, window_swa_indices__ssa_v0, ori_kv_flat_inline2344__ssa_v1, cmp_sparse_indices_inline2383__rv_v2, cmp_block_table__ssa_v0, cmp_kv_flat_inline2401__ssa_v0, q_flat_inline2355__ssa_v0, gm_pipe_buffer_1, deps=[qk_plan_tid_inline2387__ssa_v0, cache_ready_dep_inline1304__ssa_v0], core_num=24, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.output_existing, pl.adir.output_existing, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.output_existing]})\n4786:                 sparse_blk_li_inline2405__rv_v2: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_180\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_43[0]\n4787:                 sparse_blk_mi_inline2404__rv_v2: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_181\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_43[1]\n4788:                 sparse_blk_oi_inline2398__rv_v2: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_182\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_43[2]\n4789:                 qk_tid_inline2349__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_43[3]\n4790:                 rope_cos_il_inline2316__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_183\", pl.const(0, pl.INT64), 65536)] = pl.tensor.create([256, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4791:                 rope_sin_signed_inline2315__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_184\", pl.const(0, pl.INT64), 65536)] = pl.tensor.create([256, 64], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4792:                 rope_swap_idx_inline2314__ssa_v0: pl.Tensor[[16, 64], pl.INT32, pl.MemRef(\"mem_ddr_185\", pl.const(0, pl.INT64), 4096)] = pl.tensor.create([16, 64], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4793:                 ret__tmp_v0_44: pl.Tuple[pl.Tensor[[16, 64], pl.INT32], pl.Tensor[[256, 64], pl.FP32], pl.Tensor[[256, 64], pl.FP32], pl.Scalar[pl.TASK_ID]] = pl.submit(self.rope_cs, rope_swap_idx_inline2314__ssa_v0, rope_cos_il_inline2316__ssa_v0, rope_sin_signed_inline2315__ssa_v0, rope_cs_blocks_inline2380__ssa_v0, freqs_cos_local__ssa_v0, freqs_sin_local__ssa_v0, allow_early_resolve=True, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.output_existing, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input]})\n4794:                 rope_swap_idx_inline2314__ssa_v1: pl.Tensor[[16, 64], pl.INT32, pl.MemRef(\"mem_ddr_186\", pl.const(0, pl.INT64), 4096)] = ret__tmp_v0_44[0]\n4795:                 rope_cos_il_inline2316__rv_v2: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_187\", pl.const(0, pl.INT64), 65536)] = ret__tmp_v0_44[1]\n4796:                 rope_sin_signed_inline2315__rv_v2: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_188\", pl.const(0, pl.INT64), 65536)] = ret__tmp_v0_44[2]\n4797:                 rope_tid_inline2402__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_44[3]\n4798:                 sparse_blk_mi_inline1234__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_189\", pl.const(0, pl.INT64), 0)] = sparse_blk_mi_inline2404__rv_v2\n4799:                 sparse_blk_li_inline1283__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 1], pl.FP32, pl.MemRef(\"mem_ddr_190\", pl.const(0, pl.INT64), 0)] = sparse_blk_li_inline2405__rv_v2\n4800:                 sparse_blk_oi_inline1233__ssa_v0: pl.Tensor[[t_blk_inline2373__ssa_v0, 512], pl.FP32, pl.MemRef(\"mem_ddr_191\", pl.const(0, pl.INT64), 0)] = sparse_blk_oi_inline2398__rv_v2\n4801:                 rope_cos_il_inline1232__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_192\", pl.const(0, pl.INT64), 65536)] = rope_cos_il_inline2316__rv_v2\n4802:                 rope_sin_signed_inline1231__ssa_v0: pl.Tensor[[256, 64], pl.FP32, pl.MemRef(\"mem_ddr_193\", pl.const(0, pl.INT64), 65536)] = rope_sin_signed_inline2315__rv_v2\n4803:                 rope_swap_idx_inline1230__ssa_v0: pl.Tensor[[16, 64], pl.INT32, pl.MemRef(\"mem_ddr_194\", pl.const(0, pl.INT64), 4096)] = rope_swap_idx_inline2314__ssa_v1\n4804:                 qk_tid_inline1229__ssa_v0: pl.Scalar[pl.TASK_ID] = qk_tid_inline2349__ssa_v0\n4805:                 attn_rope_tid_inline1294__ssa_v0: pl.Scalar[pl.TASK_ID] = rope_tid_inline2402__ssa_v0\n4806:                 attention_grouped_inline1276__ssa_v0: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_195\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.create([2048, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4807:                 pack_work_count_inline1228__ssa_v0: pl.Scalar[pl.INDEX] = t_dim_inline1251__ssa_v0 // 8 * 4\n4808:                 ret__tmp_v0_45: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.csa_merge_pack_publish_spmd, attention_grouped_inline1276__ssa_v0, pack_work_count_inline1228__ssa_v0, sparse_blk_mi_inline1234__ssa_v0, sparse_blk_li_inline1283__ssa_v0, sparse_blk_oi_inline1233__ssa_v0, attn_sink__ssa_v0, rope_cos_il_inline1232__ssa_v0, rope_sin_signed_inline1231__ssa_v0, rope_swap_idx_inline1230__ssa_v0, tp_rank__ssa_v0, attention_window__ssa_v0, group_base__ssa_v0, attention_signal__ssa_v0, attention_window_ctx, attention_signal_ctx, deps=[qk_tid_inline1229__ssa_v0, attn_rope_tid_inline1294__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4809:                 publish_tid_inline1260__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_45[0]\n4810:                 ret__tmp_v0_46: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.o_group_a2a_wait, tp_rank__ssa_v0, attention_signal__ssa_v0, attention_signal_ctx, deps=[publish_tid_inline1260__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n4811:                 wait_tid_inline2436__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_46[0]\n4812:                 ret__tmp_v0_47: pl.Tuple[pl.Tensor[[2048, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.o_group_a2a_gather_spmd, attention_local_flat_inline1292__ssa_v0, attention_window__ssa_v0, attention_window_ctx, deps=[wait_tid_inline2436__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input, pl.adir.scalar]})\n4813:                 attention_local_flat_inline1292__rv_v2: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_196\", pl.const(0, pl.INT64), 16777216)] = ret__tmp_v0_47[0]\n4814:                 gather_tid_inline2431__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_47[1]\n4815:                 ret__tmp_v0_48: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.o_group_a2a_complete, attention_local_flat_inline1292__rv_v2, tp_rank__ssa_v0, attention_signal__ssa_v0, group_base__ssa_v0, attention_signal_ctx, deps=[gather_tid_inline2431__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4816:                 tid__ssa_v3: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_48[0]\n4817:                 attention_local_flat_inline1292__ssa_v6: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_197\", pl.const(0, pl.INT64), 16777216)] = attention_local_flat_inline1292__rv_v2\n4818:                 attention_signal__ssa_v1: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_198\", pl.const(0, pl.INT64), 8)] = attention_signal__ssa_v0\n4819:                 attention_local_groups_inline1321__ssa_v0: pl.Tensor[[4, 512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_197\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.reshape(attention_local_flat_inline1292__ssa_v6, [4, 512, 4096])\n4820:                 attn_2d_inline2548__ssa_v0: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_197\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.reshape(attention_local_groups_inline1321__ssa_v0, [2048, 4096])\n4821:                 wo_a_flat_inline2521__ssa_v0: pl.Tensor[[4096, 4096], pl.BF16, pl.MemRef(\"mem_ddr_50\", pl.const(0, pl.INT64), 33554432)] = pl.tensor.reshape(wo_a__ssa_v0, [4096, 4096])\n4822:                 publish_all_inline2525__ssa_v0: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_199\", pl.const(0, pl.INT64), 4194304)] = pl.tensor.create([512, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4823:                 for owner_inline2504__idx_v0, (publish_all_inline2525__iter_v1,) in pl.parallel(2, init_values=(publish_all_inline2525__ssa_v0,)):\n4824:                     with pl.scope():\n4825:                         own_base_inline2502__ssa_v0: pl.Scalar[pl.INDEX] = owner_inline2504__idx_v0 * 256\n4826:                         own_a_fp32_inline2500__ssa_v0: pl.Tensor[[256, 4096], pl.FP32, pl.MemRef(\"mem_ddr_200\", pl.const(0, pl.INT64), 4194304)] = pl.tensor.create([256, 4096], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n4827:                         own_a_i8_inline2497__ssa_v0: pl.Tensor[[256, 4096], pl.INT8, pl.MemRef(\"mem_ddr_201\", pl.const(0, pl.INT64), 1048576)] = pl.tensor.create([256, 4096], dtype=pl.INT8, layout=pl.TensorLayout.ND)\n4828:                         own_scale_inline2494__ssa_v0: pl.Tensor[[4, 256], pl.FP32, pl.MemRef(\"mem_ddr_202\", pl.const(0, pl.INT64), 4096)] = pl.tensor.create([4, 256], dtype=pl.FP32, layout=pl.TensorLayout.ND, manual_dep=True)\n4829:                         own_b_i32_inline2528__ssa_v0: pl.Tensor[[256, 16384], pl.INT32, pl.MemRef(\"mem_ddr_203\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.create([256, 16384], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4830:                         for local_group_inline2514__idx_v0, (own_a_fp32_inline2500__iter_v1, own_a_i8_inline2497__iter_v1, own_b_i32_inline2528__iter_v1, own_scale_inline2494__iter_v1) in pl.parallel(4, init_values=(own_a_fp32_inline2500__ssa_v0, own_a_i8_inline2497__ssa_v0, own_b_i32_inline2528__ssa_v0, own_scale_inline2494__ssa_v0)):\n4831:                             with pl.scope():\n4832:                                 attention_row_inline2526__ssa_v0: pl.Scalar[pl.INDEX] = local_group_inline2514__idx_v0 * 512 + own_base_inline2502__ssa_v0\n4833:                                 o_a_col_inline2496__ssa_v0: pl.Scalar[pl.INDEX] = local_group_inline2514__idx_v0 * 1024\n4834:                                 own_a_fp32_inline2500__ssa_v3: pl.Tensor[[256, 4096], pl.FP32, pl.MemRef(\"mem_ddr_204\", pl.const(0, pl.INT64), 4194304)] = self.tp_o_a_spmd(attention_row_inline2526__ssa_v0, o_a_col_inline2496__ssa_v0, attn_2d_inline2548__ssa_v0, wo_a_flat_inline2521__ssa_v0, own_a_fp32_inline2500__iter_v1, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.output_existing], \"core_num\": 16})\n4835:                                 ret__tmp_v0_49: pl.Tuple[pl.Tensor[[4, 256], pl.FP32], pl.Tensor[[256, 4096], pl.INT8]] = self.tp_o_a_quant_spmd(own_a_i8_inline2497__iter_v1, own_scale_inline2494__iter_v1, own_a_fp32_inline2500__ssa_v3, o_a_col_inline2496__ssa_v0, local_group_inline2514__idx_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.output_existing, pl.adir.input, pl.adir.scalar, pl.adir.scalar], \"core_num\": 6})\n4836:                                 own_scale_inline2494__rv_v4: pl.Tensor[[4, 256], pl.FP32, pl.MemRef(\"mem_ddr_205\", pl.const(0, pl.INT64), 4096)] = ret__tmp_v0_49[0]\n4837:                                 own_a_i8_inline2497__rv_v7: pl.Tensor[[256, 4096], pl.INT8, pl.MemRef(\"mem_ddr_206\", pl.const(0, pl.INT64), 1048576)] = ret__tmp_v0_49[1]\n4838:                                 own_b_i32_inline2528__rv_v4: pl.Tensor[[256, 16384], pl.INT32, pl.MemRef(\"mem_ddr_207\", pl.const(0, pl.INT64), 16777216)] = self.tp_o_b_spmd(own_b_i32_inline2528__iter_v1, own_a_i8_inline2497__rv_v7, o_a_col_inline2496__ssa_v0, wo_b__ssa_v0, local_group_inline2514__idx_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input, pl.adir.scalar, pl.adir.input, pl.adir.scalar], \"core_num\": 16})\n4839:                                 own_a_fp32_inline2500__rv_v2, own_a_i8_inline2497__rv_v2, own_b_i32_inline2528__rv_v2, own_scale_inline2494__rv_v2 = pl.yield_(own_a_fp32_inline2500__ssa_v3, own_a_i8_inline2497__rv_v7, own_b_i32_inline2528__rv_v4, own_scale_inline2494__rv_v4)\n4840:                         publish_all_inline2525__rv_v4: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_212\", pl.const(0, pl.INT64), 4194304)] = self.tp_o_b_dequant_spmd(publish_all_inline2525__iter_v1, own_b_i32_inline2528__rv_v2, own_scale_inline2494__rv_v2, wo_b_scale__ssa_v0, owner_inline2504__idx_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.scalar], \"core_num\": 12})\n4841:                         publish_all_inline2525__rv_v2: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_213\", pl.const(0, pl.INT64), 4194304)] = pl.yield_(publish_all_inline2525__rv_v4)\n4842:                 ret__tmp_v0_50: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.tp_o_b_publish_spmd, tp_rank__ssa_v0, o_window__ssa_v0, group_base__ssa_v0, publish_all_inline2525__rv_v2, o_signal__ssa_v0, o_window_ctx, o_signal_ctx, core_num=24, attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4843:                 publish_tid_inline2454__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_50[0]\n4844:                 ret__tmp_v0_51: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.tp_o_rs_wait, tp_rank__ssa_v0, o_signal__ssa_v0, o_signal_ctx, deps=[publish_tid_inline2454__ssa_v0], attrs={\"arg_directions\": [pl.adir.scalar, pl.adir.input, pl.adir.scalar]})\n4845:                 wait_tid_inline2450__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_51[0]\n4846:                 ret__tmp_v0_52: pl.Tuple[pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16], pl.Scalar[pl.TASK_ID]] = pl.spmd_submit(self.tp_o_rs_reduce_spmd, o_window__ssa_v0, attn_out_inline1284__ssa_v0, o_window_ctx, deps=[wait_tid_inline2450__ssa_v0], core_num=48, attrs={\"arg_directions\": [pl.adir.input, pl.adir.output_existing, pl.adir.scalar]})\n4847:                 attn_out_inline1284__ssa_v1: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_214\", pl.const(0, pl.INT64), 0)] = ret__tmp_v0_52[0]\n4848:                 reduce_tid_inline2543__ssa_v0: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_52[1]\n4849:                 ret__tmp_v0_53: pl.Tuple[pl.Scalar[pl.TASK_ID]] = pl.submit(self.tp_o_rs_complete, attn_out_inline1284__ssa_v1, tp_rank__ssa_v0, o_signal__ssa_v0, group_base__ssa_v0, o_signal_ctx, deps=[reduce_tid_inline2543__ssa_v0], attrs={\"arg_directions\": [pl.adir.inout, pl.adir.scalar, pl.adir.inout, pl.adir.scalar, pl.adir.scalar]})\n4850:                 tid__ssa_v4: pl.Scalar[pl.TASK_ID] = ret__tmp_v0_53[0]\n4851:                 _o_reduced_inline1269__ssa_v0: pl.Tensor[[t_dim_inline1251__ssa_v0, 4096], pl.BF16, pl.MemRef(\"mem_ddr_215\", pl.const(0, pl.INT64), 0)] = attn_out_inline1284__ssa_v1\n4852:                 o_signal__ssa_v1: pld.DistributedTensor[[2, 1], pl.INT32, pl.MemRef(\"mem_ddr_216\", pl.const(0, pl.INT64), 8)] = o_signal__ssa_v0\n4853:             with pl.scope():\n4854:                 t_dim_inline2576__ssa_v0: pl.Scalar[pl.INDEX] = pl.tensor.dim(attn_out_inline1284__ssa_v1, 0)\n4855:                 residual_flat_inline2567__ssa_v0: pl.Tensor[[t_dim_inline2576__ssa_v0, 16384], pl.FP32, pl.MemRef(\"mem_ddr_0\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(x_hc__ssa_v0, [t_dim_inline2576__ssa_v0, 16384])\n4856:                 y_flat_inline2568__ssa_v0: pl.Tensor[[t_dim_inline2576__ssa_v0, 16384], pl.FP32, pl.MemRef(\"mem_ddr_53\", pl.const(0, pl.INT64), 0)] = pl.tensor.reshape(x_out__ssa_v0, [t_dim_inline2576__ssa_v0, 16384])\n4857:                 token_tiles_inline2571__ssa_v0: pl.Scalar[pl.INDEX] = (t_dim_inline2576__ssa_v0 + 3) // 4\n4858:                 self.hc_post_spmd(y_flat_inline2568__ssa_v0, t_dim_inline2576__ssa_v0, attn_out_inline1284__ssa_v1, post_t_inline1277__phi_v2, comb_t_inline1267__ssa_v1, residual_flat_inline2567__ssa_v0, attrs={\"arg_directions\": [pl.adir.output_existing, pl.adir.scalar, pl.adir.input, pl.adir.input, pl.adir.input, pl.adir.input], \"core_num\": token_tiles_inline2571__ssa_v0})\n4859:             return x_out__ssa_v0\n4860:     @pl.function(level=pl.Level.HOST, role=pl.Role.Orchestrator)"
        }
      },
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "变化在 qk_pv 场景之外；当前图保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 299,
          "loops": 12,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 299,
          "loops": 12,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/48_after_MaterializeRuntimeScopes.py",
          "line": 2935,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/48_after_MaterializeRuntimeScopes.py",
          "line": 2627,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/48_after_MaterializeRuntimeScopes.py",
          "line": 2815,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/48_after_MaterializeRuntimeScopes.py",
          "line": 2940,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.49.ClassifyIterArgCarry",
      "index": 49,
      "name": "ClassifyIterArgCarry",
      "phase": "runtime",
      "lens": "control",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "program-source-only",
      "summary": "整份程序 IR 有变化；qk_pv family 与提炼 DAG 保持不变。",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": {
        "before": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/48_after_MaterializeRuntimeScopes.py",
          "text": "4822:                 publish_all_inline2525__ssa_v0: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_199\", pl.const(0, pl.INT64), 4194304)] = pl.tensor.create([512, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4823:                 for owner_inline2504__idx_v0, (publish_all_inline2525__iter_v1,) in pl.parallel(2, init_values=(publish_all_inline2525__ssa_v0,)):\n4824:                     with pl.scope():\n4829:                         own_b_i32_inline2528__ssa_v0: pl.Tensor[[256, 16384], pl.INT32, pl.MemRef(\"mem_ddr_203\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.create([256, 16384], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4830:                         for local_group_inline2514__idx_v0, (own_a_fp32_inline2500__iter_v1, own_a_i8_inline2497__iter_v1, own_b_i32_inline2528__iter_v1, own_scale_inline2494__iter_v1) in pl.parallel(4, init_values=(own_a_fp32_inline2500__ssa_v0, own_a_i8_inline2497__ssa_v0, own_b_i32_inline2528__ssa_v0, own_scale_inline2494__ssa_v0)):\n4831:                             with pl.scope():"
        },
        "after": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/49_after_ClassifyIterArgCarry.py",
          "text": "4822:                 publish_all_inline2525__ssa_v0: pl.Tensor[[512, 4096], pl.BF16, pl.MemRef(\"mem_ddr_199\", pl.const(0, pl.INT64), 4194304)] = pl.tensor.create([512, 4096], dtype=pl.BF16, layout=pl.TensorLayout.ND)\n4823:                 for owner_inline2504__idx_v0, (publish_all_inline2525__iter_v1,) in pl.parallel(2, init_values=(publish_all_inline2525__ssa_v0,), attrs={\"iter_arg_rebind_0\": False}):\n4824:                     with pl.scope():\n4829:                         own_b_i32_inline2528__ssa_v0: pl.Tensor[[256, 16384], pl.INT32, pl.MemRef(\"mem_ddr_203\", pl.const(0, pl.INT64), 16777216)] = pl.tensor.create([256, 16384], dtype=pl.INT32, layout=pl.TensorLayout.ND)\n4830:                         for local_group_inline2514__idx_v0, (own_a_fp32_inline2500__iter_v1, own_a_i8_inline2497__iter_v1, own_b_i32_inline2528__iter_v1, own_scale_inline2494__iter_v1) in pl.parallel(4, init_values=(own_a_fp32_inline2500__ssa_v0, own_a_i8_inline2497__ssa_v0, own_b_i32_inline2528__ssa_v0, own_scale_inline2494__ssa_v0), attrs={\"iter_arg_rebind_0\": False, \"iter_arg_rebind_1\": False, \"iter_arg_rebind_2\": False, \"iter_arg_rebind_3\": False}):\n4831:                             with pl.scope():"
        }
      },
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "变化在 qk_pv 场景之外；当前图保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 299,
          "loops": 12,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 299,
          "loops": 12,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/49_after_ClassifyIterArgCarry.py",
          "line": 2935,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/49_after_ClassifyIterArgCarry.py",
          "line": 2627,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/49_after_ClassifyIterArgCarry.py",
          "line": 2815,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/49_after_ClassifyIterArgCarry.py",
          "line": 2940,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.50.InsertCommFence",
      "index": 50,
      "name": "InsertCommFence",
      "phase": "runtime",
      "lens": "task",
      "changed": true,
      "noOp": false,
      "familySourceChanged": false,
      "programSourceChanged": true,
      "visualImpact": "program-source-only",
      "summary": "整份程序 IR 有变化；qk_pv family 与提炼 DAG 保持不变。",
      "observations": {
        "programChanged": true,
        "familyChanged": false
      },
      "programEvidence": {
        "before": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/49_after_ClassifyIterArgCarry.py",
          "text": "本侧没有独有行；参见另一侧的新增/删除内容。"
        },
        "after": {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/50_after_InsertCommFence.py",
          "text": "288:                 pld.system.wait(gather_signal__ssa_v0, [source_tp_inline1637__idx_v0, 0], pl.cast(16, pl.INT32), cmp=1)\n289:         pl.system.cacheinvalid()\n290:         return\n298:                 pld.tile.put(gather_window__ssa_v0, pl.cast(group_base__ssa_v0, pl.INDEX) + peer_tp_inline1635__idx_v0, x_normed_t_inline1243__phi_v4, tput_stage, [pl.cast(target_row_inline1642__ssa_v0, pl.INDEX) + band_row_inline1648__idx_v0, 0], [band_row_inline1648__idx_v0, 0], [8, 4096], atomic=pl.AtomicType.None_)\n299:                 pl.system.fence()\n300:             for tail_row_inline1651__idx_v0 in pl.range(full_local_inline1644__ssa_v0 + worker_inline1647__ssa_v0, local_t_inline1640__ssa_v0, 16):\n302:                 pld.tile.put(gather_window__ssa_v0, pl.cast(group_base__ssa_v0, pl.INDEX) + peer_tp_inline1635__idx_v0, x_normed_t_inline1243__phi_v4, tput_stage_1, [pl.cast(target_row_inline1642__ssa_v0, pl.INDEX) + tail_row_inline1651__idx_v0, 0], [tail_row_inline1651__idx_v0, 0], [1, 4096], atomic=pl.AtomicType.None_)\n303:                 pl.system.fence()\n304:         for peer_tp_inline1636__idx_v0 in pl.range(2):\n335:                 pld.system.wait(gather_signal__ssa_v0, [source_tp_inline1627__idx_v0, 0], pl.cast(32, pl.INT32), cmp=1)\n336:         pl.system.cacheinvalid()\n337:         return\n606:             pld.tile.put(attention_window__ssa_v0, pl.cast(group_base__ssa_v0, pl.INDEX) + destination_rank_inline1223__ssa_v0, attention_grouped_inline1276__rv_v4, tput_stage, [target_row_inline1203__ssa_v0, 0], [source_row_inline1238__ssa_v16, 0], [8, 4096], atomic=pl.AtomicType.None_)\n607:             pl.system.fence()\n608:             source_row_inline1238__ssa_v17: pl.Scalar[pl.INDEX] = global_group0_inline1314__ssa_v0 * 256 + m_t0_inline1278__ssa_v0 + 256\n611:             pld.tile.put(attention_window__ssa_v0, pl.cast(group_base__ssa_v0, pl.INDEX) + destination_rank_inline1223__ssa_v0, attention_grouped_inline1276__rv_v4, tput_stage_1, [target_row_inline1203__ssa_v1, 0], [source_row_inline1238__ssa_v17, 0], [8, 4096], atomic=pl.AtomicType.None_)\n612:             pl.system.fence()\n613:             attention_grouped_inline1276__rv_v2: pl.Tensor[[2048, 4096], pl.BF16, pl.MemRef(\"mem_ddr_68\", pl.const(0, pl.INT64), 16777216)] = pl.yield_(attention_grouped_inline1276__rv_v4)\n2396:                 pld.system.wait(attention_signal__ssa_v0, [source_tp_inline2424__idx_v0, 0], completion_expected_inline2425__ssa_v0, cmp=1)\n2397:         pl.system.cacheinvalid()\n2398:         reset_value_inline2434__ssa_v0: pl.Scalar[pl.INT32] = pl.cast(-completion_expected_inline2425__ssa_v0, pl.INT32)\n2427:                 pld.system.wait(attention_signal__ssa_v0, [source_tp_inline2427__idx_v0, 0], expected_inline2426__ssa_v0, cmp=1)\n2428:         pl.system.cacheinvalid()\n2429:         return\n4289:             pld.tile.put(o_window__ssa_v0, pl.cast(group_base__ssa_v0, pl.INDEX) + pub_owner_inline2541__ssa_v0, publish_all_inline2525__rv_v2, tput_stage, [pub_dst_row_inline2451__ssa_v0, 0], [pub_src_row_inline2486__ssa_v0, 0], [pub_rows_inline2452__ssa_v0, 4096], atomic=pl.AtomicType.None_)\n4290:             pl.system.fence()\n4291:         for notify_owner_inline2517__idx_v0 in pl.range(2):\n4359:                 pld.system.wait(o_signal__ssa_v0, [source_tp_inline2448__idx_v0, 0], completion_expected_inline2441__ssa_v0, cmp=1)\n4360:         pl.system.cacheinvalid()\n4361:         reset_value_inline2471__ssa_v0: pl.Scalar[pl.INT32] = pl.cast(-25, pl.INT32)\n4396:                 pld.system.wait(o_signal__ssa_v0, [source_tp_inline2449__idx_v0, 0], expected_inline2475__ssa_v0, cmp=1)\n4397:         pl.system.cacheinvalid()\n4398:         return"
        }
      },
      "contract": {
        "intent": "整份程序 IR 有变化；qk_pv family 保持不变",
        "precondition": "上一 Pass 输出满足当前 Pass 的触发条件",
        "produces": "变化在 qk_pv 场景之外；当前图保持不变",
        "invalidates": "完整程序中被替换的 IR 形态",
        "validation": "前后整份 Pass 快照比较"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 299,
          "loops": 12,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 299,
          "loops": 12,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/50_after_InsertCommFence.py",
          "line": 2943,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/50_after_InsertCommFence.py",
          "line": 2635,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/50_after_InsertCommFence.py",
          "line": 2823,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/50_after_InsertCommFence.py",
          "line": 2948,
          "evidence": "observed"
        }
      ]
    },
    {
      "id": "pass.51.MaterializeValidShapeSymbols",
      "index": 51,
      "name": "MaterializeValidShapeSymbols",
      "phase": "runtime",
      "lens": "dataflow",
      "changed": false,
      "noOp": true,
      "familySourceChanged": false,
      "programSourceChanged": false,
      "visualImpact": "none",
      "summary": "整份 Pass 快照前后逐行一致；该 Pass 是真实 no-op。",
      "observations": {
        "programChanged": false,
        "familyChanged": false
      },
      "programEvidence": null,
      "contract": {
        "intent": "valid-shape 符号；可追溯至 PTOAS 输出",
        "precondition": "运行时边界和动态 shape 已收尾",
        "produces": "整份 IR 快照保持不变",
        "invalidates": "无",
        "validation": "exact whole-program equality"
      },
      "metrics": {
        "before": {
          "callables": 4,
          "statements": 299,
          "loops": 12,
          "allocations": 12,
          "tasks": 0
        },
        "after": {
          "callables": 4,
          "statements": 299,
          "loops": 12,
          "allocations": 12,
          "tasks": 0
        }
      },
      "affectedObjectIds": [],
      "delta": [],
      "sourceRefs": [
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/51_after_MaterializeValidShapeSymbols.py",
          "line": 2943,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/51_after_MaterializeValidShapeSymbols.py",
          "line": 2635,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/51_after_MaterializeValidShapeSymbols.py",
          "line": 2823,
          "evidence": "observed"
        },
        {
          "file": "Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/51_after_MaterializeValidShapeSymbols.py",
          "line": 2948,
          "evidence": "observed"
        }
      ]
    }
  ],
  "summary": {
    "count": 51,
    "sourceChangedForQkPvFamily": 17,
    "changedForProgram": 33,
    "noOpForProgram": 18,
    "dagDeltaPasses": 22,
    "comparison": "whole-program exact snapshot comparison, with qk_pv family comparison recorded separately"
  }
}
 };