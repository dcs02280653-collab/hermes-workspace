#!/usr/bin/env python3
"""Guard promised Hermes agent-boundary artifacts.

Default command checks the local workspace for the documented single-control-plane
multi-agent boundary, roster metadata, UI anchors, and tests that protect them.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

ROOT = Path(__file__).resolve().parents[1]


@dataclass
class CheckResult:
    name: str
    status: str
    evidence: str


def read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding='utf-8')


def result(name: str, ok: bool, evidence: str) -> CheckResult:
    return CheckResult(name=name, status='pass' if ok else 'fail', evidence=evidence)


def contains(rel: str, needle: str, name: str) -> CheckResult:
    text = read(rel)
    return result(name, needle in text, f'{rel}: {needle}')


def split_worker_blocks(text: str) -> list[tuple[str, str]]:
    matches = list(re.finditer(r'^  - id: ([A-Za-z0-9_-]+)\s*$', text, re.MULTILINE))
    blocks: list[tuple[str, str]] = []
    for idx, match in enumerate(matches):
        start = match.start()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(text)
        blocks.append((match.group(1), text[start:end]))
    return blocks


def check_roster_metadata() -> list[CheckResult]:
    text = read('swarm.yaml')
    blocks = split_worker_blocks(text)
    required_keys = [
        'authority:',
        'contextOwnership:',
        'independenceReason:',
        'handoffPolicy: checkpoint-only',
        'canReceiveDirectUserIntent:',
    ]
    failures: list[str] = []
    for worker_id, block in blocks:
        for key in required_keys:
            if key not in block:
                failures.append(f'{worker_id} missing {key}')
        reason_match = re.search(r'independenceReason:\n((?:      - .+\n)+)', block)
        if not reason_match:
            failures.append(f'{worker_id} has no independence reason items')
    return [
        result('roster has semantic workers', len(blocks) >= 10, f'swarm.yaml workers={len(blocks)}'),
        result('every worker has boundary metadata', not failures, '; '.join(failures) or 'all workers include boundary metadata'),
        result('orchestrator is control-plane canonical', 'id: orchestrator' in text and 'authority: control-plane' in text and 'contextOwnership: canonical' in text, 'swarm.yaml orchestrator metadata'),
        result('reviewer is isolated verification gate', 'id: reviewer' in text and 'authority: verification-gate' in text and 'contextOwnership: isolated' in text, 'swarm.yaml reviewer metadata'),
    ]


def run_checks() -> list[CheckResult]:
    checks = [
        contains('AGENTS.md', 'single control plane + scoped agents/subagents', 'AGENTS boundary doctrine'),
        contains('docs/swarm/ARCHITECTURE.md', 'Agent boundary decision rubric', 'architecture rubric'),
        contains('docs/swarm/README.md', 'When not to spawn a worker', 'README no-spawn guidance'),
        contains('docs/swarm/ROLES.md', 'boundary justification', 'roles boundary justification'),
        contains('src/server/swarm-roster.ts', 'SwarmWorkerAuthoritySchema', 'roster authority schema'),
        contains('src/server/swarm-roster.ts', 'canReceiveDirectUserIntent', 'roster direct-intent schema'),
        contains('src/server/swarm-roster.test.ts', 'parses the checked-in roster boundary metadata', 'roster metadata test'),
        contains('src/screens/swarm2/operational-worker-card.tsx', 'boundary policy', 'worker card boundary aria anchor'),
        contains('src/screens/swarm2/operational-worker-card.tsx', '仅经编排器', 'worker card orchestration-only label'),
    ]
    checks.extend(check_roster_metadata())
    return checks


def emit(results: Iterable[CheckResult], fmt: str) -> int:
    rows = list(results)
    ok = all(row.status == 'pass' for row in rows)
    if fmt == 'json':
        print(json.dumps({'ok': ok, 'checks': [row.__dict__ for row in rows]}, ensure_ascii=False, indent=2))
    else:
        for row in rows:
            print(f'{row.status.upper()} {row.name} — {row.evidence}')
        print('PASS hermes plan artifact guard' if ok else 'FAIL hermes plan artifact guard')
    return 0 if ok else 1


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description='Check promised Hermes plan artifacts.')
    parser.add_argument('command', nargs='?', default='check', choices=['check'])
    parser.add_argument('--format', choices=['text', 'json'], default='text')
    args = parser.parse_args(argv)
    return emit(run_checks(), args.format)


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
