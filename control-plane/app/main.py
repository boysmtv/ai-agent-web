from __future__ import annotations

import asyncio
import base64
from dataclasses import asdict
import difflib
import hashlib
import hmac
import json
import os
import queue
import re
import secrets
import socket
import shutil
import subprocess
import sys
import tarfile
import threading
import uuid
from contextvars import ContextVar
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Literal
import urllib.error
import urllib.request
from urllib.parse import urlparse

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from pydantic import BaseModel, Field


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return default


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def first_non_empty_line(path: Path, fallback: str) -> str:
    if not path.exists():
        return fallback
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip().strip("#")
        if stripped:
            return stripped
    return fallback


def human_time(value: str) -> str:
    if not value:
        return "--:--"
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return value
    return dt.strftime("%H:%M")


def slugify_name(value: str) -> str:
    slug = "".join(char.lower() if char.isalnum() else "-" for char in value).strip("-")
    while "--" in slug:
        slug = slug.replace("--", "-")
    return slug or f"project-{uuid.uuid4().hex[:6]}"


def excerpt_text(value: str, max_chars: int = 140) -> str:
    stripped = value.strip()
    if len(stripped) <= max_chars:
        return stripped
    return stripped[: max_chars - 1].rstrip() + "…"


def parse_version_number(value: str) -> int:
    match = re.search(r"\bv(\d+)\b", str(value).lower())
    if match:
        return int(match.group(1))
    if str(value).strip().lower() == "brief.md":
        return 1
    return 0


def parse_brief_sequence(name: str) -> int:
    normalized = str(name).strip().lower()
    if normalized == "brief.md":
        return 1
    match = re.fullmatch(r"brief\.v(\d+)\.md", normalized)
    if match:
        return int(match.group(1))
    return 0


def sort_timestamp(value: str) -> float:
    if not value:
        return 0.0
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return 0.0


def infer_primary_goal(intent: str, brief: str) -> str:
    normalized_intent = intent.lower().strip()
    normalized_brief = brief.lower()
    if normalized_intent == "discussion":
        return "Consultation / discussion"
    if "refactor" in normalized_brief:
        return "Refactor"
    if "bug" in normalized_brief or "fix" in normalized_brief:
        return "Bug fix"
    if "enhance" in normalized_brief or "improve" in normalized_brief or "upgrade" in normalized_brief:
        return "Enhancement"
    return "Build new app"


def infer_project_intent(intent: str, brief: str) -> str:
    normalized_intent = intent.lower().strip()
    normalized_brief = " ".join(brief.lower().split())
    delivery_markers = (
        "build",
        "implement",
        "create",
        "develop",
        "generate",
        "deliver",
        "run pipeline",
        "runnable",
        "apk",
        "api",
        "dashboard",
        "cli",
        "service",
    )
    discussion_markers = (
        "consult",
        "discussion",
        "architecture review",
        "planning only",
        "advice only",
        "without implementation",
        "without running",
    )
    if any(marker in normalized_brief for marker in delivery_markers):
        return "delivery"
    if any(marker in normalized_brief for marker in discussion_markers):
        return "discussion"
    return normalized_intent or "delivery"


def recommended_project_name(title: str, brief: str) -> str:
    if title.strip():
        return title.strip()
    for line in brief.splitlines():
        stripped = line.strip().lstrip("#").strip()
        if stripped:
            words = stripped.split()
            return " ".join(words[:6]).title()
    return "AI-Agent Project"


def _keyword_present(normalized: str, keywords: tuple[str, ...]) -> bool:
    return any(keyword in normalized for keyword in keywords)


def _bullet_lines(items: list[str]) -> list[str]:
    seen: set[str] = set()
    ordered: list[str] = []
    for item in items:
        normalized = item.strip()
        if normalized and normalized not in seen:
            seen.add(normalized)
            ordered.append(normalized)
    return ordered


def _build_requirement_sections(
    *,
    project_name: str,
    brief: str,
    normalized: str,
    intent: str,
    primary_goal: str,
    category: str,
    stack_label: str,
    target_platform: str,
    expected_artifact: str,
    discussion_only: bool,
    capabilities: list[str],
) -> dict[str, Any]:
    build_mode = "discussion" if discussion_only else "delivery"
    has_auth = _keyword_present(normalized, ("auth", "login", "session", "rbac", "permission", "role"))
    has_realtime = _keyword_present(normalized, ("realtime", "real-time", "live", "stream", "sse", "websocket"))
    has_integrations = _keyword_present(normalized, ("integrat", "payment", "email", "sms", "erp", "crm", "webhook", "third-party", "third party"))
    has_mobile = target_platform == "android"
    has_web = target_platform == "web"
    has_backend = target_platform == "backend"
    has_cli = target_platform == "cli"
    security_needed = has_auth or _keyword_present(normalized, ("security", "secret", "encrypt", "compliance", "audit"))
    approval_needed = _keyword_present(normalized, ("approve", "approval", "review", "governance")) or build_mode == "delivery"

    users = ["Owner", "Admin", "Reviewer", "Developer"] if approval_needed else ["Requester", "Consultant"]
    ui_pages = (
        ["Login", "Dashboard", "Project detail", "Brief studio", "Approval queue", "Run detail"]
        if has_web or has_backend
        else ["Command flows", "Status output", "Help / usage screen"] if has_cli else ["Discussion summary", "Recommendation notes"]
    )
    api_scope = (
        ["Project intake API", "Brief lifecycle API", "Approval API", "Run API", "Artifact API"]
        if has_web or has_backend or build_mode == "delivery"
        else ["Discussion intake API", "Summary export API"]
    )
    data_entities = ["Project", "Brief", "Project Version", "Approval", "Run", "Artifact"]
    if has_auth:
        data_entities.extend(["Operator Account", "Role", "Session"])
    if has_integrations:
        data_entities.append("Integration Endpoint")

    sections: dict[str, Any] = {
        "businessRequirements": {
            "vision": f"Deliver `{project_name}` as a {build_mode}-driven initiative that AI-Agent can understand without ambiguity.",
            "goals": _bullet_lines(
                [
                    f"Achieve the primary goal: {primary_goal}.",
                    f"Produce `{expected_artifact}` as the first meaningful delivery output.",
                    "Keep project scope explicit enough for approval and controlled execution.",
                ]
            ),
            "objectives": _bullet_lines(
                [
                    f"Use `{stack_label}` as the initial technical direction.",
                    "Reduce requirement ambiguity before any pipeline run starts.",
                    "Capture governance, testing, and delivery expectations directly from the brief.",
                ]
            ),
            "successMetrics": _bullet_lines(
                [
                    "Brief is approved without unresolved ambiguity.",
                    "Project version is created with testing evidence.",
                    f"Expected output `{expected_artifact}` is available or clearly explained.",
                ]
            ),
            "scope": _bullet_lines(
                [
                    f"Category: {category}.",
                    f"Target platform: {target_platform}.",
                    f"Intent: {intent or build_mode}.",
                ]
            ),
            "outOfScope": _bullet_lines(
                [
                    "Anything not explicitly requested in the master brief.",
                    "Hidden integrations or compliance obligations that are not yet clarified.",
                ]
            ),
            "businessRules": _bullet_lines(
                [
                    "Every new delivery version must start from an approved brief.",
                    "Published briefs become read-only.",
                    "The newest project version must stay reviewable and reproducible.",
                ]
            ),
            "constraints": _bullet_lines(
                [
                    "AI-Agent should not assume missing business context as final truth.",
                    "Project creation should stay brief-first, not metadata-heavy.",
                ]
            ),
            "assumptions": _bullet_lines(
                [
                    "The submitted master brief is the main source of truth at intake time.",
                    "Any missing detail should appear as analysis questions before approval.",
                ]
            ),
        },
        "stakeholderRequirements": {
            "users": users,
            "roles": users,
            "responsibilities": _bullet_lines(
                [
                    "Owner/Admin confirm governance and project direction.",
                    "Reviewer validates brief quality, risk, and readiness.",
                    "Developer executes the approved delivery path.",
                ]
            ),
            "approvalMatrix": _bullet_lines(
                [
                    "Brief submission -> Reviewer or above.",
                    "Brief publish -> Reviewer or above after approval.",
                    "Pipeline run -> approved published brief only.",
                ]
            ),
            "decisionMakers": _bullet_lines(["Owner", "Admin", "Reviewer"]),
        },
        "functionalRequirements": {
            "features": _bullet_lines(capabilities + ["Brief analysis", "Approval-driven delivery"]),
            "useCases": _bullet_lines(
                [
                    "Create a project draft from one master brief.",
                    "Review AI-Agent analysis before approval.",
                    "Publish a reviewed brief and run the implementation pipeline.",
                ]
            ),
            "userStories": _bullet_lines(
                [
                    "As an operator, I want AI-Agent to infer the right project direction from one brief.",
                    "As a reviewer, I want open questions surfaced before approval.",
                    "As a delivery owner, I want the resulting project to stay versioned and testable.",
                ]
            ),
            "acceptanceCriteria": _bullet_lines(
                [
                    "AI analysis must identify target platform, stack, and expected artifact.",
                    "Open questions must be explicit when the brief is ambiguous.",
                    "The first project draft must include a usable `brief.md` and `final/` baseline.",
                ]
            ),
            "workflow": _bullet_lines(
                [
                    "Master brief submission",
                    "AI-Agent analysis",
                    "Human review of recommendations",
                    "Approval",
                    "Publish and run for delivery projects",
                ]
            ),
            "crudOperations": _bullet_lines(["Projects", "Briefs", "Approvals", "Runs", "Artifacts"]),
            "notifications": _bullet_lines(["Approval pending", "Brief published", "Run completed", "Run failed"]),
            "integrations": _bullet_lines(
                ["Docker runtime", "Postgres metadata", "Redis cache", "Object storage"] + (["External service contracts"] if has_integrations else [])
            ),
        },
        "nonFunctionalRequirements": {
            "performance": "Fast enough for operator review flows and responsive dashboard navigation.",
            "scalability": "Should support multiple projects, approvals, versions, and artifacts without mixing contexts.",
            "availability": "Core review surfaces should remain available with clear degraded status when dependencies fail.",
            "reliability": "Every approved version must remain reproducible and testable.",
            "security": "Session-backed auth, role-based governance, audit visibility, and secure artifact access.",
            "maintainability": "Project structure, brief history, and runtime evidence must stay easy to inspect.",
            "usability": "Brief-first intake should avoid large forms and reduce operator confusion.",
            "accessibility": "Readable layouts, semantic navigation, and keyboard-safe review surfaces.",
            "localization": "Date/time and user-facing wording should support Indonesian operator context.",
        },
        "domainAnalysis": {
            "entities": data_entities,
            "relationships": _bullet_lines(
                [
                    "Project owns many briefs, versions, runs, approvals, and artifacts.",
                    "Briefs drive versions; approvals gate briefs and runs.",
                    "Accounts and roles govern who may create, approve, publish, or execute.",
                ]
            ),
            "terminologyGlossary": _bullet_lines(
                [
                    "Master brief: the initial requirement statement submitted by the operator.",
                    "Project version: the versioned delivery state produced from a source brief.",
                    "Discussion-only project: a non-pipeline project focused on analysis and recommendations.",
                ]
            ),
            "businessProcesses": _bullet_lines(
                [
                    "Discovery and analysis",
                    "Review and approval",
                    "Versioned delivery",
                    "Artifact inspection and follow-up evolution",
                ]
            ),
            "stateTransitions": _bullet_lines(
                [
                    "Brief: draft -> ready_for_review -> approved -> published",
                    "Run: queued -> running -> completed/failed/cancelled",
                    "Project version: draft -> active -> superseded",
                ]
            ),
        },
        "dataRequirements": {
            "dataModel": _bullet_lines(data_entities),
            "dataValidationRules": _bullet_lines(
                [
                    "Project slug must stay normalized and filesystem-safe.",
                    "Brief versions must be sequential.",
                    "Published briefs cannot be edited.",
                ]
            ),
            "dataRetention": _bullet_lines(["Keep brief history, approvals, versions, and artifacts for auditability."]),
            "dataPrivacy": _bullet_lines(["Limit operator data to auth, audit, and governance needs."]),
            "backupPolicy": _bullet_lines(["Persist metadata in Postgres and snapshots in object storage or managed filesystem mirrors."]),
            "auditTrail": _bullet_lines(["Track session, project, brief, approval, run, and version actions."]),
        },
        "uiUxRequirements": {
            "sitemap": ui_pages,
            "navigation": _bullet_lines(["Login first", "Project-first navigation", "Approval-first review path"]),
            "wireframes": _bullet_lines(["Intake page", "Analysis review surface", "Brief studio", "Approval detail", "Version detail"]),
            "designSystem": _bullet_lines(["Light dashboard shell", "Status-driven chips", "Inline loading", "Read-only code viewer"]),
            "responsiveRequirements": _bullet_lines(["Desktop-first operations with usable tablet/mobile fallback."]),
        },
        "apiRequirements": {
            "apiContract": api_scope,
            "requestResponseSchema": _bullet_lines(["JSON request/response", "Typed intake analysis payload", "Versioned project detail payloads"]),
            "authentication": "Signed session cookie and internal service token for server-side proxying.",
            "rateLimits": "Protect auth and mutating endpoints from excessive retries or brute-force use.",
            "errorCodes": _bullet_lines(["400 validation", "401 unauthenticated", "403 unauthorized", "404 not found", "503 dependency unavailable"]),
            "webhooks": _bullet_lines(["Optional later for run completion or approval notifications."]),
        },
        "integrationRequirements": {
            "thirdPartyServices": _bullet_lines(["Object storage", "Docker runtime"] + (["External APIs from the brief"] if has_integrations else [])),
            "paymentGateway": _bullet_lines(["Only if explicitly requested in the brief."]),
            "emailSms": _bullet_lines(["Optional notification channel, not assumed by default."]),
            "erpCrm": _bullet_lines(["Clarify explicitly before implementation."]),
            "externalApis": _bullet_lines(["List any partner or third-party contracts before delivery."]),
        },
        "securityRequirements": {
            "authentication": "Login-backed operator session with password verification.",
            "authorization": "Role-aware governance on project, brief, approval, and run actions.",
            "rbac": _bullet_lines(users if has_auth or approval_needed else ["Requester", "Reviewer"]),
            "encryption": _bullet_lines(["Secure session handling", "Encrypted transport in deployed environments"]),
            "secretsManagement": _bullet_lines(["Keep service tokens and database credentials out of briefs and source control."]),
            "compliance": _bullet_lines(["Clarify industry compliance only if the brief demands it."]),
            "vulnerabilityControls": _bullet_lines(["Validation on mutating endpoints", "Audit visibility", "Least-privilege role checks"]),
        },
        "infrastructureRequirements": {
            "environmentArchitecture": _bullet_lines(["Web", "Control plane", "Postgres", "Redis", "Object storage", "Workspace filesystem"]),
            "cloudProvider": _bullet_lines(["Self-hosted or cloud-hosted environment to be clarified later."]),
            "networking": _bullet_lines(["Internal service connectivity", "Public web entry point"]),
            "storage": _bullet_lines(["Postgres for metadata", "Redis for cache", "Object storage/filesystem for artifacts"]),
            "cdn": _bullet_lines(["Optional for public web assets if required later."]),
            "loadBalancer": _bullet_lines(["Optional once traffic justifies scaling."]),
        },
        "devOpsRequirements": {
            "versionControl": "Git-based versioning with snapshot history.",
            "branchingStrategy": "Short-lived work branches with reviewed promotion.",
            "ciCdPipeline": _bullet_lines(["Build", "Test", "Approval gate", "Deploy/runtime verification"]),
            "containerization": _bullet_lines(["Dockerized web stack", "Optional Docker runner for project execution"]),
            "infrastructureAsCode": _bullet_lines(["Can be added later if deployment footprint grows."]),
        },
        "qualityRequirements": {
            "codingStandards": _bullet_lines(["Typed APIs", "Stable naming", "Structured tests", "Readable audit trail"]),
            "testStrategy": _bullet_lines(["Unit tests", "API contract tests", "Docker smoke flow", "Runtime evidence checks"]),
            "coverageTargets": _bullet_lines(["Critical governance and create-project paths must be covered."]),
            "staticAnalysis": _bullet_lines(["Build/lint/type checks where applicable."]),
            "reviewProcess": _bullet_lines(["AI analysis review", "Human approval", "Testing evidence review"]),
        },
        "monitoringRequirements": {
            "logging": _bullet_lines(["Run logs", "Audit logs", "Error logs"]),
            "metrics": _bullet_lines(["Run counts", "Approval backlog", "Health status", "Version counts"]),
            "tracing": _bullet_lines(["Optional request/run tracing as the stack grows."]),
            "alerting": _bullet_lines(["Dependency degraded", "Run failed", "Approval pending too long"]),
            "dashboards": _bullet_lines(["Workspace dashboard", "Run detail", "Version detail", "Approval queue"]),
        },
        "deploymentRequirements": {
            "releaseStrategy": _bullet_lines(["Approval before publish and run", "Versioned promotion"]),
            "rollbackStrategy": _bullet_lines(["Restore prior project version and snapshot"]),
            "migrationPlan": _bullet_lines(["Plan DB or filesystem migration only when schema/runtime changes require it."]),
            "downtimePolicy": _bullet_lines(["Prefer controlled changes with clear operator communication."]),
        },
        "complianceRequirements": {
            "gdpr": _bullet_lines(["Only if personal data processing is in scope."]),
            "iso27001": _bullet_lines(["Optional enterprise requirement; clarify before implementation."]),
            "soc2": _bullet_lines(["Optional enterprise requirement; clarify before implementation."]),
            "industryRegulations": _bullet_lines(["List explicitly if banking, healthcare, or regulated flows are involved."]),
        },
        "documentationRequirements": {
            "technicalDocumentation": _bullet_lines(["Architecture notes", "Version notes", "Runtime evidence"]),
            "apiDocumentation": _bullet_lines(api_scope),
            "userManual": _bullet_lines(["Operator flow for create -> approve -> run -> review"]),
            "runbooks": _bullet_lines(["Recovery path", "Rollback path", "Dependency troubleshooting"]),
        },
        "projectManagementRequirements": {
            "timeline": _bullet_lines(["Discovery", "Approval", "Execution", "Review", "Promotion"]),
            "milestones": _bullet_lines(["Master brief accepted", "Brief approved", "First version delivered"]),
            "budget": _bullet_lines(["Not enough data yet; clarify if budget or cost cap matters."]),
            "resourceAllocation": _bullet_lines(["Owner/Admin", "Reviewer", "Developer", "AI-Agent runtime"]),
            "riskRegister": _bullet_lines(["Ambiguous brief", "Missing compliance context", "Unclear artifact target", "Integration uncertainty"]),
        },
        "riskAnalysis": {
            "technicalRisks": _bullet_lines(["Wrong stack inference", "Hidden runtime dependency", "Insufficient testing scope"]),
            "businessRisks": _bullet_lines(["Scope drift", "Approval delay", "Misaligned stakeholder expectations"]),
            "securityRisks": _bullet_lines(["Unclear auth model", "Missing role boundaries", "Secrets handling not specified"]),
            "dependencyRisks": _bullet_lines(["External API ambiguity", "Infrastructure readiness", "Artifact delivery expectations"]),
        },
        "architectureDecisions": {
            "technologyStack": _bullet_lines([stack_label, "Postgres", "Redis", "Object storage", "Docker"]),
            "architecturalStyle": _bullet_lines(["Brief-first governed delivery", "Project-first control plane", "Versioned runtime evidence"]),
            "designPatterns": _bullet_lines(["Approval gate", "Version manifest", "Artifact registry", "Read-only project inspection"]),
            "adr": _bullet_lines(["Capture final stack, storage, and security decisions before delivery hardening."]),
        },
        "outputArtifactsToGenerate": {
            "prd": True,
            "brd": True,
            "srs": True,
            "umlDiagrams": has_backend or has_auth,
            "erd": True,
            "openApiSpecification": has_backend or has_web,
            "wireframes": has_web or has_mobile,
            "architectureDiagram": True,
            "testPlan": True,
            "deploymentPlan": build_mode == "delivery",
        },
        "generationInputsForAiProjectFactory": {
            "requirementDocuments": _bullet_lines(["Master brief", "Analysis summary", "Approval notes"]),
            "templates": _bullet_lines([stack_label, "Project brief template", "Version manifest template"]),
            "codingStandards": _bullet_lines(["Repo engineering rules", "Project naming rules", "Testing expectations"]),
            "preferredTechStack": _bullet_lines([stack_label]),
            "governancePolicies": _bullet_lines(["Approval before publish", "No gaps between versions", "Published briefs are immutable"]),
            "securityPolicies": _bullet_lines(["Role-backed session", "Protected APIs", "Auditability"]),
            "namingConventions": _bullet_lines(["Slug-safe project ids", "Sequential brief versions", "Version-first delivery labels"]),
        },
        "analysisFlow": _bullet_lines(
            [
                "Discovery",
                "Requirement Gathering",
                "Domain Modeling",
                "Architecture Design",
                "Planning",
                "Specification",
                "Code Generation",
                "Testing",
                "Security Review",
                "Deployment",
            ]
        ),
        "minimalRequirementsForGeneration": _bullet_lines(
            [
                "Project Name or working title",
                "Project Description",
                "Target Users",
                "Feature List",
                "Business Rules",
                "Data Entities",
                "User Roles",
                "UI Pages",
                "API Requirements",
                "Non-Functional Requirements",
                "Technology Stack",
                "Deployment Target",
            ]
        ),
        "phaseTerminology": _bullet_lines(
            [
                "Discovery Phase",
                "Requirement Engineering",
                "Solution Design",
                "System Analysis",
                "Product Planning",
                "Software Architecture Planning",
                "AI-Driven Project Specification",
            ]
        ),
    }
    return sections


def analyze_master_brief(title: str, brief: str, intent: str) -> dict[str, Any]:
    normalized = " ".join(brief.lower().split())
    project_name = recommended_project_name(title, brief)
    discussion_only = intent.lower().strip() == "discussion" or any(
        keyword in normalized for keyword in ("consult", "discussion", "architecture review", "planning only", "advice only")
    )
    category = "Other"
    stack_id = "other"
    stack_label = "Other / Manual input"
    target_platform = "other"
    expected_artifact = "Decision notes"
    capabilities: list[str] = []

    if any(keyword in normalized for keyword in ("android", "apk", "compose", "kotlin mobile", "mobile app")):
        category = "Android App"
        stack_id = "android-kotlin-compose"
        stack_label = "Android / Kotlin Compose"
        target_platform = "android"
        expected_artifact = "APK download"
        capabilities = ["Build new app", "Testing"]
    elif any(keyword in normalized for keyword in ("backend", "api", "fastapi", "service", "endpoint")):
        category = "Backend Platform"
        stack_id = "backend-fastapi"
        stack_label = "Backend / FastAPI"
        target_platform = "backend"
        expected_artifact = "Service URL and port"
        capabilities = ["Build new app", "Testing"]
    elif any(keyword in normalized for keyword in ("cli", "terminal", "command line", "console app", "shell command")):
        category = "CLI Tooling"
        stack_id = "kotlin-cli"
        stack_label = "CLI / Kotlin"
        target_platform = "cli"
        expected_artifact = "CLI bundle download"
        capabilities = ["Build new app", "Testing"]
    elif any(keyword in normalized for keyword in ("web", "frontend", "dashboard", "next.js", "nextjs", "react")):
        category = "Web Platform"
        stack_id = "web-nextjs"
        stack_label = "Web / Next.js"
        target_platform = "web"
        expected_artifact = "Docker URL"
        capabilities = ["Build new app", "Testing"]

    if discussion_only:
        category = "Discussion Only" if category == "Other" else category
        expected_artifact = "Discussion summary"
        capabilities = ["Consultation / discussion"]
        if target_platform == "other":
            target_platform = "architecture"

    primary_goal = infer_primary_goal(intent, brief)
    if primary_goal == "Enhancement" and "Enhancement" not in capabilities:
        capabilities.insert(0, "Enhancement")
    if primary_goal == "Bug fix" and "Bug fix" not in capabilities:
        capabilities.insert(0, "Bug fix")
    if primary_goal == "Refactor" and "Refactor" not in capabilities:
        capabilities.insert(0, "Refactor")
    if discussion_only and "Architecture improvement" not in capabilities and "architecture" in normalized:
        capabilities.append("Architecture improvement")

    summary_source = brief.replace("\n", " ").strip() or project_name
    summary = excerpt_text(summary_source, 220)
    open_questions: list[str] = []
    if target_platform == "other" and not discussion_only:
        open_questions.append("Platform target is still ambiguous. Clarify whether this should become web, backend, android, or CLI.")
    if len(brief.split()) < 12:
        open_questions.append("The master brief is still very short. Add objective, target output, and success criteria before approval.")
    if "auth" in normalized and "role" not in normalized and "permission" not in normalized:
        open_questions.append("Authentication is mentioned, but authorization or role expectations are still unclear.")

    requirement_sections = _build_requirement_sections(
        project_name=project_name,
        brief=brief,
        normalized=normalized,
        intent=intent,
        primary_goal=primary_goal,
        category=category,
        stack_label=stack_label,
        target_platform=target_platform,
        expected_artifact=expected_artifact,
        discussion_only=discussion_only,
        capabilities=capabilities or ["Build new app"],
    )

    analysis_summary = (
        f"AI-Agent recommends `{project_name}` as a {category.lower()} initiative, "
        f"with `{stack_label}` as the primary stack and `{expected_artifact}` as the expected output."
    )
    if discussion_only:
        analysis_summary = (
            f"AI-Agent recommends treating `{project_name}` as a discussion-first project. "
            "Keep it approval-driven first, then decide later whether a runnable pipeline is needed."
        )

    return {
        "name": project_name,
        "slug": slugify_name(project_name),
        "category": category,
        "stackId": stack_id,
        "stackLabel": stack_label,
        "targetPlatform": target_platform,
        "primaryGoal": primary_goal,
        "expectedArtifact": expected_artifact,
        "discussionOnly": discussion_only,
        "capabilities": capabilities or ["Build new app"],
        "summary": summary,
        "analysisSummary": analysis_summary,
        "requirementsAnalysis": requirement_sections,
        "openQuestions": open_questions,
        "readyForApproval": not open_questions,
    }


def deterministic_embedding(value: str, dimensions: int = 16) -> list[float]:
    buckets = [0.0] * dimensions
    normalized = " ".join(value.lower().split())
    if not normalized:
        return buckets
    for token in normalized.split(" "):
        digest = hashlib.sha256(token.encode("utf-8")).digest()
        for index in range(dimensions):
            buckets[index] += digest[index] / 255.0
    scale = max(sum(component * component for component in buckets) ** 0.5, 1.0)
    return [round(component / scale, 6) for component in buckets]


def vector_literal(values: list[float]) -> str:
    return "[" + ",".join(f"{value:.6f}" for value in values) + "]"


def safe_relative(path: Path, root: Path) -> str:
    try:
        return path.relative_to(root).as_posix()
    except ValueError:
        return path.as_posix()


def brief_dir(project_dir: Path) -> Path:
    candidate = project_dir / "brief"
    return candidate if candidate.exists() else project_dir


def ensure_brief_dir(project_dir: Path) -> Path:
    candidate = project_dir / "brief"
    candidate.mkdir(parents=True, exist_ok=True)
    return candidate


def primary_brief_path(project_dir: Path) -> Path:
    candidate = project_dir / "brief" / "brief.md"
    if candidate.exists():
        return candidate
    return project_dir / "brief.md"


def iter_brief_paths(project_dir: Path) -> list[Path]:
    nested_paths = sorted((project_dir / "brief").glob("brief*.md"))
    root_paths = sorted(project_dir.glob("brief*.md"))
    if not nested_paths:
        return root_paths
    existing_names = {path.name for path in nested_paths}
    combined = [*nested_paths, *[path for path in root_paths if path.name not in existing_names]]
    return combined


def resolve_brief_path(project_dir: Path, brief_name: str) -> Path:
    nested = project_dir / "brief" / brief_name
    if nested.exists():
        return nested
    return project_dir / brief_name


def previous_brief_name(brief_name: str) -> str | None:
    if brief_name == "brief.md":
        return None
    match = brief_name.lower().strip().replace(".md", "")
    if not match.startswith("brief.v"):
        return None
    try:
        current = int(match.split("brief.v", 1)[1])
    except ValueError:
        return None
    if current <= 2:
        return "brief.md"
    return f"brief.v{current - 1}.md"


CANONICAL_PROJECT_ROOTS = [
    Path("project/android/banking-apps"),
    Path("project/backend/banking-apps"),
    Path("project/web/ai-agent-web"),
]

DEFAULT_STACK_CATALOG = [
    {"id": "web-nextjs", "label": "Web / Next.js", "category": "Web Platform"},
    {"id": "backend-fastapi", "label": "Backend / FastAPI", "category": "Backend Platform"},
    {"id": "android-kotlin-compose", "label": "Android / Kotlin Compose", "category": "Android App"},
    {"id": "kotlin-cli", "label": "CLI / Kotlin", "category": "CLI Tooling"},
    {"id": "other", "label": "Other / Manual input", "category": "Other"},
]

DEFAULT_CATEGORY_CATALOG = [
    "Web Platform",
    "Backend Platform",
    "Android App",
    "CLI Tooling",
    "Architecture",
    "Discussion Only",
    "Other",
]

DEFAULT_CAPABILITY_CATALOG = [
    "Build new app",
    "Enhancement",
    "Bug fix",
    "Refactor",
    "Testing",
    "Documentation",
    "Architecture improvement",
    "Consultation / discussion",
]

DEFAULT_TARGET_PLATFORMS = [
    {"id": "web", "label": "Web"},
    {"id": "backend", "label": "Backend Service"},
    {"id": "android", "label": "Android App"},
    {"id": "cli", "label": "CLI Tool"},
    {"id": "architecture", "label": "Architecture / Planning"},
    {"id": "other", "label": "Other"},
]

ALLOWED_ROLES = ("Owner", "Admin", "Reviewer", "Developer")
ALLOWED_BRIEF_STATUSES = ("draft", "ready_for_review", "approved", "published", "executed", "superseded")
ALLOWED_APPROVAL_STATUSES = ("Waiting", "Approved", "Rejected")
ALLOWED_APPROVAL_TYPES = ("publish_brief", "run_pipeline", "promote_version", "restore_version")
AUTH_COOKIE_NAME = "ai_agent_session"
AUTH_HEADER_NAME = "x-ai-agent-service-token"
AUTH_TOKEN_TTL_SECONDS = 60 * 60 * 12
DEFAULT_BOOTSTRAP_PASSWORD = os.getenv("AI_AGENT_BOOTSTRAP_PASSWORD", "ai-agent-123")
SERVICE_AUTH_CONTEXT: ContextVar[bool] = ContextVar("service_auth_context", default=False)


def _urlsafe_b64encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).decode("utf-8").rstrip("=")


def _urlsafe_b64decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(f"{value}{padding}")


def hash_password(password: str, salt: str | None = None) -> tuple[str, str]:
    normalized_salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        normalized_salt.encode("utf-8"),
        120_000,
    )
    return _urlsafe_b64encode(digest), normalized_salt


def verify_password(password: str, *, expected_hash: str, salt: str) -> bool:
    candidate_hash, _ = hash_password(password, salt)
    return hmac.compare_digest(candidate_hash, expected_hash)


def make_signed_token(payload: dict[str, Any], secret: str) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    encoded_header = _urlsafe_b64encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    encoded_payload = _urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signature = hmac.new(
        secret.encode("utf-8"),
        f"{encoded_header}.{encoded_payload}".encode("utf-8"),
        hashlib.sha256,
    ).digest()
    return f"{encoded_header}.{encoded_payload}.{_urlsafe_b64encode(signature)}"


def read_signed_token(token: str, secret: str) -> dict[str, Any] | None:
    try:
        encoded_header, encoded_payload, encoded_signature = token.split(".", 2)
        expected = hmac.new(
            secret.encode("utf-8"),
            f"{encoded_header}.{encoded_payload}".encode("utf-8"),
            hashlib.sha256,
        ).digest()
        if not hmac.compare_digest(_urlsafe_b64encode(expected), encoded_signature):
            return None
        payload = json.loads(_urlsafe_b64decode(encoded_payload).decode("utf-8"))
        if not isinstance(payload, dict):
            return None
        return payload
    except Exception:
        return None


def is_ignored_manifest_path(path: Path) -> bool:
    normalized = path.as_posix()
    return (
        "/.ai-agent/snapshots/" in normalized
        or "/brief/.ai-agent/" in normalized
        or "/control-plane/e2e-data/" in normalized
        or "/test-results/" in normalized
    )


def read_project_catalog(path: Path) -> list[dict[str, Any]]:
    payload = read_json(path, [])
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    return []


class RunCreateRequest(BaseModel):
    project_dir: str = Field(..., description="Absolute or repo-relative project directory.")
    problem_file: str | None = Field(default=None, description="Optional brief or problem file.")
    config_file: str = Field(default="config/system.mytest.toml", description="Path to ai-agent config.")
    runner_mode: Literal["process", "docker"] | None = Field(default=None)


class ApprovalDecisionRequest(BaseModel):
    decision: Literal["approved", "rejected"]
    actor: str = ""


class VersionRestoreRequest(BaseModel):
    project_id: str = Field(..., description="Project identifier, such as ai-agent-web or backend-banking-apps.")
    version: str = Field(..., description="Version id such as v1 or v2.")


class SessionLoginRequest(BaseModel):
    username: str = Field(..., description="Stable operator username.")
    password: str = Field(..., description="Operator password.")


class AccountCreateRequest(BaseModel):
    username: str = Field(..., description="Stable username used for login.")
    name: str = Field(..., description="Display name shown in the UI.")
    role: str = Field(default="Developer", description="One of the allowed operator roles.")
    password: str = Field(..., description="Initial password.")
    active: bool = Field(default=True, description="Whether the account is active.")


class AccountUpdateRequest(BaseModel):
    name: str | None = Field(default=None, description="Optional updated display name.")
    role: str | None = Field(default=None, description="Optional updated role.")
    active: bool | None = Field(default=None, description="Optional active flag.")


class AccountPasswordRequest(BaseModel):
    password: str = Field(..., description="Replacement password.")


class ProjectCreateRequest(BaseModel):
    name: str = Field(..., description="Display name for the project.")
    slug: str = Field(default="", description="Optional explicit project slug.")
    intent: str = Field(default="delivery", description="Simple intake intent such as delivery or discussion.")
    master_brief: str = Field(default="", description="Master brief that explains the requested project or consultation.")
    analysis_summary: str = Field(default="", description="AI-Agent intake analysis summary confirmed by the operator.")
    open_questions: list[str] = Field(default_factory=list, description="Open questions surfaced during AI intake analysis.")
    workspace: str = Field(default="Shared Delivery Workspace", description="Workspace label used for intake grouping.")
    category: str = Field(default="Web Platform", description="Project category label.")
    stack_id: str = Field(default="web-nextjs", description="Preferred stack or template hint.")
    stack_other: str = Field(default="", description="Manual stack value when using Other.")
    target_platform: str = Field(default="web", description="Target platform such as web, backend, android, cli, or other.")
    primary_goal: str = Field(default="Build new app", description="Primary product goal for the project.")
    summary: str = Field(default="", description="Short project purpose or mission.")
    initial_brief_summary: str = Field(default="", description="Initial brief summary or business context.")
    owner: str = Field(default="", description="Optional owner assignment.")
    reviewer: str = Field(default="", description="Optional reviewer assignment.")
    expected_artifact: str = Field(default="", description="Expected runtime artifact such as URL, APK, API, or binary.")
    discussion_only: bool = Field(default=False, description="Marks the project as discussion-only without a required pipeline.")
    capabilities: list[str] = Field(default_factory=list, description="Selected AI-Agent delivery capabilities.")


class ProjectRegisterRequest(BaseModel):
    project_dir: str = Field(..., description="Absolute or repo-relative project directory to register.")
    name: str = Field(default="", description="Optional display name override.")
    category: str = Field(default="", description="Optional category override.")
    stack_id: str = Field(default="", description="Optional stack hint override.")
    summary: str = Field(default="", description="Optional project summary override.")


class BriefCreateRequest(BaseModel):
    name: str = Field(..., description="Brief filename such as brief.md or brief.v2.md, stored in the project's brief/ directory.")
    content: str = Field(..., description="Markdown content.")


class BriefUpdateRequest(BaseModel):
    content: str = Field(..., description="Updated markdown content.")


class BriefPublishRequest(BaseModel):
    actor: str = Field(default="", description="Optional actor override for publishing.")


class BriefReviewRequest(BaseModel):
    actor: str = Field(default="", description="Optional actor override for brief review submission.")


class ProjectIntakeAnalyzeRequest(BaseModel):
    title: str = Field(default="", description="Optional human-friendly title before AI-Agent recommends a final project name.")
    intent: str = Field(default="delivery", description="Simple intent, usually delivery or discussion.")
    master_brief: str = Field(..., description="Master brief or problem statement that AI-Agent should analyze first.")


class MetadataMirror:
    def __init__(self, database_url: str | None) -> None:
        self.database_url = (database_url or "").strip()
        self.mode = "file"
        self.available = False
        self.vector_available = False
        self.last_error = ""
        self.last_sync_at = ""
        self._psycopg: Any | None = None
        self._memory_storage: dict[tuple[str, str], dict[str, Any]] = {}
        self._memory_index_storage: dict[str, dict[str, Any]] = {}
        if not self.database_url:
            return
        if self.database_url.startswith("test-postgres://"):
            self.mode = "postgres"
            self.available = True
            self.vector_available = True
            self.last_error = ""
            return
        try:
            import psycopg  # type: ignore

            self._psycopg = psycopg
            self._ensure_schema()
            self.mode = "postgres"
            self.available = True
        except Exception as exc:  # pragma: no cover - exercised via health surface
            self.last_error = str(exc)
            self.mode = "file"
            self.available = False

    def _maybe_reconnect(self) -> None:
        if not self.database_url or self.database_url.startswith("test-postgres://"):
            return
        if self.available and self.mode == "postgres":
            return
        try:
            if self._psycopg is None:
                import psycopg  # type: ignore

                self._psycopg = psycopg
            self._ensure_schema()
            self.mode = "postgres"
            self.available = True
            self.vector_available = True
            self.last_error = ""
        except Exception as exc:  # pragma: no cover - runtime safeguard
            self.mode = "file"
            self.available = False
            self.vector_available = False
            self.last_error = str(exc)

    def _connect(self):
        if self._psycopg is None or not self.database_url:
            raise RuntimeError("Metadata mirror is not available.")
        return self._psycopg.connect(self.database_url)

    def _ensure_schema(self) -> None:
        with self._connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("create extension if not exists vector")
                cursor.execute(
                    """
                    create table if not exists ai_agent_metadata (
                        scope text not null,
                        item_key text not null,
                        payload jsonb not null,
                        updated_at timestamptz not null default now(),
                        primary key (scope, item_key)
                    )
                    """
                )
                cursor.execute(
                    """
                    create table if not exists ai_agent_memory_index (
                        doc_id text primary key,
                        project_id text not null,
                        scope text not null,
                        title text not null,
                        content text not null,
                        path text not null,
                        embedding vector(16) not null,
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute(
                    """
                    create table if not exists ai_agent_users (
                        user_id text primary key,
                        name text not null,
                        role text not null,
                        active boolean not null default true,
                        last_login_at timestamptz,
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("alter table ai_agent_users add column if not exists password_hash text not null default ''")
                cursor.execute("alter table ai_agent_users add column if not exists password_salt text not null default ''")
                cursor.execute(
                    """
                    create table if not exists ai_agent_roles (
                        role_id text primary key,
                        label text not null,
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute(
                    """
                    create table if not exists ai_agent_sessions (
                        session_id text primary key,
                        user_id text not null,
                        name text not null,
                        role text not null,
                        logged_in boolean not null default false,
                        last_updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("alter table ai_agent_sessions add column if not exists expires_at timestamptz")
                cursor.execute(
                    """
                    create table if not exists ai_agent_projects (
                        project_id text primary key,
                        name text not null,
                        category text not null,
                        stack_id text not null,
                        target_platform text not null default 'other',
                        primary_goal text not null default '',
                        owner text not null default '',
                        reviewer text not null default '',
                        status text not null default 'Draft',
                        active_version text not null default 'v0',
                        expected_artifact text not null default '',
                        discussion_only boolean not null default false,
                        summary text not null default '',
                        path text not null default '',
                        brief_root text not null default '',
                        final_root text not null default '',
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_projects_category on ai_agent_projects(category)")
                cursor.execute("create index if not exists idx_ai_agent_projects_stack on ai_agent_projects(stack_id)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_project_members (
                        member_id text primary key,
                        project_id text not null,
                        member_name text not null,
                        role text not null,
                        relationship text not null default '',
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_project_members_project on ai_agent_project_members(project_id)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_project_intake (
                        project_id text primary key,
                        workspace_name text not null default '',
                        slug text not null default '',
                        category text not null default '',
                        stack_id text not null default '',
                        stack_label text not null default '',
                        target_platform text not null default '',
                        primary_goal text not null default '',
                        expected_artifact text not null default '',
                        discussion_only boolean not null default false,
                        pipeline_required boolean not null default true,
                        readiness_state text not null default '',
                        initial_brief_summary text not null default '',
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_project_intake_workspace on ai_agent_project_intake(workspace_name)")
                cursor.execute("create index if not exists idx_ai_agent_project_intake_readiness on ai_agent_project_intake(readiness_state)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_project_capabilities (
                        capability_id text primary key,
                        project_id text not null,
                        capability_label text not null,
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_project_capabilities_project on ai_agent_project_capabilities(project_id)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_briefs (
                        brief_id text primary key,
                        project_id text not null,
                        name text not null,
                        target_version text not null,
                        status text not null,
                        updated_by text not null default '',
                        published_at timestamptz,
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_briefs_project on ai_agent_briefs(project_id)")
                cursor.execute("create index if not exists idx_ai_agent_briefs_status on ai_agent_briefs(status)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_brief_status_history (
                        event_id text primary key,
                        project_id text not null,
                        brief_name text not null,
                        target_version text not null,
                        status text not null,
                        actor text not null default '',
                        note text not null default '',
                        created_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_brief_status_history_project on ai_agent_brief_status_history(project_id)")
                cursor.execute("create index if not exists idx_ai_agent_brief_status_history_brief on ai_agent_brief_status_history(brief_name)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_approvals (
                        approval_id text primary key,
                        project_id text not null default '',
                        brief_name text not null default '',
                        target_version text not null default '',
                        approval_type text not null default '',
                        title text not null,
                        reason text not null default '',
                        policy text not null default '',
                        requested_by text not null default '',
                        status text not null,
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_approvals_project on ai_agent_approvals(project_id)")
                cursor.execute("create index if not exists idx_ai_agent_approvals_status on ai_agent_approvals(status)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_approval_actions (
                        action_id text primary key,
                        approval_id text not null,
                        decision text not null,
                        actor text not null,
                        note text not null default '',
                        created_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_approval_actions_approval on ai_agent_approval_actions(approval_id)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_runs (
                        run_id text primary key,
                        project_id text not null default '',
                        name text not null,
                        workflow text not null default '',
                        phase text not null default '',
                        risk text not null default '',
                        status text not null,
                        owner text not null default '',
                        runner_mode text not null default '',
                        started_at text not null default '',
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_runs_project on ai_agent_runs(project_id)")
                cursor.execute("create index if not exists idx_ai_agent_runs_status on ai_agent_runs(status)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_test_results (
                        test_result_id text primary key,
                        project_id text not null,
                        run_id text not null default '',
                        status text not null,
                        summary text not null default '',
                        source text not null default '',
                        checked_at text not null default '',
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_test_results_project on ai_agent_test_results(project_id)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_versions (
                        project_version_id text primary key,
                        project_id text not null,
                        version text not null,
                        state text not null,
                        completion_status text not null default '',
                        summary text not null default '',
                        snapshot_object_key text not null default '',
                        storage_status text not null default '',
                        created_at text not null default '',
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_versions_project on ai_agent_versions(project_id)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_stack_catalog (
                        stack_id text primary key,
                        label text not null,
                        category text not null default '',
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute(
                    """
                    create table if not exists ai_agent_category_catalog (
                        category_id text primary key,
                        label text not null,
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute(
                    """
                    create table if not exists ai_agent_artifacts (
                        artifact_id text primary key,
                        project_id text not null,
                        name text not null,
                        path text not null,
                        kind text not null,
                        source text not null,
                        storage_status text not null default '',
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_artifacts_project on ai_agent_artifacts(project_id)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_notifications (
                        notification_id text primary key,
                        kind text not null,
                        title text not null,
                        detail text not null default '',
                        project_id text not null default '',
                        severity text not null default 'info',
                        status text not null default 'unread',
                        created_at text not null default '',
                        updated_at timestamptz not null default now()
                    )
                    """
                )
                cursor.execute("create index if not exists idx_ai_agent_notifications_project on ai_agent_notifications(project_id)")
                cursor.execute(
                    """
                    create table if not exists ai_agent_audit_log (
                        audit_id text primary key,
                        project_id text not null default '',
                        actor text not null,
                        action text not null,
                        summary text not null default '',
                        timestamp text not null default '',
                        updated_at timestamptz not null default now()
                    )
                    """
                )
            connection.commit()
        self.vector_available = True

    def _replace_relational_scope(self, scope: str, records: list[dict[str, Any]]) -> None:
        if self.database_url.startswith("test-postgres://"):
            return
        table_map = {
            "operators": ("ai_agent_users", ("user_id", "name", "role", "active", "last_login_at", "password_hash", "password_salt")),
            "roles": ("ai_agent_roles", ("role_id", "label")),
            "sessions": ("ai_agent_sessions", ("session_id", "user_id", "name", "role", "logged_in", "last_updated_at")),
            "projects": (
                "ai_agent_projects",
                (
                    "project_id",
                    "name",
                    "category",
                    "stack_id",
                    "target_platform",
                    "primary_goal",
                    "owner",
                    "reviewer",
                    "status",
                    "active_version",
                    "expected_artifact",
                    "discussion_only",
                    "summary",
                    "path",
                    "brief_root",
                    "final_root",
                ),
            ),
            "project_members": ("ai_agent_project_members", ("member_id", "project_id", "member_name", "role", "relationship")),
            "project_intake": (
                "ai_agent_project_intake",
                (
                    "project_id",
                    "workspace_name",
                    "slug",
                    "category",
                    "stack_id",
                    "stack_label",
                    "target_platform",
                    "primary_goal",
                    "expected_artifact",
                    "discussion_only",
                    "pipeline_required",
                    "readiness_state",
                    "initial_brief_summary",
                ),
            ),
            "project_capabilities": ("ai_agent_project_capabilities", ("capability_id", "project_id", "capability_label")),
            "brief_registry": ("ai_agent_briefs", ("brief_id", "project_id", "name", "target_version", "status", "updated_by", "published_at")),
            "brief_status_history": ("ai_agent_brief_status_history", ("event_id", "project_id", "brief_name", "target_version", "status", "actor", "note")),
            "approvals": ("ai_agent_approvals", ("approval_id", "project_id", "brief_name", "target_version", "approval_type", "title", "reason", "policy", "requested_by", "status")),
            "approval_actions": ("ai_agent_approval_actions", ("action_id", "approval_id", "decision", "actor", "note")),
            "runs": ("ai_agent_runs", ("run_id", "project_id", "name", "workflow", "phase", "risk", "status", "owner", "runner_mode", "started_at")),
            "test_results": ("ai_agent_test_results", ("test_result_id", "project_id", "run_id", "status", "summary", "source", "checked_at")),
            "versions": ("ai_agent_versions", ("project_version_id", "project_id", "version", "state", "completion_status", "summary", "snapshot_object_key", "storage_status", "created_at")),
            "stack_catalog": ("ai_agent_stack_catalog", ("stack_id", "label", "category")),
            "category_catalog": ("ai_agent_category_catalog", ("category_id", "label")),
            "artifacts": ("ai_agent_artifacts", ("artifact_id", "project_id", "name", "path", "kind", "source", "storage_status")),
            "notifications": ("ai_agent_notifications", ("notification_id", "kind", "title", "detail", "project_id", "severity", "status", "created_at")),
            "audit": ("ai_agent_audit_log", ("audit_id", "project_id", "actor", "action", "summary", "timestamp")),
        }
        if scope not in table_map:
            return
        table_name, columns = table_map[scope]
        normalized_rows: list[tuple[Any, ...]] = []
        for record in records:
            if scope == "operators":
                normalized_rows.append(
                    (
                        record.get("id") or record.get("userId") or "",
                        record.get("name") or "",
                        record.get("role") or "Developer",
                        bool(record.get("active", True)),
                        record.get("lastLoginAt") or None,
                        record.get("passwordHash") or "",
                        record.get("passwordSalt") or "",
                    )
                )
            elif scope == "roles":
                normalized_rows.append(
                    (
                        str(record.get("id") or record.get("roleId") or "").lower(),
                        record.get("label") or record.get("name") or "",
                    )
                )
            elif scope == "sessions":
                normalized_rows.append(
                    (
                        record.get("sessionId") or "current",
                        record.get("userId") or "",
                        record.get("name") or "",
                        record.get("role") or "Developer",
                        bool(record.get("loggedIn", False)),
                        record.get("lastUpdatedAt") or now_iso(),
                    )
                )
            elif scope == "projects":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("name") or "",
                        record.get("category") or "",
                        record.get("stackId") or "",
                        record.get("targetPlatform") or "other",
                        record.get("primaryGoal") or "",
                        record.get("owner") or "",
                        record.get("reviewer") or "",
                        record.get("status") or "Draft",
                        record.get("version") or "v0",
                        record.get("expectedArtifact") or "",
                        bool(record.get("discussionOnly", False)),
                        record.get("summary") or "",
                        record.get("path") or "",
                        record.get("briefRoot") or "",
                        record.get("finalRoot") or "",
                    )
                )
            elif scope == "project_members":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("projectId") or "",
                        record.get("memberName") or "",
                        record.get("role") or "Developer",
                        record.get("relationship") or "",
                    )
                )
            elif scope == "project_intake":
                normalized_rows.append(
                    (
                        record.get("projectId") or "",
                        record.get("workspace") or "",
                        record.get("slug") or "",
                        record.get("category") or "",
                        record.get("stackId") or "",
                        record.get("stackLabel") or "",
                        record.get("targetPlatform") or "",
                        record.get("primaryGoal") or "",
                        record.get("expectedArtifact") or "",
                        bool(record.get("discussionOnly", False)),
                        bool(record.get("pipelineRequired", True)),
                        record.get("readinessState") or "",
                        record.get("initialBriefSummary") or "",
                    )
                )
            elif scope == "project_capabilities":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("projectId") or "",
                        record.get("capability") or "",
                    )
                )
            elif scope == "brief_registry":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("projectId") or "",
                        record.get("name") or "",
                        record.get("targetVersion") or "",
                        record.get("status") or "draft",
                        record.get("updatedBy") or "",
                        record.get("publishedAt") or None,
                    )
                )
            elif scope == "brief_status_history":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("projectId") or "",
                        record.get("briefName") or "",
                        record.get("targetVersion") or "",
                        record.get("status") or "draft",
                        record.get("actor") or "",
                        record.get("note") or "",
                    )
                )
            elif scope == "approvals":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("projectId") or "",
                        record.get("briefName") or "",
                        record.get("targetVersion") or "",
                        record.get("approvalType") or "",
                        record.get("title") or "",
                        record.get("reason") or "",
                        record.get("policy") or "",
                        record.get("requestedBy") or "",
                        record.get("status") or "Waiting",
                    )
                )
            elif scope == "approval_actions":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("approvalId") or "",
                        record.get("decision") or "",
                        record.get("actor") or "",
                        record.get("note") or "",
                    )
                )
            elif scope == "runs":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("projectId") or "",
                        record.get("name") or "",
                        record.get("workflow") or "",
                        record.get("phase") or "",
                        record.get("risk") or "",
                        record.get("status") or "",
                        record.get("owner") or "",
                        record.get("runnerMode") or "",
                        record.get("startedAt") or "",
                    )
                )
            elif scope == "test_results":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("projectId") or "",
                        record.get("runId") or "",
                        record.get("status") or "unknown",
                        record.get("summary") or "",
                        record.get("source") or "",
                        record.get("checkedAt") or "",
                    )
                )
            elif scope == "versions":
                normalized_rows.append(
                    (
                        f"{record.get('projectId', '')}:{record.get('version', '')}",
                        record.get("projectId") or "",
                        record.get("version") or "",
                        record.get("state") or "",
                        record.get("completionStatus") or "",
                        record.get("summary") or "",
                        record.get("snapshotObjectKey") or "",
                        record.get("storageStatus") or "",
                        record.get("createdAt") or "",
                    )
                )
            elif scope == "stack_catalog":
                normalized_rows.append(
                    (
                        record.get("id") or record.get("stackId") or "",
                        record.get("label") or "",
                        record.get("category") or "",
                    )
                )
            elif scope == "category_catalog":
                normalized_rows.append(
                    (
                        record.get("id") or record.get("categoryId") or "",
                        record.get("label") or "",
                    )
                )
            elif scope == "artifacts":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("projectId") or "",
                        record.get("name") or "",
                        record.get("path") or "",
                        record.get("kind") or "",
                        record.get("source") or "",
                        record.get("storageStatus") or "",
                    )
                )
            elif scope == "notifications":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("kind") or "",
                        record.get("title") or "",
                        record.get("detail") or "",
                        record.get("projectId") or "",
                        record.get("severity") or "info",
                        record.get("status") or "unread",
                        record.get("createdAt") or "",
                    )
                )
            elif scope == "audit":
                normalized_rows.append(
                    (
                        record.get("id") or "",
                        record.get("projectId") or "",
                        record.get("actor") or "",
                        record.get("action") or "",
                        record.get("summary") or "",
                        record.get("timestamp") or now_iso(),
                    )
                )
        placeholders = ", ".join(["%s"] * len(columns))
        column_sql = ", ".join(columns)
        try:
            with self._connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(f"delete from {table_name}")
                    if normalized_rows:
                        for row in normalized_rows:
                            cursor.execute(
                                f"insert into {table_name} ({column_sql}) values ({placeholders})",
                                row,
                            )
                connection.commit()
        except Exception as exc:  # pragma: no cover - runtime safeguard
            self.last_error = str(exc)

    def replace_scope(self, scope: str, records: list[dict[str, Any]], key_field: str = "id") -> None:
        self._maybe_reconnect()
        if not self.available:
            return
        if self.database_url.startswith("test-postgres://"):
            self._memory_storage = {
                key: value for key, value in self._memory_storage.items() if key[0] != scope
            }
            for index, record in enumerate(records):
                item_key = str(record.get(key_field) or f"{scope}-{index}")
                self._memory_storage[(scope, item_key)] = dict(record)
            self.last_sync_at = now_iso()
            self.last_error = ""
            return
        try:
            with self._connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("delete from ai_agent_metadata where scope = %s", (scope,))
                    for index, record in enumerate(records):
                        item_key = str(record.get(key_field) or f"{scope}-{index}")
                        cursor.execute(
                            """
                            insert into ai_agent_metadata (scope, item_key, payload, updated_at)
                            values (%s, %s, %s::jsonb, now())
                            """,
                            (scope, item_key, json.dumps(record)),
                        )
                connection.commit()
            self._replace_relational_scope(scope, records)
            self.last_sync_at = now_iso()
            self.last_error = ""
        except Exception as exc:  # pragma: no cover - health surface fallback
            self.last_error = str(exc)

    def upsert(self, scope: str, key: str, record: dict[str, Any]) -> None:
        self._maybe_reconnect()
        if not self.available:
            return
        if self.database_url.startswith("test-postgres://"):
            self._memory_storage[(scope, key)] = dict(record)
            self.last_sync_at = now_iso()
            self.last_error = ""
            return
        try:
            with self._connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        insert into ai_agent_metadata (scope, item_key, payload, updated_at)
                        values (%s, %s, %s::jsonb, now())
                        on conflict (scope, item_key)
                        do update set payload = excluded.payload, updated_at = excluded.updated_at
                        """,
                        (scope, key, json.dumps(record)),
                    )
                connection.commit()
            self._replace_relational_scope(scope, self.fetch_scope(scope))
            self.last_sync_at = now_iso()
            self.last_error = ""
        except Exception as exc:  # pragma: no cover - health surface fallback
            self.last_error = str(exc)

    def fetch_scope(self, scope: str) -> list[dict[str, Any]]:
        self._maybe_reconnect()
        if not self.available:
            return []
        if self.database_url.startswith("test-postgres://"):
            return [
                dict(payload)
                for (item_scope, _), payload in sorted(self._memory_storage.items(), key=lambda item: item[0][1])
                if item_scope == scope
            ]
        try:
            with self._connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        "select payload from ai_agent_metadata where scope = %s order by updated_at desc, item_key asc",
                        (scope,),
                    )
                    rows = cursor.fetchall()
            normalized: list[dict[str, Any]] = []
            for row in rows:
                payload = row[0]
                if isinstance(payload, str):
                    payload = json.loads(payload)
                if isinstance(payload, dict):
                    normalized.append(payload)
            self.last_error = ""
            return normalized
        except Exception as exc:  # pragma: no cover - health surface fallback
            self.last_error = str(exc)
            return []

    def fetch_one(self, scope: str, key: str) -> dict[str, Any] | None:
        self._maybe_reconnect()
        if not self.available:
            return None
        if self.database_url.startswith("test-postgres://"):
            payload = self._memory_storage.get((scope, key))
            return None if payload is None else dict(payload)
        try:
            with self._connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        "select payload from ai_agent_metadata where scope = %s and item_key = %s",
                        (scope, key),
                    )
                    row = cursor.fetchone()
            if not row:
                return None
            payload = row[0]
            if isinstance(payload, str):
                payload = json.loads(payload)
            if isinstance(payload, dict):
                self.last_error = ""
                return payload
        except Exception as exc:  # pragma: no cover - health surface fallback
            self.last_error = str(exc)
        return None

    def replace_memory_index(self, records: list[dict[str, Any]]) -> None:
        self._maybe_reconnect()
        if not self.available:
            return
        if self.database_url.startswith("test-postgres://"):
            self._memory_index_storage = {str(record["docId"]): dict(record) for record in records}
            self.last_sync_at = now_iso()
            self.last_error = ""
            self.vector_available = True
            return
        try:
            with self._connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("delete from ai_agent_memory_index")
                    for record in records:
                        cursor.execute(
                            """
                            insert into ai_agent_memory_index (
                                doc_id, project_id, scope, title, content, path, embedding, updated_at
                            )
                            values (%s, %s, %s, %s, %s, %s, %s::vector, now())
                            """,
                            (
                                record["docId"],
                                record["projectId"],
                                record["scope"],
                                record["title"],
                                record["content"],
                                record["path"],
                                vector_literal([float(item) for item in record["embedding"]]),
                            ),
                        )
                connection.commit()
            self.last_sync_at = now_iso()
            self.last_error = ""
            self.vector_available = True
        except Exception as exc:  # pragma: no cover - health surface fallback
            self.last_error = str(exc)
            self.vector_available = False

    def search_memory_index(self, query: str, limit: int = 8) -> list[dict[str, Any]]:
        self._maybe_reconnect()
        if not self.available:
            return []
        if self.database_url.startswith("test-postgres://"):
            query_terms = query.lower().split()
            ranked = []
            for record in self._memory_index_storage.values():
                haystack = f"{record.get('title', '')} {record.get('content', '')}".lower()
                score = sum(haystack.count(term) for term in query_terms)
                if score > 0:
                    ranked.append((score, record))
            ranked.sort(key=lambda item: item[0], reverse=True)
            return [dict(item[1]) for item in ranked[:limit]]
        try:
            with self._connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        select doc_id, project_id, scope, title, content, path
                        from ai_agent_memory_index
                        order by embedding <-> %s::vector asc
                        limit %s
                        """,
                        (vector_literal(deterministic_embedding(query)), limit),
                    )
                    rows = cursor.fetchall()
            self.last_error = ""
            return [
                {
                    "docId": row[0],
                    "projectId": row[1],
                    "scope": row[2],
                    "title": row[3],
                    "content": row[4],
                    "path": row[5],
                }
                for row in rows
            ]
        except Exception as exc:  # pragma: no cover - health surface fallback
            self.last_error = str(exc)
            return []

    def health(self) -> dict[str, Any]:
        self._maybe_reconnect()
        return {
            "mode": self.mode,
            "available": self.available,
            "vectorAvailable": self.vector_available,
            "configured": bool(self.database_url),
            "lastSyncAt": self.last_sync_at,
            "lastError": self.last_error,
        }


class ObjectStore:
    def __init__(self, root: Path | None, bucket: str, public_base_url: str = "") -> None:
        self.root = root.resolve() if root is not None else None
        self.bucket = (bucket or "ai-agent").strip() or "ai-agent"
        self.public_base_url = public_base_url.rstrip("/")
        self.last_sync_at = ""
        self.last_error = ""
        self.available = self.root is not None
        if self.root is not None:
            self.bucket_root.mkdir(parents=True, exist_ok=True)

    @property
    def bucket_root(self) -> Path:
        if self.root is None:
            raise RuntimeError("Object storage root is not configured.")
        return self.root / self.bucket

    def build_uri(self, object_key: str) -> str:
        if self.public_base_url:
            return f"{self.public_base_url}/{self.bucket}/{object_key}"
        return f"object://{self.bucket}/{object_key}"

    def exists(self, object_key: str) -> bool:
        if not self.available:
            return False
        return (self.bucket_root / object_key).exists()

    def local_path(self, object_key: str) -> Path | None:
        if not self.available:
            return None
        target = self.bucket_root / object_key
        return target if target.exists() else None

    def _write_metadata(self, object_key: str, destination: Path) -> dict[str, Any]:
        self.last_sync_at = now_iso()
        self.last_error = ""
        return {
            "objectKey": object_key,
            "objectUri": self.build_uri(object_key),
            "bucket": self.bucket,
            "size": destination.stat().st_size if destination.exists() else 0,
            "syncedAt": self.last_sync_at,
        }

    def sync_file(self, source_path: Path, object_key: str) -> dict[str, Any]:
        if not self.available:
            raise RuntimeError("Object storage is not configured.")
        destination = self.bucket_root / object_key
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source_path, destination)
        return self._write_metadata(object_key, destination)

    def sync_snapshot_archive(self, source_dir: Path, object_key: str) -> dict[str, Any]:
        if not self.available:
            raise RuntimeError("Object storage is not configured.")
        destination = self.bucket_root / object_key
        destination.parent.mkdir(parents=True, exist_ok=True)
        with tarfile.open(destination, "w:gz") as archive:
            archive.add(source_dir, arcname=source_dir.name)
        return self._write_metadata(object_key, destination)

    def sync_json_object(self, payload: dict[str, Any], object_key: str) -> dict[str, Any]:
        if not self.available:
            raise RuntimeError("Object storage is not configured.")
        destination = self.bucket_root / object_key
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        return self._write_metadata(object_key, destination)

    def read_json_object(self, object_key: str) -> dict[str, Any] | None:
        target = self.local_path(object_key)
        if target is None:
            return None
        return read_json(target, None)

    def extract_snapshot_archive(self, object_key: str, destination_dir: Path) -> Path | None:
        target = self.local_path(object_key)
        if target is None:
            return None
        destination_dir.mkdir(parents=True, exist_ok=True)
        with tarfile.open(target, "r:gz") as archive:
            archive.extractall(destination_dir)
        extracted = destination_dir / Path(target.stem).stem
        if extracted.exists():
            return extracted
        children = [item for item in destination_dir.iterdir()]
        return children[0] if children else None

    def health(self) -> dict[str, Any]:
        return {
            "status": "ok" if self.available else "not_configured",
            "available": self.available,
            "bucket": self.bucket,
            "root": "" if self.root is None else self.root.as_posix(),
            "publicBaseUrl": self.public_base_url,
            "lastSyncAt": self.last_sync_at,
            "lastError": self.last_error,
        }


class RedisRuntime:
    def __init__(self, redis_url: str | None) -> None:
        self.redis_url = (redis_url or "").strip()
        self.available = False
        self.configured = bool(self.redis_url)
        self.last_error = ""
        self.last_ping_at = ""
        self.mode = "disabled"
        if not self.redis_url:
            return
        self.mode = "redis"
        self._ping()

    def _ping(self) -> None:
        try:
            response = self._command(["PING"])
            if response.startswith(b"+PONG"):
                self.available = True
                self.last_error = ""
                self.last_ping_at = now_iso()
                return
            self.available = False
            self.last_error = f"Unexpected Redis response: {response!r}"
        except OSError as exc:
            self.available = False
            self.last_error = str(exc)

    def _command(self, args: list[str]) -> bytes:
        parsed = urlparse(self.redis_url)
        host = parsed.hostname or "127.0.0.1"
        port = parsed.port or 6379
        timeout = 1.5
        payload = self._resp_command(args)
        with socket.create_connection((host, port), timeout=timeout) as handle:
            handle.sendall(payload)
            return self._read_resp(handle)

    def _resp_command(self, args: list[str]) -> bytes:
        parts = [f"*{len(args)}\r\n".encode("utf-8")]
        for arg in args:
            encoded = arg.encode("utf-8")
            parts.append(f"${len(encoded)}\r\n".encode("utf-8"))
            parts.append(encoded + b"\r\n")
        return b"".join(parts)

    def _read_line(self, handle: socket.socket) -> bytes:
        buffer = bytearray()
        while True:
            chunk = handle.recv(1)
            if not chunk:
                raise OSError("Connection closed by Redis.")
            buffer.extend(chunk)
            if buffer.endswith(b"\r\n"):
                return bytes(buffer[:-2])

    def _read_exact(self, handle: socket.socket, size: int) -> bytes:
        buffer = bytearray()
        while len(buffer) < size:
            chunk = handle.recv(size - len(buffer))
            if not chunk:
                raise OSError("Connection closed by Redis.")
            buffer.extend(chunk)
        return bytes(buffer)

    def _read_resp(self, handle: socket.socket) -> bytes:
        prefix = self._read_exact(handle, 1)
        if prefix in {b"+", b"-", b":"}:
            return prefix + self._read_line(handle)
        if prefix == b"$":
            length_line = self._read_line(handle)
            length = int(length_line.decode("utf-8"))
            if length < 0:
                return b"$-1"
            payload = self._read_exact(handle, length)
            self._read_exact(handle, 2)
            return payload
        raise OSError(f"Unsupported Redis reply prefix: {prefix!r}")

    def get_json(self, key: str) -> Any | None:
        if not self.configured:
            return None
        try:
            payload = self._command(["GET", key])
            if payload == b"$-1":
                return None
            return json.loads(payload.decode("utf-8"))
        except (OSError, ValueError, json.JSONDecodeError) as exc:
            self.available = False
            self.last_error = str(exc)
            return None

    def set_json(self, key: str, value: Any, ttl_seconds: int = 20) -> None:
        if not self.configured:
            return
        try:
            payload = json.dumps(value, separators=(",", ":"))
            response = self._command(["SETEX", key, str(ttl_seconds), payload])
            self.available = response.startswith(b"+OK")
            if self.available:
                self.last_error = ""
                self.last_ping_at = now_iso()
        except OSError as exc:
            self.available = False
            self.last_error = str(exc)

    def delete(self, *keys: str) -> None:
        if not self.configured or not keys:
            return
        try:
            self._command(["DEL", *keys])
            self.available = True
            self.last_error = ""
            self.last_ping_at = now_iso()
        except OSError as exc:
            self.available = False
            self.last_error = str(exc)

    def health(self) -> dict[str, Any]:
        if self.configured:
            self._ping()
        return {
            "status": "ok" if self.available else ("not_configured" if not self.configured else "degraded"),
            "configured": self.configured,
            "available": self.available,
            "mode": self.mode,
            "url": self.redis_url,
            "lastPingAt": self.last_ping_at,
            "lastError": self.last_error,
        }


class RepoStore:
    def __init__(self, repo_root: Path, data_root: Path) -> None:
        self.repo_root = repo_root
        self.project_root = repo_root / "project"
        self.workspace_root = Path(os.getenv("AI_AGENT_WORKSPACE_PROJECTS_ROOT") or (self.project_root / "workspace")).resolve()
        self.runs_root = repo_root / "runs"
        self.data_root = data_root
        self.seed_project_catalog_file = self.project_root / ".ai-agent" / "project_catalog.json"
        catalog_override = os.getenv("AI_AGENT_PROJECT_CATALOG_FILE", "").strip()
        self.project_catalog_file = (
            Path(catalog_override).resolve()
            if catalog_override
            else data_root / "project_catalog.json"
        )
        self.runs_dir = data_root / "runs"
        self.logs_dir = data_root / "logs"
        self.approvals_file = data_root / "approvals.json"
        self.session_file = data_root / "session.json"
        self.audit_file = data_root / "audit.json"
        self.brief_registry_file = data_root / "brief_registry.json"
        self.brief_status_history_file = data_root / "brief_status_history.json"
        self.notifications_file = data_root / "notifications.json"
        self.approval_actions_file = data_root / "approval_actions.json"
        self.object_registry_file = data_root / "object_registry.json"
        self.stack_catalog_file = data_root / "stack_catalog.json"
        self.category_catalog_file = data_root / "category_catalog.json"
        self.metadata = MetadataMirror(os.getenv("AI_AGENT_DATABASE_URL") or os.getenv("DATABASE_URL"))
        self.redis_runtime = RedisRuntime(os.getenv("AI_AGENT_REDIS_URL") or os.getenv("REDIS_URL"))
        self.auth_secret = os.getenv("AI_AGENT_AUTH_SECRET", "ai-agent-local-auth-secret")
        self.internal_api_token = os.getenv("AI_AGENT_INTERNAL_API_TOKEN", "ai-agent-internal-token")
        self.core_service_url = os.getenv("AI_AGENT_CORE_SERVICE_URL", "").strip()
        object_root = Path(os.getenv("AI_AGENT_OBJECT_STORAGE_ROOT") or (data_root / "object-storage")).resolve()
        self.object_store = ObjectStore(
            object_root,
            os.getenv("AI_AGENT_OBJECT_STORAGE_BUCKET", "ai-agent"),
            os.getenv("AI_AGENT_OBJECT_STORAGE_PUBLIC_BASE_URL", ""),
        )
        self._manifest_paths_cache: list[Path] | None = None
        self._project_dirs_cache: dict[str, Path] | None = None
        self.runs_dir.mkdir(parents=True, exist_ok=True)
        self.logs_dir.mkdir(parents=True, exist_ok=True)
        self.workspace_root.mkdir(parents=True, exist_ok=True)
        self._sync_governance_catalogs()
        self._ensure_operator_catalog()

    def _cache_key(self, scope: str) -> str:
        return f"ai-agent:web:{scope}"

    def _cached_read(self, scope: str, builder: Callable[[], Any], ttl_seconds: int = 15) -> Any:
        cache_key = self._cache_key(scope)
        cached = self.redis_runtime.get_json(cache_key)
        if cached is not None:
            return cached
        payload = builder()
        self.redis_runtime.set_json(cache_key, payload, ttl_seconds=ttl_seconds)
        return payload

    def _invalidate_read_cache(self, *scopes: str) -> None:
        defaults = (
            "dashboard",
            "workspace",
            "projects",
            "runs",
            "approvals",
            "artifacts",
            "versions",
        )
        targets = scopes or defaults
        keys: list[str] = []
        for scope in targets:
            keys.append(self._cache_key(scope))
            if scope == "artifacts":
                keys.append(self._cache_key("artifacts:all"))
                for project_dir in self._managed_project_dirs():
                    keys.append(self._cache_key(f"artifacts:{self._project_identifier(project_dir)}"))
        self.redis_runtime.delete(*keys)

    def _project_meta(self, project_dir: Path) -> dict[str, Any]:
        return read_json(project_dir / ".ai-agent" / "project_meta.json", {})

    def _sync_governance_catalogs(self) -> None:
        self.metadata.replace_scope(
            "roles",
            [{"id": role.lower(), "label": role} for role in ALLOWED_ROLES],
            key_field="id",
        )
        self.metadata.replace_scope("stack_catalog", self._stack_catalog_records(), key_field="id")
        self.metadata.replace_scope(
            "category_catalog",
            [{"id": slugify_name(item), "label": item} for item in self._category_catalog_records()],
            key_field="id",
        )

    def _default_operator_records(self) -> list[dict[str, Any]]:
        default_specs = [
            ("owner", "Platform Owner", "Owner"),
            ("admin", "Platform Admin", "Admin"),
            ("reviewer", "Platform Reviewer", "Reviewer"),
            ("developer", "Platform Developer", "Developer"),
        ]
        records: list[dict[str, Any]] = []
        for username, name, role in default_specs:
            password_hash, password_salt = hash_password(DEFAULT_BOOTSTRAP_PASSWORD)
            records.append(
                {
                    "id": username,
                    "name": name,
                    "role": role,
                    "active": True,
                    "lastLoginAt": "",
                    "passwordHash": password_hash,
                    "passwordSalt": password_salt,
                }
            )
        return records

    def _ensure_operator_catalog(self) -> None:
        records = self.metadata.fetch_scope("operators")
        indexed = {str(item.get("id") or ""): dict(item) for item in records if item.get("id")}
        changed = False
        for default in self._default_operator_records():
            if default["id"] not in indexed:
                indexed[default["id"]] = default
                changed = True
        if changed or not records:
            self.metadata.replace_scope("operators", list(indexed.values()))

    def _operator_records(self) -> list[dict[str, Any]]:
        self._ensure_operator_catalog()
        return self.metadata.fetch_scope("operators")

    def _sanitize_operator(self, record: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": str(record.get("id") or ""),
            "username": str(record.get("id") or ""),
            "name": str(record.get("name") or ""),
            "role": self._normalize_role(str(record.get("role") or "Developer")),
            "active": bool(record.get("active", True)),
            "lastLoginAt": str(record.get("lastLoginAt") or ""),
        }

    def list_accounts(self) -> list[dict[str, Any]]:
        return [self._sanitize_operator(item) for item in self._operator_records()]

    def _operator_record(self, username: str) -> dict[str, Any]:
        self._ensure_operator_catalog()
        normalized = slugify_name(username)
        operator = self.metadata.fetch_one("operators", normalized)
        if operator:
            return operator
        raise KeyError(username)

    def create_account(self, payload: AccountCreateRequest) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin"}, "create accounts")
        username = slugify_name(payload.username)
        if not username:
            raise ValueError("Username is required.")
        if self.metadata.fetch_one("operators", username):
            raise ValueError(f"Account `{username}` already exists.")
        password_hash, password_salt = hash_password(payload.password)
        record = {
            "id": username,
            "name": payload.name.strip() or username,
            "role": self._normalize_role(payload.role),
            "active": bool(payload.active),
            "lastLoginAt": "",
            "passwordHash": password_hash,
            "passwordSalt": password_salt,
        }
        self.metadata.upsert("operators", username, record)
        self.record_audit(
            action="account.create",
            actor=self.current_actor(),
            summary=f"Created account {username}.",
            details={"role": record["role"]},
        )
        return self._sanitize_operator(record)

    def update_account(self, username: str, payload: AccountUpdateRequest) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin"}, "update accounts")
        record = self._operator_record(username)
        if payload.name is not None:
            record["name"] = payload.name.strip() or str(record.get("name") or username)
        if payload.role is not None:
            record["role"] = self._normalize_role(payload.role)
        if payload.active is not None:
            record["active"] = bool(payload.active)
        self.metadata.upsert("operators", slugify_name(username), record)
        self.record_audit(
            action="account.update",
            actor=self.current_actor(),
            summary=f"Updated account {username}.",
            details={"active": bool(record.get("active", True)), "role": record.get("role", "Developer")},
        )
        return self._sanitize_operator(record)

    def set_account_password(self, username: str, password: str) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin"}, "reset account passwords")
        record = self._operator_record(username)
        password_hash, password_salt = hash_password(password)
        record["passwordHash"] = password_hash
        record["passwordSalt"] = password_salt
        self.metadata.upsert("operators", slugify_name(username), record)
        self.record_audit(
            action="account.password_reset",
            actor=self.current_actor(),
            summary=f"Reset password for {username}.",
        )
        return self._sanitize_operator(record)

    def _project_catalog_records(self) -> list[dict[str, Any]]:
        records = read_project_catalog(self.project_catalog_file)
        if records or self.project_catalog_file == self.seed_project_catalog_file:
            return records
        return read_project_catalog(self.seed_project_catalog_file)

    def _save_project_catalog_records(self, records: list[dict[str, Any]]) -> None:
        write_json(self.project_catalog_file, records)

    def _stack_catalog_records(self) -> list[dict[str, Any]]:
        records = read_json(self.stack_catalog_file, [])
        if not records:
            records = list(DEFAULT_STACK_CATALOG)
            write_json(self.stack_catalog_file, records)
        return records

    def _save_stack_catalog_records(self, records: list[dict[str, Any]]) -> None:
        write_json(self.stack_catalog_file, records)
        self.metadata.replace_scope("stack_catalog", records, key_field="id")

    def _category_catalog_records(self) -> list[str]:
        records = read_json(self.category_catalog_file, [])
        if not records:
            records = list(DEFAULT_CATEGORY_CATALOG)
            write_json(self.category_catalog_file, records)
        return [str(item) for item in records]

    def _save_category_catalog_records(self, records: list[str]) -> None:
        normalized = [{"id": slugify_name(item), "name": item} for item in records]
        write_json(self.category_catalog_file, records)
        self.metadata.replace_scope("category_catalog", normalized, key_field="id")

    def _upsert_catalog_entries(self, *, category: str, stack_id: str, stack_label: str = "") -> None:
        categories = self._category_catalog_records()
        normalized_category = category.strip()
        if normalized_category and normalized_category not in categories:
            categories.append(normalized_category)
            categories.sort()
            self._save_category_catalog_records(categories)

        stacks = self._stack_catalog_records()
        normalized_stack = stack_id.strip()
        if normalized_stack and not any(item.get("id") == normalized_stack for item in stacks):
            stacks.append(
                {
                    "id": normalized_stack,
                    "label": stack_label or normalized_stack.replace("-", " ").title(),
                    "category": normalized_category or "Other",
                }
            )
            stacks.sort(key=lambda item: str(item.get("label", item.get("id", ""))))
            self._save_stack_catalog_records(stacks)

    def _stack_label(self, stack_id: str) -> str:
        normalized = stack_id.strip()
        if not normalized:
            return "Unknown"
        for item in self._stack_catalog_records():
            if str(item.get("id", "")) == normalized:
                return str(item.get("label") or normalized.replace("-", " ").title())
        return normalized.replace("-", " ").title()

    def catalogs(self) -> dict[str, Any]:
        stacks = self._stack_catalog_records()
        categories = self._category_catalog_records()
        if self.metadata.available:
            self.metadata.replace_scope("stack_catalog", stacks, key_field="id")
            self.metadata.replace_scope(
                "category_catalog",
                [{"id": slugify_name(item), "name": item} for item in categories],
                key_field="id",
            )
        return {
            "stacks": stacks,
            "categories": categories,
            "capabilities": list(DEFAULT_CAPABILITY_CATALOG),
            "targetPlatforms": list(DEFAULT_TARGET_PLATFORMS),
            "roles": list(ALLOWED_ROLES),
        }

    def _upsert_project_catalog_entry(self, project_dir: Path, *, category: str = "", stack_id: str = "") -> None:
        records = self._project_catalog_records()
        project_id = self._project_identifier(project_dir)
        relative_path = safe_relative(project_dir, self.repo_root)
        meta = self._project_meta(project_dir)
        entry = {
            "id": project_id,
            "path": relative_path,
            "briefRoot": safe_relative(brief_dir(project_dir), self.repo_root),
            "finalRoot": safe_relative(project_dir / "final", self.repo_root),
            "category": category or str(meta.get("category") or ""),
            "stackId": stack_id or str(meta.get("stackId") or ""),
        }
        updated = False
        for index, item in enumerate(records):
            if str(item.get("id", "")) == project_id:
                records[index] = {**item, **entry}
                updated = True
                break
        if not updated:
            records.append(entry)
        records.sort(key=lambda item: str(item.get("id", "")))
        self._save_project_catalog_records(records)

    def _project_identifier(self, project_dir: Path) -> str:
        meta = self._project_meta(project_dir)
        explicit = str(meta.get("projectId") or "").strip()
        return explicit or project_dir.name

    def _project_name(self, project_dir: Path) -> str:
        meta = self._project_meta(project_dir)
        return str(meta.get("name") or project_dir.name.replace("-", " ").title())

    def _project_id_from_location(self, value: str) -> str | None:
        normalized = value.replace("\\", "/")
        for project_dir in self._managed_project_dirs():
            project_id = self._project_identifier(project_dir)
            relative = safe_relative(project_dir, self.repo_root)
            relative_normalized = relative.replace("\\", "/")
            if normalized.endswith(relative_normalized) or f"/{relative_normalized}/" in normalized:
                return project_id
        return None

    def _managed_project_dirs(self) -> list[Path]:
        discovered: dict[str, Path] = {}
        catalog_records = self._project_catalog_records()
        configured_roots = [Path(str(item.get("path", ""))) for item in catalog_records if str(item.get("path", "")).strip()]
        for relative in [*CANONICAL_PROJECT_ROOTS, *configured_roots]:
            candidate = self.repo_root / relative
            if candidate.exists() and candidate.is_dir():
                discovered[self._project_identifier(candidate)] = candidate
        if self.workspace_root.exists():
            for candidate in sorted(self.workspace_root.iterdir()):
                if not candidate.is_dir():
                    continue
                if (candidate / "brief").exists() or (candidate / "final").exists() or (candidate / ".ai-agent" / "version_manifest.json").exists():
                    discovered[self._project_identifier(candidate)] = candidate
        return sorted(discovered.values(), key=lambda path: self._project_identifier(path))

    def _sync_session(self, session: dict[str, Any]) -> None:
        self.metadata.upsert("sessions", "current", session)

    def _sync_audit(self, records: list[dict[str, Any]]) -> None:
        self.metadata.replace_scope("audit", records[:400])

    def _sync_approvals(self, records: list[dict[str, Any]]) -> None:
        self.metadata.replace_scope("approvals", records)
        self._invalidate_read_cache("approvals", "dashboard", "workspace", "versions")

    def _sync_runs(self, records: list[dict[str, Any]]) -> None:
        self.metadata.replace_scope("runs", records)
        self._invalidate_read_cache("runs", "dashboard", "workspace", "versions")

    def _object_registry_records(self) -> list[dict[str, Any]]:
        db_records = self.metadata.fetch_scope("object_storage")
        if db_records:
            return db_records
        records = read_json(self.object_registry_file, [])
        if records and self.metadata.available:
            self.metadata.replace_scope("object_storage", records)
        return records

    def _save_object_registry(self, records: list[dict[str, Any]]) -> None:
        write_json(self.object_registry_file, records)
        self.metadata.replace_scope("object_storage", records)

    def _snapshot_fingerprint(self, snapshot_dir: Path) -> str:
        latest = 0
        count = 0
        total_size = 0
        for item in snapshot_dir.rglob("*"):
            if not item.is_file():
                continue
            stats = item.stat()
            latest = max(latest, stats.st_mtime_ns)
            total_size += stats.st_size
            count += 1
        return f"{latest}:{count}:{total_size}"

    def _memory_index_records(self) -> list[dict[str, Any]]:
        records: list[dict[str, Any]] = []
        for manifest_path in self._manifest_paths():
            project_dir = manifest_path.parent.parent
            project_id = self._project_identifier(project_dir)
            project_name = self._project_name(project_dir)
            memory_dir = project_dir / ".ai-agent" / "memory"
            for item in sorted(memory_dir.glob("*.json")):
                content = item.read_text(encoding="utf-8")
                records.append(
                    {
                        "docId": safe_relative(item, self.repo_root).replace("/", ":"),
                        "projectId": project_id,
                        "scope": "memory",
                        "title": f"{project_name}: {item.stem}",
                        "content": content,
                        "path": safe_relative(item, self.repo_root),
                        "embedding": deterministic_embedding(f"{project_name} {item.stem} {content}"),
                    }
                )
            for brief_path in iter_brief_paths(project_dir):
                content = brief_path.read_text(encoding="utf-8")
                records.append(
                    {
                        "docId": safe_relative(brief_path, self.repo_root).replace("/", ":"),
                        "projectId": project_id,
                        "scope": "brief",
                        "title": f"{project_name}: {brief_path.name}",
                        "content": content,
                        "path": safe_relative(brief_path, self.repo_root),
                        "embedding": deterministic_embedding(f"{project_name} {brief_path.name} {content}"),
                    }
                )
        return records

    def _sync_object_storage(self) -> None:
        registry_by_id = {record["id"]: record for record in self._object_registry_records() if record.get("id")}
        updated: list[dict[str, Any]] = []
        if self.object_store.available:
            for manifest_path in self._manifest_paths():
                project_dir = manifest_path.parent.parent
                manifest = read_json(manifest_path, {})
                project_id = self._project_identifier(project_dir)
                final_dir = project_dir / "final"
                artifact_candidates = [
                    *iter_brief_paths(project_dir),
                    final_dir / "README.md",
                    final_dir / "package.json",
                    final_dir / "pom.xml",
                    final_dir / "start.sh",
                    manifest_path,
                    *sorted((project_dir / ".ai-agent" / "memory").glob("*.json")),
                ]
                for candidate in artifact_candidates:
                    if not candidate.exists() or not candidate.is_file():
                        continue
                    relative_source = safe_relative(candidate, project_dir)
                    object_key = f"projects/{project_id}/artifacts/{relative_source.replace('/', '__')}"
                    fingerprint = f"{candidate.stat().st_mtime_ns}:{candidate.stat().st_size}"
                    record_id = f"artifact:{safe_relative(candidate, self.repo_root)}"
                    existing = registry_by_id.get(record_id)
                    if existing and existing.get("fingerprint") == fingerprint and self.object_store.exists(str(existing.get('objectKey', ''))):
                        updated.append(existing)
                        continue
                    stored = self.object_store.sync_file(candidate, object_key)
                    updated.append(
                        {
                            "id": record_id,
                            "kind": "artifact",
                            "projectId": project_id,
                            "sourcePath": safe_relative(candidate, self.repo_root),
                            "fingerprint": fingerprint,
                            **stored,
                        }
                    )
                for version in manifest.get("versions", []):
                    version_id = str(version.get("version_id", ""))
                    snapshot_path = project_dir / str(version.get("snapshot_path", ""))
                    if not version_id or not snapshot_path.exists() or not snapshot_path.is_dir():
                        continue
                    pointer_key = f"projects/{project_id}/snapshots/{version_id}.json"
                    archive_key = f"projects/{project_id}/snapshots/{version_id}.tar.gz"
                    fingerprint = self._snapshot_fingerprint(snapshot_path)
                    pointer_record_id = f"snapshot:{project_id}:{version_id}"
                    archive_record_id = f"snapshot_archive:{project_id}:{version_id}"
                    existing_pointer = registry_by_id.get(pointer_record_id)
                    existing_archive = registry_by_id.get(archive_record_id)
                    pointer_ready = existing_pointer and existing_pointer.get("fingerprint") == fingerprint and self.object_store.exists(str(existing_pointer.get("objectKey", "")))
                    archive_ready = existing_archive and existing_archive.get("fingerprint") == fingerprint and self.object_store.exists(str(existing_archive.get("objectKey", "")))
                    if pointer_ready and archive_ready:
                        updated.append(existing_pointer)
                        updated.append(existing_archive)
                        continue
                    stored = self.object_store.sync_json_object(
                        {
                            "projectId": project_id,
                            "version": version_id,
                            "snapshotPath": safe_relative(snapshot_path, self.repo_root),
                            "fingerprint": fingerprint,
                            "kind": "snapshot-pointer",
                        },
                        pointer_key,
                    )
                    updated.append(
                        {
                            "id": pointer_record_id,
                            "kind": "snapshot",
                            "projectId": project_id,
                            "version": version_id,
                            "sourcePath": safe_relative(snapshot_path, self.repo_root),
                            "fingerprint": fingerprint,
                            **stored,
                        }
                    )
                    archive_meta = self.object_store.sync_snapshot_archive(snapshot_path, archive_key)
                    updated.append(
                        {
                            "id": archive_record_id,
                            "kind": "snapshot_archive",
                            "projectId": project_id,
                            "version": version_id,
                            "sourcePath": safe_relative(snapshot_path, self.repo_root),
                            "fingerprint": fingerprint,
                            **archive_meta,
                        }
                    )
        self._save_object_registry(updated)
        self.metadata.replace_memory_index(self._memory_index_records())

    def _sync_project_indexes(self, *, include_object_storage: bool = True, include_memory_index: bool = True) -> None:
        if not self.metadata.available:
            return
        projects = self._project_records()
        self.metadata.replace_scope("projects", projects)
        self.metadata.replace_scope("project_members", self._project_member_records(projects))
        self.metadata.replace_scope("project_intake", self._project_intake_records(projects))
        self.metadata.replace_scope("project_capabilities", self._project_capability_records(projects))
        brief_rows: list[dict[str, Any]] = []
        for project in projects:
            project_id = str(project.get("id", ""))
            for brief in self.project_briefs(project_id):
                brief_rows.append({"id": f"{project_id}:{brief['name']}", "projectId": project_id, **brief})
        self.metadata.replace_scope("briefs", brief_rows)
        self.metadata.replace_scope("notifications", self.notifications(), key_field="id")
        self.metadata.replace_scope("audit", self.audit(), key_field="id")
        self.metadata.replace_scope("test_results", self._test_result_records(), key_field="id")
        if include_memory_index:
            memory_cards = self._memory_cards()
            self.metadata.replace_scope("memory", memory_cards, key_field="title")
            self.metadata.replace_memory_index(self._memory_index_records())
        if not include_object_storage:
            return
        self._sync_object_storage()
        versions = self._version_records()
        version_rows = [{**item, "id": f"{item.get('projectId', 'project')}:{item.get('version', 'version')}"} for item in versions]
        self.metadata.replace_scope("versions", version_rows)
        artifacts = self._artifact_records()
        self.metadata.replace_scope("artifacts", artifacts)
        self._invalidate_read_cache("projects", "dashboard", "workspace", "versions", "artifacts")

    def metadata_health(self) -> dict[str, Any]:
        return self.metadata.health()

    def runtime_timeline(self) -> list[dict[str, Any]]:
        timeline: list[dict[str, Any]] = []
        for entry in self.audit()[:20]:
            timeline.append(
                {
                    "time": human_time(str(entry.get("timestamp", ""))),
                    "event": str(entry.get("summary") or entry.get("action") or "audit event"),
                }
            )
        if not timeline:
            timeline = [
                {"time": "--:--", "event": "No runtime timeline entries are available yet."},
            ]
        return timeline[:12]

    def runtime_summary(self) -> dict[str, Any]:
        runs = self.runs()
        approvals = self.approvals()
        versions = self.versions()
        current = [run for run in runs if run.get("status") in {"Queued", "Running"}][:4]
        blocked = [run for run in runs if run.get("status") in {"Failed", "Waiting Approval", "Cancelled"}][:4]
        completed = [run for run in runs if run.get("status") == "Completed"][:4]
        promoted = [version for version in versions if version.get("state") == "Active"][:4]
        return {
            "currentWork": current,
            "blockedRuns": blocked,
            "recentCompletions": completed,
            "pendingApprovals": [item for item in approvals if item.get("status") == "Waiting"][:4],
            "latestPromotions": promoted,
            "nextActions": [
                "Review pending approvals before promoting new versions.",
                "Keep filesystem snapshots, object storage mirrors, and metadata records aligned after each run.",
                "Prefer Docker worker mode when validating the final runtime topology.",
            ],
        }

    def sync_posture(self) -> dict[str, Any]:
        metadata = self.metadata.health()
        latest_run = next(iter(self.runs()), None)
        object_health = self.object_store.health()
        redis_health = self.redis_runtime.health()
        return {
            "mode": metadata["mode"],
            "databaseAvailable": metadata["available"],
            "redisAvailable": redis_health["available"],
            "filesystemSource": True,
            "objectStorageAvailable": object_health["available"],
            "lastMetadataSyncAt": metadata["lastSyncAt"],
            "lastObjectSyncAt": object_health["lastSyncAt"],
            "lastCachePingAt": redis_health["lastPingAt"],
            "lastRunObserved": latest_run.get("id", "") if latest_run else "",
            "state": "Synced" if (metadata["available"] or not metadata["configured"]) and object_health["available"] else "Fallback",
            "detail": (
                "Postgres metadata, Redis cache support, object storage mirrors, and filesystem project state are aligned."
                if metadata["available"] and object_health["available"] and (redis_health["available"] or not redis_health["configured"])
                else "Running with partial fallback while keeping filesystem project files as the source of truth."
            ),
        }

    def _manifest_paths(self) -> list[Path]:
        if self._manifest_paths_cache is not None:
            return self._manifest_paths_cache
        paths: list[Path] = []
        for project_dir in self._managed_project_dirs():
            manifest_path = project_dir / ".ai-agent" / "version_manifest.json"
            if manifest_path.exists() and not is_ignored_manifest_path(manifest_path):
                paths.append(manifest_path)
        self._manifest_paths_cache = sorted(paths)
        return self._manifest_paths_cache

    def _invalidate_project_cache(self) -> None:
        self._manifest_paths_cache = None
        self._project_dirs_cache = None

    def auth_database_required(self) -> None:
        if not self.metadata.available or self.metadata.mode != "postgres":
            raise RuntimeError("Postgres metadata is required for login and role-backed operator sessions.")

    def _normalize_role(self, role: str) -> str:
        candidate = role.strip().title()
        if candidate not in ALLOWED_ROLES:
            raise ValueError(f"Unsupported role `{role}`. Allowed roles: {', '.join(ALLOWED_ROLES)}.")
        return candidate

    def _session_record(self) -> dict[str, Any]:
        db_record = self.metadata.fetch_one("sessions", "current")
        if db_record:
            return db_record
        session = read_json(self.session_file, {})
        if session:
            self._sync_session(session)
            return session
        seed = {
            "userId": "guest-operator",
            "name": "Guest Operator",
            "role": "Reviewer",
            "loggedIn": False,
            "lastUpdatedAt": now_iso(),
        }
        write_json(self.session_file, seed)
        self._sync_session(seed)
        return seed

    def session_record_for_auth(self) -> dict[str, Any]:
        self.auth_database_required()
        session = self.metadata.fetch_one("sessions", "current")
        if session:
            return session
        raise RuntimeError("No persisted operator session found in Postgres metadata.")

    def _session_token_payload(self, session: dict[str, Any]) -> dict[str, Any]:
        return {
            "session_id": str(session.get("sessionId") or "current"),
            "user_id": str(session.get("userId") or ""),
            "role": str(session.get("role") or ""),
            "exp": int(datetime.now(timezone.utc).timestamp()) + AUTH_TOKEN_TTL_SECONDS,
        }

    def issue_session_token(self, session: dict[str, Any]) -> str:
        return make_signed_token(self._session_token_payload(session), self.auth_secret)

    def authenticate(self, username: str, password: str) -> dict[str, Any]:
        self.auth_database_required()
        self._ensure_operator_catalog()
        record = self._operator_record(username)
        if not bool(record.get("active", True)):
            raise PermissionError(f"Account `{slugify_name(username)}` is inactive.")
        expected_hash = str(record.get("passwordHash") or "")
        salt = str(record.get("passwordSalt") or "")
        if not expected_hash or not salt or not verify_password(password, expected_hash=expected_hash, salt=salt):
            raise PermissionError("Invalid username or password.")
        return self.set_session(str(record.get("id") or username), str(record.get("name") or username), str(record.get("role") or "Developer"))

    def set_session(self, username: str, name: str, role: str) -> dict[str, Any]:
        self.auth_database_required()
        normalized_role = self._normalize_role(role)
        session = {
            "userId": slugify_name(username),
            "name": name.strip() or slugify_name(username),
            "role": normalized_role,
            "loggedIn": True,
            "lastUpdatedAt": now_iso(),
            "sessionId": "current",
        }
        write_json(self.session_file, session)
        self._sync_session(session)
        self.metadata.upsert(
            "operators",
            session["userId"],
            {
                "id": session["userId"],
                "name": session["name"],
                "role": session["role"],
                "active": True,
                "lastLoginAt": session["lastUpdatedAt"],
                "passwordHash": str((self.metadata.fetch_one("operators", session["userId"]) or {}).get("passwordHash") or ""),
                "passwordSalt": str((self.metadata.fetch_one("operators", session["userId"]) or {}).get("passwordSalt") or ""),
            },
        )
        self.record_audit(
            action="session.login",
            actor=session["name"],
            details={"role": session["role"]},
        )
        return session

    def clear_session(self) -> dict[str, Any]:
        self.auth_database_required()
        session = {
            "sessionId": "current",
            "userId": "guest-operator",
            "name": "Guest Operator",
            "role": "Reviewer",
            "loggedIn": False,
            "lastUpdatedAt": now_iso(),
        }
        write_json(self.session_file, session)
        self._sync_session(session)
        self.record_audit(
            action="session.logout",
            actor="Guest Operator",
            details={"role": session["role"]},
        )
        return session

    def validate_api_request(self, request: Request) -> None:
        internal_token = request.headers.get(AUTH_HEADER_NAME, "")
        if self.is_internal_service_token(internal_token):
            return
        token = ""
        authorization = request.headers.get("authorization", "")
        if authorization.lower().startswith("bearer "):
            token = authorization.split(" ", 1)[1].strip()
        if not token:
            token = request.cookies.get(AUTH_COOKIE_NAME, "")
        if not token:
            raise PermissionError("Missing operator session token.")
        payload = read_signed_token(token, self.auth_secret)
        if not payload:
            raise PermissionError("Invalid operator session token.")
        exp = int(payload.get("exp") or 0)
        if exp <= int(datetime.now(timezone.utc).timestamp()):
            raise PermissionError("Operator session token expired.")
        session = self.session_record_for_auth()
        if not bool(session.get("loggedIn", False)):
            raise PermissionError("Operator session is signed out.")
        if str(payload.get("session_id") or "") != str(session.get("sessionId") or "current"):
            raise PermissionError("Operator session token does not match the active session.")
        if str(payload.get("user_id") or "") != str(session.get("userId") or ""):
            raise PermissionError("Operator session token belongs to a different operator.")

    def is_internal_service_token(self, token: str) -> bool:
        return bool(self.internal_api_token and token and hmac.compare_digest(token, self.internal_api_token))

    def current_actor(self) -> str:
        if SERVICE_AUTH_CONTEXT.get():
            return "AI-Agent Service"
        session = self._session_record()
        return str(session.get("name") or "Web Operator")

    def current_role(self) -> str:
        if SERVICE_AUTH_CONTEXT.get():
            return "Owner"
        session = self._session_record()
        return str(session.get("role") or "Reviewer")

    def ensure_role(self, allowed_roles: set[str], action: str) -> None:
        role = self._normalize_role(self.current_role())
        if role not in allowed_roles:
            raise PermissionError(f"Role `{role}` is not allowed to {action}.")

    def account_summary(self) -> dict[str, Any]:
        session = self._session_record()
        operator = self.metadata.fetch_one("operators", str(session.get("userId") or "")) or {
            "id": session.get("userId", ""),
            "name": session.get("name", "Guest Operator"),
            "role": session.get("role", "Reviewer"),
            "active": bool(session.get("loggedIn", False)),
            "lastLoginAt": session.get("lastUpdatedAt", ""),
        }
        owned_projects = [item for item in self.projects() if item.get("owner") == session.get("name")]
        pending_approvals = [
            item
            for item in self.approvals()
            if item.get("status") == "Waiting" and str(item.get("requestedBy") or "") != str(session.get("name") or "")
        ][:8]
        return {
            "account": {
                "userId": session.get("userId", ""),
                "name": session.get("name", ""),
                "role": self._normalize_role(str(session.get("role") or "Reviewer")),
                "loggedIn": bool(session.get("loggedIn", False)),
                "lastUpdatedAt": session.get("lastUpdatedAt", ""),
            },
            "operator": operator,
            "allowedRoles": list(ALLOWED_ROLES),
            "accounts": self.list_accounts(),
            "ownedProjects": owned_projects[:12],
            "pendingApprovals": pending_approvals,
            "recentAudit": self.audit()[:12],
        }

    def _brief_registry_records(self) -> list[dict[str, Any]]:
        db_records = self.metadata.fetch_scope("brief_registry")
        if db_records:
            return db_records
        records = read_json(self.brief_registry_file, [])
        if records and self.metadata.available:
            self.metadata.replace_scope("brief_registry", records)
        return records

    def _save_brief_registry(self, records: list[dict[str, Any]]) -> None:
        write_json(self.brief_registry_file, records)
        self.metadata.replace_scope("brief_registry", records)

    def _brief_status_history_records(self) -> list[dict[str, Any]]:
        db_records = self.metadata.fetch_scope("brief_status_history")
        if db_records:
            return db_records
        records = read_json(self.brief_status_history_file, [])
        if records and self.metadata.available:
            self.metadata.replace_scope("brief_status_history", records)
        return records

    def _record_brief_status_history(
        self,
        *,
        project_id: str,
        brief_name: str,
        target_version: str,
        status: str,
        actor: str,
        note: str = "",
    ) -> dict[str, Any]:
        records = self._brief_status_history_records()
        entry = {
            "id": f"brief-status-{uuid.uuid4().hex[:10]}",
            "projectId": project_id,
            "briefName": brief_name,
            "targetVersion": target_version,
            "status": status,
            "actor": actor,
            "note": note,
            "createdAt": now_iso(),
        }
        records.insert(0, entry)
        write_json(self.brief_status_history_file, records[:400])
        self.metadata.replace_scope("brief_status_history", records[:400], key_field="id")
        return entry

    def _approval_action_records(self) -> list[dict[str, Any]]:
        db_records = self.metadata.fetch_scope("approval_actions")
        if db_records:
            return db_records
        records = read_json(self.approval_actions_file, [])
        if records and self.metadata.available:
            self.metadata.replace_scope("approval_actions", records)
        return records

    def _record_approval_action(self, *, approval_id: str, decision: str, actor: str, note: str = "") -> dict[str, Any]:
        records = self._approval_action_records()
        entry = {
            "id": f"approval-action-{uuid.uuid4().hex[:10]}",
            "approvalId": approval_id,
            "decision": decision,
            "actor": actor,
            "note": note,
            "createdAt": now_iso(),
        }
        records.insert(0, entry)
        write_json(self.approval_actions_file, records[:400])
        self.metadata.replace_scope("approval_actions", records[:400], key_field="id")
        return entry

    def _brief_registry_entry(self, project_id: str, brief_name: str) -> dict[str, Any] | None:
        return next(
            (item for item in self._brief_registry_records() if item.get("projectId") == project_id and item.get("name") == brief_name),
            None,
        )

    def _active_version_for_project(self, project_id: str) -> str:
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            return ""
        manifest = read_json(project_dir / ".ai-agent" / "version_manifest.json", {})
        return str(manifest.get("active_version") or "")

    def _expected_next_brief_name(self, project_id: str) -> str:
        project_dir = self._project_dir_by_id(project_id)
        active_version = self._active_version_for_project(project_id)
        if active_version in {"", "v0"}:
            if project_dir is None:
                return "brief.md"
            baseline_brief = ensure_brief_dir(project_dir) / "brief.md"
            return "brief.v2.md" if baseline_brief.exists() else "brief.md"
        try:
            next_number = int(active_version.replace("v", "")) + 1
        except ValueError:
            next_number = 1
        return f"brief.v{next_number}.md"

    def _assert_brief_progression_allowed(self, project_id: str, brief_name: str) -> None:
        target_version = "v1" if brief_name == "brief.md" else f"v{''.join(char for char in Path(brief_name).stem if char.isdigit()) or '1'}"
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            raise KeyError(project_id)
        src_root = self.repo_root / "src"
        if str(src_root) not in sys.path:
            sys.path.insert(0, str(src_root))
        from ai_engineering_agents.project_versions import ProjectVersionStore

        store = ProjectVersionStore(project_dir)
        evaluation = store.evaluate_version_progression(target_version)
        if not evaluation.get("allowed", True):
            reason = str(evaluation.get("reason") or "").strip() or (
                f"Cannot create `{brief_name}` before the previous project version is complete and gap-free."
            )
            raise ValueError(reason)

    def _assert_editable_brief(self, project_id: str, brief_name: str) -> None:
        brief = self.project_brief(project_id, brief_name)
        if brief.get("status") != "draft":
            raise ValueError(f"Brief `{brief_name}` is `{brief['status']}` and can no longer be edited.")

    def _default_brief_status(self, project_id: str, brief_name: str, target_version: str) -> str:
        project_dir = self._project_dir_by_id(project_id)
        active_version = ""
        if project_dir is not None:
            manifest = read_json(project_dir / ".ai-agent" / "version_manifest.json", {})
            active_version = str(manifest.get("active_version") or "")
        if brief_name == "brief.md" and active_version in {"", "v0"}:
            return "published"
        if active_version == target_version:
            return "executed"
        if active_version.startswith("v"):
            try:
                active_number = int(active_version.replace("v", ""))
                target_number = int(target_version.replace("v", ""))
                if target_number < active_number:
                    return "superseded"
            except ValueError:
                pass
        return "draft"

    def _upsert_brief_registry_entry(self, project_id: str, brief_name: str, *, status: str, actor: str, target_version: str) -> dict[str, Any]:
        records = self._brief_registry_records()
        entry = next((item for item in records if item.get("projectId") == project_id and item.get("name") == brief_name), None)
        normalized_status = status if status in ALLOWED_BRIEF_STATUSES else "draft"
        previous_status = "" if entry is None else str(entry.get("status") or "")
        if entry is None:
            entry = {
                "id": f"{project_id}:{brief_name}",
                "projectId": project_id,
                "name": brief_name,
                "targetVersion": target_version,
                "status": normalized_status,
                "createdAt": now_iso(),
                "updatedAt": now_iso(),
                "updatedBy": actor,
                "publishedAt": now_iso() if normalized_status == "published" else "",
            }
            records.append(entry)
        else:
            entry["targetVersion"] = target_version
            entry["status"] = normalized_status
            entry["updatedAt"] = now_iso()
            entry["updatedBy"] = actor
            if normalized_status == "published":
                entry["publishedAt"] = now_iso()
        self._save_brief_registry(records)
        if previous_status != normalized_status:
            self._record_brief_status_history(
                project_id=project_id,
                brief_name=brief_name,
                target_version=target_version,
                status=normalized_status,
                actor=actor,
                note=f"{brief_name} moved to {normalized_status}.",
            )
        return entry

    def submit_brief_for_review(self, project_id: str, brief_name: str, actor: str) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Developer"}, "submit briefs for review")
        brief = self.project_brief(project_id, brief_name)
        if brief.get("status") != "draft":
            raise ValueError(f"Only draft briefs can be submitted for review. `{brief_name}` is `{brief['status']}`.")
        self._upsert_brief_registry_entry(
            project_id,
            brief_name,
            status="ready_for_review",
            actor=actor,
            target_version=str(brief["targetVersion"]),
        )
        self.record_approval(
            approval_type="publish_brief",
            title=f"{project_id}: {brief_name} review requested",
            reason="A reviewer should inspect the next brief before it becomes publishable.",
            policy="Owner/Admin/Reviewer",
            requested_by=actor,
            status="Waiting",
            project_id=project_id,
            brief_name=brief_name,
            target_version=str(brief["targetVersion"]),
            change_summary=f"Review {brief_name} before publishing {brief['targetVersion']} for {project_id}.",
            testing_status="Brief review pending before pipeline execution.",
        )
        self.record_audit(
            action="brief.submit_review",
            actor=actor,
            project_id=project_id,
            summary=f"Submitted {brief_name} for review.",
            details={"brief": brief_name},
        )
        self.record_notification(
            kind="brief.review_requested",
            title=f"{project_id}: {brief_name} ready for review",
            detail=f"{actor} submitted {brief_name} for review.",
            project_id=project_id,
            severity="warn",
        )
        self._sync_project_indexes(include_object_storage=False)
        return self.project_brief(project_id, brief_name)

    def publish_brief(self, project_id: str, brief_name: str, actor: str) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Reviewer"}, "publish briefs")
        brief = self.project_brief(project_id, brief_name)
        expected_name = self._expected_next_brief_name(project_id)
        if brief_name != expected_name:
            raise ValueError(f"Only the next brief in sequence can be published. Expected `{expected_name}`.")
        if brief.get("status") not in {"approved", "published"}:
            raise ValueError(f"Brief `{brief_name}` must be approved before publishing. Current status: `{brief.get('status')}`.")
        records = self._brief_registry_records()
        for item in records:
            if item.get("projectId") == project_id and item.get("status") == "published" and item.get("name") != brief_name:
                item["status"] = "superseded"
                item["updatedAt"] = now_iso()
                item["updatedBy"] = actor
        self._save_brief_registry(records)
        self._upsert_brief_registry_entry(
            project_id,
            brief_name,
            status="published",
            actor=actor,
            target_version=str(brief["targetVersion"]),
        )
        self.record_audit(
            action="brief.publish",
            actor=actor,
            project_id=project_id,
            summary=f"Published {brief_name}.",
            details={"brief": brief_name},
        )
        self.record_notification(
            kind="brief.published",
            title=f"{project_id}: {brief_name} published",
            detail=f"{actor} published {brief_name} and made it executable from the web.",
            project_id=project_id,
            severity="info",
        )
        self._sync_project_indexes(include_object_storage=False)
        return self.project_brief(project_id, brief_name)

    def _notification_records(self) -> list[dict[str, Any]]:
        db_records = self.metadata.fetch_scope("notifications")
        if db_records:
            return db_records
        records = read_json(self.notifications_file, [])
        if records and self.metadata.available:
            self.metadata.replace_scope("notifications", records)
        return records

    def record_notification(self, *, kind: str, title: str, detail: str, project_id: str = "", severity: str = "info") -> dict[str, Any]:
        records = self._notification_records()
        entry = {
            "id": f"notif-{uuid.uuid4().hex[:10]}",
            "kind": kind,
            "title": title,
            "detail": detail,
            "projectId": project_id,
            "severity": severity,
            "createdAt": now_iso(),
            "status": "unread",
        }
        records.insert(0, entry)
        write_json(self.notifications_file, records[:200])
        self.metadata.replace_scope("notifications", records[:200], key_field="id")
        self._invalidate_read_cache("dashboard", "workspace")
        return entry

    def notifications(self) -> list[dict[str, Any]]:
        return self._notification_records()[:30]

    def mark_brief_executed(self, project_id: str, brief_name: str, actor: str) -> None:
        brief = self.project_brief(project_id, brief_name)
        self._upsert_brief_registry_entry(
            project_id,
            brief_name,
            status="executed",
            actor=actor,
            target_version=str(brief["targetVersion"]),
        )
        self._sync_project_indexes(include_object_storage=False)
        self._invalidate_read_cache("projects", "dashboard", "workspace", "versions", "approvals")

    def _audit_records(self) -> list[dict[str, Any]]:
        db_records = self.metadata.fetch_scope("audit")
        if db_records:
            return db_records
        records = read_json(self.audit_file, [])
        if records:
            self._sync_audit(records)
            return records
        seed = [
            {
                "id": "audit-seed-1",
                "timestamp": now_iso(),
                "actor": "Runtime Core",
                "action": "version.promote",
                "projectId": "ai-agent-web",
                "summary": "Promoted the web dashboard baseline to the latest active version.",
            }
        ]
        write_json(self.audit_file, seed)
        self._sync_audit(seed)
        return seed

    def record_audit(self, *, action: str, actor: str, project_id: str = "", summary: str = "", details: dict[str, Any] | None = None) -> dict[str, Any]:
        records = self._audit_records()
        entry = {
            "id": f"audit-{uuid.uuid4().hex[:10]}",
            "timestamp": now_iso(),
            "actor": actor,
            "action": action,
            "projectId": project_id,
            "summary": summary or action.replace(".", " ").title(),
            "details": details or {},
        }
        records.insert(0, entry)
        write_json(self.audit_file, records[:400])
        self._sync_audit(records[:400])
        self._invalidate_read_cache("dashboard", "workspace", "projects")
        return entry

    def _project_records(self) -> list[dict[str, Any]]:
        results: list[dict[str, Any]] = []
        for project_dir in self._managed_project_dirs():
            project_id = self._project_identifier(project_dir)
            final_dir = project_dir / "final"
            readme = final_dir / "README.md"
            brief_md = primary_brief_path(project_dir)
            manifest = read_json(project_dir / ".ai-agent" / "version_manifest.json", {})
            meta = self._project_meta(project_dir)
            memory_dir = project_dir / ".ai-agent" / "memory"
            memory_signals = sorted(path.stem for path in memory_dir.glob("*.json"))
            relative = safe_relative(project_dir, self.repo_root)
            category_hint = project_dir.parts[-2] if len(project_dir.parts) >= 2 else "project"
            status = "Draft"
            active_version = str(manifest.get("active_version") or "v0")
            if active_version and active_version != "v0":
                status = "Build Verified" if project_id == "ai-agent-web" else "Stable"
            elif final_dir.exists():
                status = "Baseline Ready"
            briefs = self.project_briefs(project_id)
            latest_brief = briefs[0] if briefs else None
            readiness_state = "Draft intake"
            if bool(meta.get("discussionOnly", False)):
                readiness_state = "Discussion ready"
            elif active_version and active_version != "v0":
                readiness_state = "Versioned"
            elif latest_brief:
                latest_status = str(latest_brief.get("status") or "draft")
                readiness_state = {
                    "draft": "Draft intake",
                    "ready_for_review": "Waiting review",
                    "approved": "Ready to publish",
                    "published": "Ready to run",
                    "executed": "Versioned",
                    "superseded": "Superseded",
                }.get(latest_status, "Draft intake")
            summary = first_non_empty_line(readme, first_non_empty_line(brief_md, f"{project_id} project"))
            results.append(
                {
                    "id": project_id,
                    "slug": project_dir.name,
                    "path": relative,
                    "briefRoot": safe_relative(brief_dir(project_dir), self.repo_root),
                    "finalRoot": safe_relative(final_dir, self.repo_root),
                    "name": str(meta.get("name") or project_dir.name.replace("-", " ").title()),
                    "workspace": str(meta.get("workspace") or "Shared Delivery Workspace"),
                    "category": str(meta.get("category") or category_hint.replace("-", " ").title()),
                    "owner": str(meta.get("owner") or ("Runtime Core" if project_id == "ai-agent-web" else "Project Team")),
                    "reviewer": str(meta.get("reviewer") or "Reviewer"),
                    "status": status,
                    "readinessState": readiness_state,
                    "version": active_version,
                    "summary": summary,
                    "memorySignals": memory_signals[:4] or ["version_manifest"],
                    "artifactCount": len(self._artifact_records(project_dir=project_dir)),
                    "stackId": str(meta.get("stackId", "")),
                    "stackLabel": self._stack_label(str(meta.get("stackId", ""))),
                    "targetPlatform": str(meta.get("targetPlatform", "")),
                    "primaryGoal": str(meta.get("primaryGoal", "")),
                    "expectedArtifact": str(meta.get("expectedArtifact", "")),
                    "discussionOnly": bool(meta.get("discussionOnly", False)),
                    "pipelineRequired": not bool(meta.get("discussionOnly", False)),
                    "capabilities": [str(item) for item in meta.get("capabilities", []) if str(item).strip()],
                    "initialBriefSummary": str(meta.get("initialBriefSummary", "")),
                    "createdAt": str(meta.get("createdAt", "")),
                    "briefCount": len(briefs),
                }
            )
        return sorted(
            results,
            key=lambda item: (
                sort_timestamp(str(item.get("createdAt") or "")),
                parse_version_number(str(item.get("version") or "")),
                str(item.get("name") or ""),
            ),
            reverse=True,
        )

    def _project_intake_records(self, projects: list[dict[str, Any]] | None = None) -> list[dict[str, Any]]:
        project_rows = projects if projects is not None else self._project_records()
        return [
            {
                "projectId": str(project.get("id") or ""),
                "workspace": str(project.get("workspace") or ""),
                "slug": str(project.get("slug") or ""),
                "category": str(project.get("category") or ""),
                "stackId": str(project.get("stackId") or ""),
                "stackLabel": str(project.get("stackLabel") or ""),
                "targetPlatform": str(project.get("targetPlatform") or ""),
                "primaryGoal": str(project.get("primaryGoal") or ""),
                "expectedArtifact": str(project.get("expectedArtifact") or ""),
                "discussionOnly": bool(project.get("discussionOnly", False)),
                "pipelineRequired": bool(project.get("pipelineRequired", True)),
                "readinessState": str(project.get("readinessState") or ""),
                "initialBriefSummary": str(project.get("initialBriefSummary") or ""),
            }
            for project in project_rows
        ]

    def _project_capability_records(self, projects: list[dict[str, Any]] | None = None) -> list[dict[str, Any]]:
        project_rows = projects if projects is not None else self._project_records()
        records: list[dict[str, Any]] = []
        for project in project_rows:
            project_id = str(project.get("id") or "")
            for capability in [str(item) for item in project.get("capabilities", []) if str(item).strip()]:
                records.append(
                    {
                        "id": f"{project_id}:{slugify_name(capability)}",
                        "projectId": project_id,
                        "capability": capability,
                    }
                )
        return records

    def _project_member_records(self, projects: list[dict[str, Any]] | None = None) -> list[dict[str, Any]]:
        project_rows = projects if projects is not None else self._project_records()
        records: list[dict[str, Any]] = []
        for project in project_rows:
            project_id = str(project.get("id") or "")
            owner = str(project.get("owner") or "").strip()
            reviewer = str(project.get("reviewer") or "").strip()
            if owner:
                records.append(
                    {
                        "id": f"{project_id}:owner",
                        "projectId": project_id,
                        "memberName": owner,
                        "role": "Owner",
                        "relationship": "owner",
                    }
                )
            if reviewer:
                records.append(
                    {
                        "id": f"{project_id}:reviewer",
                        "projectId": project_id,
                        "memberName": reviewer,
                        "role": "Reviewer",
                        "relationship": "reviewer",
                    }
                )
        return records

    def _project_dir_by_id(self, project_id: str) -> Path | None:
        if self._project_dirs_cache is None:
            self._project_dirs_cache = {self._project_identifier(project_dir): project_dir for project_dir in self._managed_project_dirs()}
        return self._project_dirs_cache.get(project_id)

    def _version_records(self) -> list[dict[str, Any]]:
        records: list[dict[str, Any]] = []
        object_registry = {record["id"]: record for record in self._object_registry_records() if record.get("id")}
        for manifest_path in self._manifest_paths():
            project_dir = manifest_path.parent.parent
            manifest = read_json(manifest_path, {})
            meta = self._project_meta(project_dir)
            project_id = self._project_identifier(project_dir)
            project_name = str(meta.get("name") or project_dir.name.replace("-", " ").title())
            for version in manifest.get("versions", []):
                version_id = str(version.get("version_id", ""))
                snapshot_meta = object_registry.get(f"snapshot:{project_id}:{version_id}", {})
                records.append(
                    {
                        "projectId": project_id,
                        "version": version_id,
                        "project": project_name,
                        "source": version.get("source", ""),
                        "summary": version.get("summary", ""),
                        "state": "Active" if manifest.get("active_version") == version.get("version_id") else "Stable",
                        "completionStatus": version.get("completion_status", "completed"),
                        "createdAt": version.get("created_at", ""),
                        "snapshotObjectKey": snapshot_meta.get("objectKey", ""),
                        "snapshotObjectUri": snapshot_meta.get("objectUri", ""),
                        "snapshotArchiveObjectKey": object_registry.get(f"snapshot_archive:{project_id}:{version_id}", {}).get("objectKey", ""),
                        "snapshotArchiveObjectUri": object_registry.get(f"snapshot_archive:{project_id}:{version_id}", {}).get("objectUri", ""),
                        "storageStatus": "mirrored" if snapshot_meta else "pending",
                    }
                )
        return sorted(
            records,
            key=lambda item: (
                sort_timestamp(str(item.get("createdAt") or "")),
                parse_version_number(str(item.get("version") or "")),
                str(item.get("projectId") or ""),
            ),
            reverse=True,
        )

    def _test_result_records(self) -> list[dict[str, Any]]:
        records: list[dict[str, Any]] = []
        for run in self._run_records():
            run_id = str(run.get("id") or "")
            project_id = str(run.get("projectId") or "")
            if not run_id or not project_id:
                continue
            report_path = self.runs_root / run_id / "final_report.json"
            report = read_json(report_path, {})
            validation = report.get("build_validation", {})
            status = str(validation.get("status") or "")
            summary = str(validation.get("summary") or "")
            if not status and run.get("status") in {"Completed", "Failed", "Cancelled"}:
                status = str(run.get("status")).lower()
                summary = summary or f"Run finished with status {run.get('status')}."
            if not status:
                continue
            records.append(
                {
                    "id": f"test-result:{run_id}",
                    "projectId": project_id,
                    "runId": run_id,
                    "status": status,
                    "summary": summary,
                    "source": "build_validation" if validation else "run_status",
                    "checkedAt": str(report.get("updated_at") or run.get("completedAt") or run.get("createdAt") or ""),
                }
            )
        return records

    def _memory_cards(self) -> list[dict[str, Any]]:
        cards: list[dict[str, Any]] = []
        for project_dir in self._managed_project_dirs():
            memory_dir = project_dir / ".ai-agent" / "memory"
            if not memory_dir.exists():
                continue
            project_name = self._project_name(project_dir)
            project_id = self._project_identifier(project_dir)
            for item in sorted(memory_dir.glob("*.json")):
                cards.append(
                    {
                        "title": f"{project_name}: {item.stem.replace('_', ' ').title()}",
                        "scope": "Project",
                        "detail": f"Memory object sourced from {safe_relative(item, self.repo_root)}.",
                        "tags": [project_id, item.stem, "memory"],
                    }
                )
        return cards[:12]

    def _artifact_feed(self) -> list[str]:
        feed: set[str] = set()
        for project_dir in self._managed_project_dirs():
            final_dir = project_dir / "final"
            for candidate in [
                project_dir / "brief" / "brief.md",
                project_dir / "brief" / "brief.v1.md",
                project_dir / "brief" / "brief.v2.md",
                project_dir / "brief.md",
                project_dir / "brief.v1.md",
                project_dir / "brief.v2.md",
                final_dir / "README.md",
                final_dir / "package.json",
                final_dir / "pom.xml",
                project_dir / ".ai-agent" / "memory" / "project_manifest.json",
                project_dir / ".ai-agent" / "memory" / "feature_catalog.json",
                project_dir / ".ai-agent" / "memory" / "flow_map.json",
            ]:
                if candidate.exists():
                    feed.add(candidate.name)
        return sorted(feed)[:12]

    def _artifact_records(self, *, project_dir: Path | None = None) -> list[dict[str, Any]]:
        records: list[dict[str, Any]] = []
        object_registry = {record["id"]: record for record in self._object_registry_records() if record.get("id")}
        project_dirs = [project_dir] if project_dir is not None else self._managed_project_dirs()
        for current_project_dir in project_dirs:
            final_dir = current_project_dir / "final"
            candidates = [
                *iter_brief_paths(current_project_dir),
                final_dir / "README.md",
                final_dir / "package.json",
                final_dir / "pom.xml",
                final_dir / "start.sh",
                current_project_dir / ".ai-agent" / "version_manifest.json",
                *sorted((current_project_dir / ".ai-agent" / "memory").glob("*.json")),
            ]
            project_id = self._project_identifier(current_project_dir)
            project_name = self._project_name(current_project_dir)
            for candidate in candidates:
                if not candidate.exists() or not candidate.is_file():
                    continue
                kind = "artifact"
                if candidate.name.startswith("brief"):
                    kind = "brief"
                elif candidate.name == "version_manifest.json":
                    kind = "version"
                elif candidate.suffix == ".json" and ".ai-agent/memory" in candidate.as_posix():
                    kind = "memory"
                elif candidate.name in {"package.json", "pom.xml"}:
                    kind = "build"
                artifact_id = safe_relative(candidate, self.repo_root).replace("/", ":")
                storage_meta = object_registry.get(f"artifact:{safe_relative(candidate, self.repo_root)}", {})
                records.append(
                    {
                        "id": artifact_id,
                        "name": candidate.name,
                        "path": safe_relative(candidate, self.repo_root),
                        "projectId": project_id,
                        "project": project_name,
                        "kind": kind,
                        "source": (
                            "final"
                            if final_dir in candidate.parents
                            else ".ai-agent"
                            if ".ai-agent" in candidate.as_posix()
                            else "project"
                        ),
                        "objectKey": storage_meta.get("objectKey", ""),
                        "objectUri": storage_meta.get("objectUri", ""),
                        "storageStatus": "mirrored" if storage_meta else "pending",
                    }
                )
        return sorted(
            records,
            key=lambda item: (
                parse_version_number(str(item.get("path") or item.get("name") or "")),
                str(item.get("path") or item.get("name") or ""),
            ),
            reverse=True,
        )

    def analyze_project_intake(self, payload: ProjectIntakeAnalyzeRequest) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Developer", "Reviewer"}, "analyze project intake")
        brief = payload.master_brief.strip()
        if not brief:
            raise ValueError("Master brief is required before AI-Agent can analyze the project intake.")
        analysis = analyze_master_brief(payload.title, brief, payload.intent)
        analysis["intent"] = payload.intent.strip() or "delivery"
        analysis["masterBrief"] = brief
        return analysis

    def create_project(self, payload: ProjectCreateRequest) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Developer"}, "create projects")
        inferred = analyze_master_brief(payload.name, payload.master_brief or payload.initial_brief_summary or payload.summary, payload.intent)
        effective_name = payload.name.strip() or str(inferred["name"])
        slug = slugify_name(payload.slug or effective_name)
        project_dir = self.workspace_root / slug
        existing_meta = self._project_meta(project_dir) if project_dir.exists() else {}
        manifest_path = project_dir / ".ai-agent" / "version_manifest.json"
        manifest = read_json(manifest_path, {}) if manifest_path.exists() else {}
        existing_active_version = str(manifest.get("active_version") or "v0")
        existing_brief_names = [path.name for path in iter_brief_paths(project_dir)] if project_dir.exists() else []
        allow_reuse = (
            project_dir.exists()
            and existing_active_version in {"", "v0"}
            and set(existing_brief_names).issubset({"brief.md"})
        )
        if project_dir.exists() and not allow_reuse:
            raise ValueError(
                f"Project `{slug}` already exists. Continue the same project from Brief Studio instead of creating a new folder."
            )
        if allow_reuse:
            self._invalidate_project_cache()
            existing_project = self.project(slug)
            if existing_project and str(existing_project.get("readinessState") or "") not in {
                "Draft intake",
                "Discussion ready",
                "Waiting review",
                "Ready to publish",
            }:
                raise ValueError(
                    f"Project `{slug}` has already moved beyond intake. Continue it from Brief Studio instead of creating a new folder."
                )
        brief_path = ensure_brief_dir(project_dir) / "brief.md"
        final_dir = project_dir / "final"
        meta_path = project_dir / ".ai-agent" / "project_meta.json"
        memory_dir = project_dir / ".ai-agent" / "memory"
        selected_capabilities = [str(item).strip() for item in payload.capabilities if str(item).strip()] or [str(item) for item in inferred["capabilities"]]
        effective_stack = str(payload.stack_other or payload.stack_id).strip() or str(inferred["stackId"]) or "other"
        effective_category = payload.category.strip() or str(inferred["category"]) or "Other"
        requested_owner = payload.owner.strip()
        owner = self.current_actor() if not requested_owner or requested_owner in ALLOWED_ROLES else requested_owner
        reviewer = payload.reviewer.strip() or "Reviewer"
        effective_target_platform = payload.target_platform or str(inferred["targetPlatform"])
        effective_primary_goal = payload.primary_goal or str(inferred["primaryGoal"])
        effective_expected_artifact = payload.expected_artifact or str(inferred["expectedArtifact"])
        effective_discussion_only = payload.discussion_only or bool(inferred["discussionOnly"])
        effective_summary = payload.summary or str(inferred["summary"])
        effective_analysis_summary = payload.analysis_summary or str(inferred["analysisSummary"])
        effective_open_questions = payload.open_questions or [str(item) for item in inferred["openQuestions"]]
        effective_master_brief = payload.master_brief.strip()
        effective_requirements_analysis = dict(inferred.get("requirementsAnalysis") or {})
        capability_lines = (
            "".join(f"- {item}\n" for item in selected_capabilities)
            if selected_capabilities
            else "- define the initial project baseline\n- implement the first runnable version\n"
        )
        question_lines = "".join(f"- {item}\n" for item in effective_open_questions) if effective_open_questions else "- none\n"
        business_requirements = effective_requirements_analysis.get("businessRequirements", {})
        architecture_decisions = effective_requirements_analysis.get("architectureDecisions", {})
        output_artifacts = effective_requirements_analysis.get("outputArtifactsToGenerate", {})
        brief_content = (
            f"# {effective_name}\n\n"
            f"{effective_summary or 'New project created from the AI-Agent web control plane.'}\n\n"
            "## Master Brief\n"
            f"{effective_master_brief or payload.initial_brief_summary or 'Describe the requested product or consultation here.'}\n\n"
            "## AI-Agent Intake Analysis\n"
            f"{effective_analysis_summary}\n\n"
            "## Product Direction\n"
            f"- Intent: {payload.intent or 'delivery'}\n"
            f"- Target platform: {effective_target_platform}\n"
            f"- Primary goal: {effective_primary_goal}\n"
            f"- Expected artifact: {effective_expected_artifact or 'To be defined'}\n"
            f"- Delivery mode: {'Discussion only' if effective_discussion_only else 'Pipeline-backed'}\n"
            f"- Reviewer: {reviewer}\n\n"
            "## AI-Agent Capability Scope\n"
            f"{capability_lines}\n"
            "## Open Questions\n"
            f"{question_lines}\n"
            "## Business Requirements Snapshot\n"
            f"- Vision: {business_requirements.get('vision') or 'Clarify product vision.'}\n"
            f"- Scope: {', '.join(business_requirements.get('scope') or []) or 'Clarify delivery scope.'}\n"
            f"- Success metrics: {', '.join(business_requirements.get('successMetrics') or []) or 'Clarify delivery success metrics.'}\n\n"
            "## Architecture Decisions Snapshot\n"
            f"- Technology stack: {', '.join(architecture_decisions.get('technologyStack') or []) or effective_stack}\n"
            f"- Architectural style: {', '.join(architecture_decisions.get('architecturalStyle') or []) or 'To be clarified'}\n"
            f"- Design patterns: {', '.join(architecture_decisions.get('designPatterns') or []) or 'To be clarified'}\n\n"
            "## Planned Output Artifacts\n"
            + "".join(
                f"- {label}: {'Yes' if bool(enabled) else 'Optional / not required yet'}\n"
                for label, enabled in (
                    ("PRD", output_artifacts.get("prd")),
                    ("BRD", output_artifacts.get("brd")),
                    ("SRS", output_artifacts.get("srs")),
                    ("ERD", output_artifacts.get("erd")),
                    ("OpenAPI", output_artifacts.get("openApiSpecification")),
                    ("Wireframes", output_artifacts.get("wireframes")),
                    ("Architecture diagram", output_artifacts.get("architectureDiagram")),
                    ("Test plan", output_artifacts.get("testPlan")),
                    ("Deployment plan", output_artifacts.get("deploymentPlan")),
                )
            )
        )
        brief_path.parent.mkdir(parents=True, exist_ok=True)
        final_dir.mkdir(parents=True, exist_ok=True)
        memory_dir.mkdir(parents=True, exist_ok=True)
        brief_path.write_text(brief_content, encoding="utf-8")
        (final_dir / "README.md").write_text(
            f"# {effective_name}\n\nProject scaffold created. Run `brief/brief.md` to promote the first final implementation.\n",
            encoding="utf-8",
        )
        meta = {
            "projectId": slug,
            "name": effective_name,
            "workspace": payload.workspace.strip() or str(existing_meta.get("workspace") or "Shared Delivery Workspace"),
            "category": effective_category,
            "stackId": effective_stack,
            "summary": effective_summary or payload.initial_brief_summary,
            "capabilities": selected_capabilities,
            "owner": owner,
            "reviewer": reviewer,
            "targetPlatform": effective_target_platform,
            "primaryGoal": effective_primary_goal,
            "expectedArtifact": effective_expected_artifact,
            "discussionOnly": effective_discussion_only,
            "initialBriefSummary": effective_master_brief or payload.initial_brief_summary,
            "analysisSummary": effective_analysis_summary,
            "requirementsAnalysis": effective_requirements_analysis,
            "intent": payload.intent or "delivery",
            "openQuestions": effective_open_questions,
            "createdAt": str(existing_meta.get("createdAt") or now_iso()),
        }
        write_json(meta_path, meta)
        write_json(
            memory_dir / "project_manifest.json",
            {
                "project": effective_name,
                "intent": payload.intent or "delivery",
                "stack_id": effective_stack,
                "status": "draft",
                "capabilities": selected_capabilities,
                "target_platform": effective_target_platform,
                "primary_goal": effective_primary_goal,
                "expected_artifact": effective_expected_artifact,
                "discussion_only": effective_discussion_only,
                "analysis_summary": effective_analysis_summary,
                "requirements_analysis": effective_requirements_analysis,
                "open_questions": effective_open_questions,
            },
        )
        write_json(memory_dir / "feature_catalog.json", {"features": []})
        write_json(memory_dir / "flow_map.json", {"flows": []})
        write_json(memory_dir / "change_log.json", [])
        src_root = self.repo_root / "src"
        if str(src_root) not in sys.path:
            sys.path.insert(0, str(src_root))
        from ai_engineering_agents.project_versions import ProjectVersionStore

        store = ProjectVersionStore(project_dir)
        store.save_manifest(store.load_manifest())
        self._invalidate_project_cache()
        self._upsert_project_catalog_entry(project_dir, category=effective_category, stack_id=effective_stack)
        self._upsert_catalog_entries(
            category=effective_category,
            stack_id=effective_stack,
            stack_label=payload.stack_other if payload.stack_other else "",
        )
        self._upsert_brief_registry_entry(slug, "brief.md", status="draft", actor=self.current_actor(), target_version="v1")
        self.record_audit(
            action="project.intake_refresh" if allow_reuse else "project.create",
            actor=self.current_actor(),
            project_id=slug,
            summary=(
                f"Refreshed intake for project {effective_name}."
                if allow_reuse
                else f"Created project {effective_name}."
            ),
            details={
                "stackId": effective_stack,
                "category": effective_category,
                "capabilities": ", ".join(selected_capabilities),
                "workspace": payload.workspace.strip() or "Shared Delivery Workspace",
                "targetPlatform": effective_target_platform,
                "primaryGoal": effective_primary_goal,
                "intent": payload.intent or "delivery",
            },
        )
        self.record_notification(
            kind="project.intake_refreshed" if allow_reuse else "project.created",
            title=f"{effective_name} {'updated' if allow_reuse else 'created'}",
            detail=(
                f"{self.current_actor()} refreshed the intake for project {effective_name}."
                if allow_reuse
                else f"{self.current_actor()} created project {effective_name}."
            ),
            project_id=slug,
        )
        self._sync_project_indexes(include_object_storage=False)
        return self.project(slug) or {
            "id": slug,
            "name": effective_name,
            "category": effective_category,
            "status": "Draft",
            "version": "v0",
            "summary": effective_summary,
        }

    def _refresh_project_intake_from_brief(self, project_id: str, brief_content: str, *, actor: str) -> dict[str, Any]:
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            raise KeyError(project_id)
        meta_path = project_dir / ".ai-agent" / "project_meta.json"
        memory_manifest_path = project_dir / ".ai-agent" / "memory" / "project_manifest.json"
        meta = self._project_meta(project_dir)
        current_intent = str(meta.get("intent") or "delivery")
        inferred_intent = infer_project_intent(current_intent, brief_content)
        analysis = analyze_master_brief(str(meta.get("name") or project_id), brief_content, inferred_intent)

        previous_discussion_only = bool(meta.get("discussionOnly", False))
        next_discussion_only = bool(analysis.get("discussionOnly", False))
        meta.update(
            {
                "category": str(analysis.get("category") or meta.get("category") or "Other"),
                "stackId": str(analysis.get("stackId") or meta.get("stackId") or "other"),
                "summary": str(analysis.get("summary") or meta.get("summary") or ""),
                "targetPlatform": str(analysis.get("targetPlatform") or meta.get("targetPlatform") or ""),
                "primaryGoal": str(analysis.get("primaryGoal") or meta.get("primaryGoal") or ""),
                "expectedArtifact": str(analysis.get("expectedArtifact") or meta.get("expectedArtifact") or ""),
                "discussionOnly": next_discussion_only,
                "analysisSummary": str(analysis.get("analysisSummary") or meta.get("analysisSummary") or ""),
                "requirementsAnalysis": dict(analysis.get("requirementsAnalysis") or meta.get("requirementsAnalysis") or {}),
                "intent": inferred_intent,
                "openQuestions": [str(item) for item in analysis.get("openQuestions", []) if str(item).strip()],
                "capabilities": [str(item) for item in analysis.get("capabilities", []) if str(item).strip()],
            }
        )
        write_json(meta_path, meta)
        write_json(
            memory_manifest_path,
            {
                "project": str(meta.get("name") or project_id),
                "intent": inferred_intent,
                "stack_id": str(meta.get("stackId") or "other"),
                "status": "draft",
                "capabilities": [str(item) for item in meta.get("capabilities", []) if str(item).strip()],
                "target_platform": str(meta.get("targetPlatform") or ""),
                "primary_goal": str(meta.get("primaryGoal") or ""),
                "expected_artifact": str(meta.get("expectedArtifact") or ""),
                "discussion_only": next_discussion_only,
                "analysis_summary": str(meta.get("analysisSummary") or ""),
                "requirements_analysis": dict(meta.get("requirementsAnalysis") or {}),
                "open_questions": [str(item) for item in meta.get("openQuestions", []) if str(item).strip()],
            },
        )
        if previous_discussion_only != next_discussion_only:
            self.record_audit(
                action="project.intent_shift",
                actor=actor,
                project_id=project_id,
                summary=(
                    f"Moved {project_id} from discussion-first to delivery mode."
                    if previous_discussion_only and not next_discussion_only
                    else f"Moved {project_id} into discussion-first mode."
                ),
                details={
                    "fromDiscussionOnly": previous_discussion_only,
                    "toDiscussionOnly": next_discussion_only,
                    "targetPlatform": str(meta.get("targetPlatform") or ""),
                    "stackId": str(meta.get("stackId") or ""),
                },
            )
            self.record_notification(
                kind="project.intent_shifted",
                title=f"{project_id}: project direction updated",
                detail=(
                    f"{actor} moved the same project into delivery mode."
                    if previous_discussion_only and not next_discussion_only
                    else f"{actor} shifted the same project into discussion-first mode."
                ),
                project_id=project_id,
                severity="info",
            )
        return analysis

    def _import_ai_agent_core_modules(self) -> dict[str, Any]:
        src_root = self.repo_root / "src"
        if str(src_root) not in sys.path:
            sys.path.insert(0, str(src_root))
        from ai_engineering_agents.factory import StackCatalog
        from ai_engineering_agents.project_intelligence import ProjectIntelligenceEngine
        from ai_engineering_agents.project_knowledge import ProjectKnowledgeStore
        from ai_engineering_agents.project_versions import ProjectVersionStore

        return {
            "ProjectKnowledgeStore": ProjectKnowledgeStore,
            "ProjectIntelligenceEngine": ProjectIntelligenceEngine,
            "ProjectVersionStore": ProjectVersionStore,
            "StackCatalog": StackCatalog,
        }

    @staticmethod
    def _infer_registered_project_stack_id(project_dir: Path) -> str:
        inference_checks = [
            ("web-nextjs", [project_dir / "app" / "page.tsx", project_dir / "package.json"]),
            ("web-react-vite", [project_dir / "src" / "main.tsx", project_dir / "package.json"]),
            ("backend-fastapi", [project_dir / "app" / "main.py", project_dir / "requirements.txt"]),
            ("backend-spring-boot", [project_dir / "pom.xml", project_dir / "src" / "main"]),
            ("android-kotlin-compose", [project_dir / "app" / "src" / "main" / "AndroidManifest.xml", project_dir / "settings.gradle.kts"]),
            ("flutter-mobile", [project_dir / "pubspec.yaml", project_dir / "lib"]),
        ]
        for stack_id, required_paths in inference_checks:
            if all(path.exists() for path in required_paths):
                return stack_id
        if (project_dir / "app" / "layout.tsx").exists() and (project_dir / "package.json").exists():
            return "web-nextjs"
        return ""

    @staticmethod
    def _registered_project_root(project_dir: Path) -> Path:
        final_dir = project_dir / "final"
        final_signals = (
            final_dir / "pom.xml",
            final_dir / "package.json",
            final_dir / "build.gradle.kts",
            final_dir / "requirements.txt",
        )
        if final_dir.exists() and any(path.exists() for path in final_signals):
            return final_dir
        return project_dir

    @staticmethod
    def _registered_project_contract(project_root: Path) -> dict[str, Any]:
        required_files: list[str] = []
        for relative in (
            "pom.xml",
            "package.json",
            "requirements.txt",
            "pyproject.toml",
            "build.gradle",
            "build.gradle.kts",
            "settings.gradle.kts",
            "docker-compose.yml",
            "Dockerfile",
            "app/src/main/AndroidManifest.xml",
            "src/main",
        ):
            candidate = project_root / relative
            if candidate.exists():
                required_files.append(relative)
        return {"required_files": required_files[:12]}

    def _core_service_request(self, path: str, payload: dict[str, Any]) -> dict[str, Any]:
        if not self.core_service_url:
            raise RuntimeError("AI_AGENT_CORE service URL is not configured.")
        request = urllib.request.Request(
            f"{self.core_service_url.rstrip('/')}{path}",
            data=json.dumps(payload).encode("utf-8"),
            headers={"content-type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=300) as response:
                return json.loads(response.read().decode("utf-8", errors="replace"))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            raise ValueError(f"AI_AGENT_CORE service returned {exc.code}: {body}") from exc
        except urllib.error.URLError as exc:
            raise RuntimeError(f"Unable to reach AI_AGENT_CORE service at {self.core_service_url}: {exc}") from exc

    def _existing_project_service_payload(
        self,
        *,
        project_dir: Path,
        name: str = "",
        stack_id: str = "",
        summary: str = "",
        actor: str = "",
        persist_memory: bool = False,
        source: str = "control_plane",
    ) -> dict[str, Any]:
        return {
            "project_dir": safe_relative(project_dir, self.repo_root),
            "name": name,
            "stack_id": stack_id,
            "summary": summary,
            "actor": actor,
            "source": source,
            "persist_memory": persist_memory,
        }

    def _analyze_existing_project_local(
        self,
        *,
        project_dir: Path,
        name: str = "",
        stack_id: str = "",
        summary: str = "",
        actor: str = "",
        persist_memory: bool = False,
        source: str = "control_plane",
    ) -> dict[str, Any]:
        core_modules = self._import_ai_agent_core_modules()
        brief_path = primary_brief_path(project_dir)
        inferred_stack_id = self._infer_registered_project_stack_id(project_dir)
        effective_stack_id = (stack_id or inferred_stack_id or "").strip()
        stack_catalog = core_modules["StackCatalog"](self.repo_root / "config" / "stack_catalog.json")
        stack_definition = stack_catalog.find_by_stack_id(effective_stack_id) if effective_stack_id else None
        final_project_root = self._registered_project_root(project_dir)
        problem_statement = summary or first_non_empty_line(brief_path, name or project_dir.name)
        if stack_definition is not None:
            project_profile = asdict(stack_catalog.build_project_profile(problem_statement, stack_definition))
        else:
            project_profile = {
                "domain": "other",
                "platform": "other",
                "stack_id": effective_stack_id or "other",
                "scale": "small",
                "architecture_style": "monolith",
                "template_id": effective_stack_id or "other",
                "stack": [effective_stack_id] if effective_stack_id else [],
                "required_modules": [],
                "build_commands": [],
                "run_commands": [],
                "startup_command": "",
                "readiness_level": "",
                "validation_mode": "",
                "summary": problem_statement,
            }
        project_contract = self._registered_project_contract(final_project_root)
        intelligence = core_modules["ProjectIntelligenceEngine"]().analyze(final_project_root)
        store = core_modules["ProjectKnowledgeStore"](project_dir)
        snapshot = store.bootstrap_existing_project_snapshot(
            project_profile=project_profile,
            problem_statement=problem_statement,
            problem_file=str(brief_path),
            final_project_root=str(final_project_root),
            project_contract=project_contract,
            actor=actor,
            source=source,
            intelligence=intelligence,
            external_service_mode=bool(stack_definition and stack_definition.platform in {"web", "android", "desktop"}),
            persist=persist_memory,
        )
        return {
            "status": "ok",
            "projectDir": str(project_dir),
            "finalProjectRoot": str(final_project_root),
            "briefPath": str(brief_path),
            "effectiveStackId": effective_stack_id or str(project_profile.get("stack_id", "")),
            "projectProfile": project_profile,
            "intelligence": intelligence,
            "snapshotSummary": {
                "projectName": snapshot.project_manifest.get("project_name", ""),
                "stackId": snapshot.project_manifest.get("stack_id", ""),
                "platform": snapshot.project_manifest.get("platform", ""),
                "domain": snapshot.project_manifest.get("domain", ""),
                "features": list(snapshot.feature_catalog.get("features", [])[:20]),
                "flowNames": [str(item.get("name", "")) for item in snapshot.flow_map.get("flows", [])[:20] if item.get("name")],
                "entrypoints": list(snapshot.architecture_map.get("entrypoints", [])[:20]),
                "contracts": [str(item.get("name", "")) for item in snapshot.api_contracts.get("contracts", [])[:20] if item.get("name")],
                "languages": list(snapshot.project_manifest.get("languages", [])),
                "frameworkHints": list(snapshot.engineering_guidance.get("framework_hints", [])[:12]),
                "documentationTopics": list(snapshot.engineering_guidance.get("documentation_topics", [])[:12]),
                "nextChecks": list(snapshot.engineering_guidance.get("next_checks", [])[:12]),
                "hotspots": list((snapshot.project_manifest.get("project_intelligence", {}) or {}).get("hotspots", [])[:8]),
                "driftRisks": list(((snapshot.project_manifest.get("project_intelligence", {}) or {}).get("drift", {}) or {}).get("drift_risks", [])[:8]),
                "blastRadius": list((snapshot.project_manifest.get("project_intelligence", {}) or {}).get("blast_radius", [])[:8]),
            },
            "context": store.build_context(max_chars=6000),
            "persisted": persist_memory,
        }

    def _existing_project_analysis(
        self,
        *,
        project_dir: Path,
        name: str = "",
        stack_id: str = "",
        summary: str = "",
        actor: str = "",
        persist_memory: bool = False,
        source: str = "control_plane",
    ) -> dict[str, Any]:
        if self.core_service_url:
            return self._core_service_request(
                "/api/projects/refresh-memory" if persist_memory else "/api/projects/analyze-existing",
                self._existing_project_service_payload(
                    project_dir=project_dir,
                    name=name,
                    stack_id=stack_id,
                    summary=summary,
                    actor=actor,
                    persist_memory=persist_memory,
                    source=source,
                ),
            )
        return self._analyze_existing_project_local(
            project_dir=project_dir,
            name=name,
            stack_id=stack_id,
            summary=summary,
            actor=actor,
            persist_memory=persist_memory,
            source=source,
        )

    def register_project(self, payload: ProjectRegisterRequest) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Developer"}, "register projects")
        project_dir = Path(payload.project_dir)
        if not project_dir.is_absolute():
            project_dir = (self.repo_root / payload.project_dir).resolve()
        if not project_dir.exists() or not project_dir.is_dir():
            raise ValueError(f"Project path `{project_dir}` does not exist.")
        meta_path = project_dir / ".ai-agent" / "project_meta.json"
        memory_dir = project_dir / ".ai-agent" / "memory"
        final_dir = project_dir / "final"
        brief_path = primary_brief_path(project_dir)
        memory_dir.mkdir(parents=True, exist_ok=True)
        if not brief_path.exists():
            brief_path = ensure_brief_dir(project_dir) / "brief.md"
            brief_path.write_text(
                f"# {payload.name or project_dir.name}\n\nImported project registered from the AI-Agent web control plane.\n",
                encoding="utf-8",
            )
        if not final_dir.exists():
            final_dir.mkdir(parents=True, exist_ok=True)
            (final_dir / "README.md").write_text(
                f"# {payload.name or project_dir.name}\n\nImported project registered from the web control plane.\n",
                encoding="utf-8",
            )
        existing_meta = read_json(meta_path, {})
        analysis = self._existing_project_analysis(
            project_dir=project_dir,
            name=payload.name or str(existing_meta.get("name") or project_dir.name.replace("-", " ").title()),
            stack_id=payload.stack_id or str(existing_meta.get("stackId") or ""),
            summary=payload.summary or str(existing_meta.get("summary") or first_non_empty_line(brief_path, project_dir.name)),
            actor=self.current_actor(),
            persist_memory=True,
            source="web_control_plane_registration",
        )
        project_profile = dict(analysis.get("projectProfile") or {})
        effective_stack_id = str(analysis.get("effectiveStackId") or project_profile.get("stack_id") or payload.stack_id or existing_meta.get("stackId") or "")
        meta = {
            "projectId": existing_meta.get("projectId") or project_dir.name,
            "name": payload.name or existing_meta.get("name") or project_dir.name.replace("-", " ").title(),
            "workspace": existing_meta.get("workspace") or "Shared Delivery Workspace",
            "category": payload.category or existing_meta.get("category") or "Registered Project",
            "stackId": effective_stack_id,
            "summary": payload.summary or existing_meta.get("summary") or first_non_empty_line(brief_path, project_dir.name),
            "owner": existing_meta.get("owner") or self.current_actor(),
            "targetPlatform": existing_meta.get("targetPlatform") or str(project_profile.get("platform", "")),
            "primaryGoal": existing_meta.get("primaryGoal") or "Register existing project",
            "expectedArtifact": existing_meta.get("expectedArtifact") or "",
            "discussionOnly": bool(existing_meta.get("discussionOnly", False)),
            "createdAt": existing_meta.get("createdAt") or now_iso(),
        }
        write_json(meta_path, meta)
        core_modules = self._import_ai_agent_core_modules()
        store = core_modules["ProjectVersionStore"](project_dir)
        store.save_manifest(store.load_manifest())
        project_id = str(meta["projectId"])
        self._invalidate_project_cache()
        self._upsert_project_catalog_entry(project_dir, category=meta["category"], stack_id=meta["stackId"])
        self._upsert_brief_registry_entry(project_id, brief_path.name, status="draft", actor=self.current_actor(), target_version="v1")
        self.record_audit(
            action="project.register",
            actor=self.current_actor(),
            project_id=project_id,
            summary=f"Registered existing project {project_id}.",
            details={"path": safe_relative(project_dir, self.repo_root)},
        )
        self.record_notification(
            kind="project.registered",
            title=f"{project_id} registered",
            detail=f"{self.current_actor()} registered an existing project into the workspace.",
            project_id=project_id,
        )
        self._sync_project_indexes(include_object_storage=False)
        return self.project(project_id) or {
            "id": project_id,
            "name": meta["name"],
            "category": meta["category"],
            "status": "Draft",
            "version": "v0",
            "summary": meta["summary"],
        }

    def project_briefs(self, project_id: str) -> list[dict[str, Any]]:
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            return []
        briefs: list[dict[str, Any]] = []
        for path in iter_brief_paths(project_dir):
            content = path.read_text(encoding="utf-8")
            target_version = "v1" if path.name == "brief.md" else f"v{''.join(char for char in path.stem if char.isdigit()) or '1'}"
            registry = self._brief_registry_entry(project_id, path.name)
            briefs.append(
                {
                    "name": path.name,
                    "path": safe_relative(path, self.repo_root),
                    "targetVersion": target_version,
                    "status": str(registry.get("status") if registry else self._default_brief_status(project_id, path.name, target_version)),
                    "updatedAt": datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).isoformat(),
                    "excerpt": excerpt_text(first_non_empty_line(path, path.name), 140),
                    "content": content,
                    "updatedBy": str(registry.get("updatedBy", "")) if registry else "",
                }
            )
        return sorted(
            briefs,
            key=lambda item: (
                parse_brief_sequence(str(item.get("name") or "")),
                sort_timestamp(str(item.get("updatedAt") or "")),
            ),
            reverse=True,
        )

    def project_brief(self, project_id: str, brief_name: str) -> dict[str, Any]:
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            raise KeyError(project_id)
        path = resolve_brief_path(project_dir, brief_name)
        if not path.exists() or not path.is_file():
            raise ValueError(f"Unknown brief: {brief_name}")
        content = path.read_text(encoding="utf-8")
        target_version = "v1" if path.name == "brief.md" else f"v{''.join(char for char in path.stem if char.isdigit()) or '1'}"
        registry = self._brief_registry_entry(project_id, path.name)
        return {
            "name": path.name,
            "path": safe_relative(path, self.repo_root),
            "targetVersion": target_version,
            "status": str(registry.get("status") if registry else self._default_brief_status(project_id, path.name, target_version)),
            "updatedAt": datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).isoformat(),
            "excerpt": excerpt_text(first_non_empty_line(path, path.name), 140),
            "content": content,
            "updatedBy": str(registry.get("updatedBy", "")) if registry else "",
        }

    def create_brief(self, project_id: str, payload: BriefCreateRequest) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Developer"}, "create briefs")
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            raise KeyError(project_id)
        expected_name = self._expected_next_brief_name(project_id)
        if payload.name != expected_name:
            raise ValueError(f"Next brief for `{project_id}` must be `{expected_name}`, not `{payload.name}`.")
        self._assert_brief_progression_allowed(project_id, payload.name)
        target = ensure_brief_dir(project_dir) / payload.name
        if target.exists():
            raise ValueError(f"Brief `{payload.name}` already exists.")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(payload.content, encoding="utf-8")
        self._refresh_project_intake_from_brief(project_id, payload.content, actor=self.current_actor())
        target_version = "v1" if payload.name == "brief.md" else f"v{''.join(char for char in Path(payload.name).stem if char.isdigit()) or '1'}"
        self._upsert_brief_registry_entry(project_id, payload.name, status="draft", actor=self.current_actor(), target_version=target_version)
        self.record_audit(
            action="brief.create",
            actor=self.current_actor(),
            project_id=project_id,
            summary=f"Created {payload.name}.",
            details={"brief": payload.name},
        )
        self.record_notification(
            kind="brief.created",
            title=f"{project_id}: {payload.name} created",
            detail=f"{self.current_actor()} created a new draft brief.",
            project_id=project_id,
        )
        self._sync_project_indexes(include_object_storage=False)
        return self.project_brief(project_id, payload.name)

    def update_brief(self, project_id: str, brief_name: str, content: str) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Developer"}, "update briefs")
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            raise KeyError(project_id)
        self._assert_editable_brief(project_id, brief_name)
        target = resolve_brief_path(project_dir, brief_name)
        if not target.exists():
            raise ValueError(f"Unknown brief: {brief_name}")
        target.write_text(content, encoding="utf-8")
        self._refresh_project_intake_from_brief(project_id, content, actor=self.current_actor())
        target_version = "v1" if brief_name == "brief.md" else f"v{''.join(char for char in Path(brief_name).stem if char.isdigit()) or '1'}"
        self._upsert_brief_registry_entry(project_id, brief_name, status="draft", actor=self.current_actor(), target_version=target_version)
        self.record_audit(
            action="brief.update",
            actor=self.current_actor(),
            project_id=project_id,
            summary=f"Updated {brief_name}.",
            details={"brief": brief_name},
        )
        self.record_notification(
            kind="brief.updated",
            title=f"{project_id}: {brief_name} updated",
            detail=f"{self.current_actor()} updated the brief and reset it to draft.",
            project_id=project_id,
        )
        self._sync_project_indexes(include_object_storage=False)
        return self.project_brief(project_id, brief_name)

    def brief_diff(self, project_id: str, from_brief: str, to_brief: str) -> dict[str, Any]:
        first = self.project_brief(project_id, from_brief)
        second = self.project_brief(project_id, to_brief)
        first_lines = first["content"].splitlines()
        second_lines = second["content"].splitlines()
        diff_lines = list(
            difflib.unified_diff(
                first_lines,
                second_lines,
                fromfile=from_brief,
                tofile=to_brief,
                lineterm="",
            )
        )
        additions = sum(1 for line in diff_lines if line.startswith("+") and not line.startswith("+++"))
        removals = sum(1 for line in diff_lines if line.startswith("-") and not line.startswith("---"))
        return {
            "from": from_brief,
            "to": to_brief,
            "summary": {
                "additions": additions,
                "removals": removals,
                "changed": additions + removals,
            },
            "diff": diff_lines,
        }

    def audit(self, project_id: str | None = None) -> list[dict[str, Any]]:
        records = self._audit_records()
        if not project_id:
            return records[:100]
        return [record for record in records if record.get("projectId") == project_id][:100]

    def workspace(self) -> dict[str, Any]:
        return self._cached_read("workspace", self._workspace_payload, ttl_seconds=10)

    def _workspace_payload(self) -> dict[str, Any]:
        projects = self.projects()
        runs = self.runs()
        approvals = self.approvals()
        audit = self.audit()
        self._sync_project_indexes(include_object_storage=False)
        actors = []
        seen = set()
        session = self._session_record()
        for actor_name, role in [(str(session.get("name") or "Guest Operator"), str(session.get("role") or "Reviewer"))]:
            if actor_name not in seen:
                actors.append({"name": actor_name, "role": role, "presence": "Active"})
                seen.add(actor_name)
        for entry in audit:
            actor_name = str(entry.get("actor") or "").strip()
            if actor_name and actor_name not in seen:
                actors.append({"name": actor_name, "role": "Operator", "presence": "Recent"})
                seen.add(actor_name)
        queue = {
            "queued": sum(1 for item in runs if item.get("status") == "Queued"),
            "running": sum(1 for item in runs if item.get("status") == "Running"),
            "completed": sum(1 for item in runs if item.get("status") == "Completed"),
            "failed": sum(1 for item in runs if item.get("status") == "Failed"),
        }
        return {
            "workspace": {
                "id": "core-runtime",
                "name": "Engineering Factory / Core Runtime",
                "projectCount": len(projects),
                "runCount": len(runs),
                "approvalCount": len(approvals),
                "queue": queue,
            },
            "members": actors[:12],
            "projects": projects[:12],
            "policies": [
                "Brief version progression is enforced in the core ai-agent runtime.",
                "Deployment remains manual and approval-aware.",
                "Docker execution is allowed but not forced for every run.",
            ],
            "timeline": self.runtime_timeline(),
            "syncStatus": self.sync_posture(),
            "platformHealth": self.health_summary(),
        }

    def _approval_records(self) -> list[dict[str, Any]]:
        db_records = self.metadata.fetch_scope("approvals")
        if db_records:
            return [self._normalize_approval_record(item) for item in db_records]
        persisted = read_json(self.approvals_file, [])
        if persisted:
            self._sync_approvals(persisted)
            return [self._normalize_approval_record(item) for item in persisted]
        seed = [
            {
                "id": "approval-ai-agent-web",
                "approvalType": "promote_version",
                "title": "AI-Agent Web v17 review",
                "reason": "Final UI review before the next brief is promoted.",
                "policy": "Reviewer + Owner",
                "requestedBy": "Product Studio",
                "projectId": "ai-agent-web",
                "briefName": "brief.v17.md",
                "targetVersion": "v17",
                "changeSummary": "Promotion review for the active web platform baseline.",
                "testingStatus": "Build, API, E2E, and Docker smoke verified.",
                "status": "Waiting",
            },
        ]
        write_json(self.approvals_file, seed)
        self._sync_approvals(seed)
        return [self._normalize_approval_record(item) for item in seed]

    def _normalize_approval_record(self, approval: dict[str, Any]) -> dict[str, Any]:
        normalized = dict(approval)
        if str(normalized.get("id") or "") != "approval-ai-agent-web":
            return normalized
        project = self.project("ai-agent-web")
        active_version = str((project or {}).get("version") or "v17")
        brief_name = "brief.md" if active_version == "v1" else f"brief.{active_version}.md"
        normalized["approvalType"] = "promote_version"
        normalized["projectId"] = "ai-agent-web"
        normalized["title"] = f"AI-Agent Web {active_version} review"
        normalized["briefName"] = brief_name
        normalized["targetVersion"] = active_version
        normalized["changeSummary"] = "Promotion review for the active web platform baseline."
        return normalized

    def _approval_review_checklist(self, approval_type: str) -> list[str]:
        if approval_type == "publish_brief":
            return [
                "Confirm the brief version is sequential and matches the next project version.",
                "Read the brief delta and verify it reflects the intended scope.",
                "Check whether the brief should move from review into publishable state.",
            ]
        if approval_type == "run_pipeline":
            return [
                "Check the selected brief is already published.",
                "Confirm the requested runner mode matches the environment expectation.",
                "Review testing status before allowing the execution trail to continue.",
            ]
        if approval_type == "restore_version":
            return [
                "Confirm the target version is a previously promoted snapshot.",
                "Check why rollback is needed and what final state will be replaced.",
                "Verify the restored snapshot still has valid testing evidence.",
            ]
        if approval_type == "promote_version":
            return [
                "Review testing evidence for the candidate project version.",
                "Confirm the active version should move forward.",
                "Ensure artifacts and snapshots are mirrored before promotion.",
            ]
        return ["Review the requested governance action before confirming it."]

    def _enrich_approval(self, approval: dict[str, Any]) -> dict[str, Any]:
        enriched = dict(approval)
        project_id = str(enriched.get("projectId") or "")
        brief_name = str(enriched.get("briefName") or "")
        project = self.project(project_id) if project_id else None
        brief = None
        if project_id and brief_name:
            try:
                brief = self.project_brief(project_id, brief_name)
            except Exception:
                brief = None
        related_version = None
        target_version = str(enriched.get("targetVersion") or "")
        if project_id and target_version:
            related_version = next(
                (item for item in self.versions() if item.get("projectId") == project_id and item.get("version") == target_version),
                None,
            )
        enriched["projectName"] = project.get("name") if project else project_id or "Workspace"
        enriched["projectSummary"] = project.get("summary") if project else ""
        enriched["projectPath"] = project.get("path") if project else ""
        enriched["briefRoot"] = project.get("briefRoot") if project else ""
        enriched["activeProjectVersion"] = project.get("version") if project else ""
        enriched["relatedArtifacts"] = [
            {
                "id": item.get("id", ""),
                "name": item.get("name", ""),
                "path": item.get("path", ""),
                "kind": item.get("kind", ""),
            }
            for item in self.artifacts(project_id)[:6]
        ] if project_id else []
        enriched["briefStatus"] = brief.get("status") if brief else ""
        enriched["briefExcerpt"] = brief.get("excerpt") if brief else ""
        enriched["briefPath"] = brief.get("path") if brief else ""
        enriched["briefContent"] = "" if brief is None else str(brief.get("content") or "")[:8000]
        enriched["briefDiff"] = None
        if project_id and brief_name:
            previous_name = previous_brief_name(brief_name)
            if previous_name:
                try:
                    enriched["briefDiff"] = self.brief_diff(project_id, previous_name, brief_name)
                except Exception:
                    enriched["briefDiff"] = None
        enriched["versionState"] = related_version.get("state") if related_version else ""
        enriched["versionSummary"] = related_version.get("summary") if related_version else ""
        enriched["reviewChecklist"] = self._approval_review_checklist(str(enriched.get("approvalType") or ""))
        return enriched

    def approval_detail(self, approval_id: str) -> dict[str, Any]:
        approval = next((item for item in self._approval_records() if item.get("id") == approval_id), None)
        if approval is None:
            raise KeyError(approval_id)
        enriched = self._enrich_approval(approval)
        actions = [
            item
            for item in self._approval_action_records()
            if item.get("approvalId") == approval_id
        ][:12]
        return {
            "approval": enriched,
            "actions": actions,
        }

    def record_approval(
        self,
        *,
        approval_type: str,
        title: str,
        reason: str,
        policy: str,
        requested_by: str,
        status: str,
        project_id: str = "",
        brief_name: str = "",
        target_version: str = "",
        change_summary: str = "",
        testing_status: str = "",
    ) -> dict[str, Any]:
        approvals = self._approval_records()
        normalized_type = approval_type if approval_type in ALLOWED_APPROVAL_TYPES else "publish_brief"
        normalized_status = status.title()
        if normalized_status not in ALLOWED_APPROVAL_STATUSES:
            normalized_status = "Waiting"
        entry = {
            "id": f"approval-{uuid.uuid4().hex[:10]}",
            "approvalType": normalized_type,
            "title": title,
            "reason": reason,
            "policy": policy,
            "requestedBy": requested_by,
            "projectId": project_id,
            "briefName": brief_name,
            "targetVersion": target_version,
            "changeSummary": change_summary,
            "testingStatus": testing_status,
            "status": normalized_status,
        }
        approvals.insert(0, entry)
        write_json(self.approvals_file, approvals[:200])
        self._sync_approvals(approvals[:200])
        return self._enrich_approval(entry)

    def _run_records(self) -> list[dict[str, Any]]:
        results: list[dict[str, Any]] = []
        if self.runs_root.exists():
            for session_path in sorted(self.runs_root.glob("*/session_state.json")):
                session = read_json(session_path, {})
                inferred_project_id = self._project_id_from_location(str(session.get("problem_file", ""))) or self._project_id_from_location(str(session.get("project_root", "")))
                if not inferred_project_id:
                    continue
                run_id = str(session.get("project_id") or session_path.parent.name)
                workflow = "feature_generation"
                final_report = session_path.parent / "final_report.json"
                report = read_json(final_report, {})
                active = report.get("active_workflows") or []
                if active:
                    workflow = str(active[0])
                results.append(
                    {
                        "id": run_id,
                        "name": str(session.get("display_name") or run_id).replace("-", " ").title(),
                        "workflow": workflow,
                        "phase": str(session.get("current_phase") or "initializing").replace("_", " ").title(),
                        "risk": "High" if session.get("status") == "needs_attention" else "Medium",
                        "status": str(session.get("status") or "unknown").replace("_", " ").title(),
                        "startedAt": human_time(str(session.get("started_at", ""))),
                        "owner": "Runtime Core",
                        "projectId": inferred_project_id,
                    }
                )
        for path in sorted(self.runs_dir.glob("*.json")):
            record = read_json(path, {})
            project_id = self._project_id_from_location(str(record.get("projectDir", ""))) or str(record.get("projectId", "")).strip()
            if not project_id or self._project_dir_by_id(project_id) is None:
                continue
            record["projectId"] = project_id
            results.append(record)
        deduped: dict[str, dict[str, Any]] = {item["id"]: item for item in results if item.get("id")}
        normalized = sorted(deduped.values(), key=lambda item: item.get("startedAt", ""), reverse=True)
        self._sync_runs(normalized)
        return normalized

    def dashboard(self) -> dict[str, Any]:
        return self._cached_read("dashboard", self._dashboard_payload, ttl_seconds=10)

    def _dashboard_payload(self) -> dict[str, Any]:
        projects = self._project_records()
        runs = self._run_records()
        approvals = self._approval_records()
        memory_cards = self._memory_cards()
        versions = self._version_records()
        self._sync_project_indexes(include_object_storage=False, include_memory_index=False)
        return {
            "heroStats": [
                {
                    "label": "Active Workspaces",
                    "value": "1",
                    "detail": "Single workspace seed with multi-user control-plane direction.",
                },
                {
                    "label": "Tracked Projects",
                    "value": str(len(projects)),
                    "detail": "Projects discovered from version manifests and final baselines.",
                },
                {
                    "label": "Workflow Runs",
                    "value": str(len(runs)),
                    "detail": "Historical and control-plane initiated executions.",
                },
                {
                    "label": "Approval Gates",
                    "value": str(len(approvals)),
                    "detail": "Approval records visible to web operators.",
                },
            ],
            "projects": projects,
            "runs": runs[:12],
            "approvals": approvals,
            "memoryCards": memory_cards,
            "versions": versions,
            "artifactFeed": self._artifact_feed(),
            "timeline": self.runtime_timeline(),
            "searchScopes": [
                "Symbol search",
                "Workflow history",
                "Architecture decisions",
                "Semantic project memory",
            ],
            "runtimeSummary": self.runtime_summary(),
            "syncStatus": self.sync_posture(),
            "platformHealth": self.health_summary(),
            "notifications": self.notifications(),
        }

    def projects(self) -> list[dict[str, Any]]:
        return self._cached_read("projects", self._project_records, ttl_seconds=20)

    def project(self, project_id: str) -> dict[str, Any] | None:
        return next((item for item in self._project_records() if item["id"] == project_id), None)

    def project_context(self, project_id: str) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Developer", "Reviewer"}, "inspect project context")
        project_dir = self._project_dir_by_id(project_id)
        project = self.project(project_id)
        if project_dir is None or project is None:
            raise KeyError(project_id)
        return self._existing_project_analysis(
            project_dir=project_dir,
            name=str(project.get("name") or ""),
            stack_id=str(project.get("stackId") or ""),
            summary=str(project.get("summary") or ""),
            actor=self.current_actor(),
            persist_memory=False,
            source="web_control_plane_context",
        )

    def project_change_summary(self, project_id: str) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Developer", "Reviewer"}, "inspect project changes")
        project_dir = self._project_dir_by_id(project_id)
        project = self.project(project_id)
        if project_dir is None or project is None:
            raise KeyError(project_id)
        if self.core_service_url:
            return self._core_service_request(
                "/api/projects/detect-changes",
                self._existing_project_service_payload(
                    project_dir=project_dir,
                    name=str(project.get("name") or ""),
                    stack_id=str(project.get("stackId") or ""),
                    summary=str(project.get("summary") or ""),
                    actor=self.current_actor(),
                    persist_memory=False,
                    source="web_control_plane_change_summary",
                ),
            )
        modules = self._import_ai_agent_core_modules()
        final_project_root = self._registered_project_root(project_dir)
        store = modules["ProjectKnowledgeStore"](project_dir)
        snapshot = store.load_snapshot()
        change_set = store.detect_source_changes(str(final_project_root))
        impacted_flows: list[str] = []
        impacted_entrypoints: list[str] = []
        impacted_contracts: list[str] = []
        changed_files = {str(item) for item in change_set.get("changed_files", []) if str(item).strip()}
        for entrypoint in snapshot.architecture_map.get("entrypoints", []):
            if str(entrypoint) in changed_files:
                impacted_entrypoints.append(str(entrypoint))
        for flow in snapshot.flow_map.get("flows", []):
            related = {
                str(item).split(":", 1)[0]
                for item in list(flow.get("entrypoints", [])) + list(flow.get("tests", [])) + list(flow.get("domain_functions", []))
                if str(item).strip()
            }
            if related.intersection(changed_files):
                impacted_flows.append(str(flow.get("name", "")))
        if any(path.endswith((".yaml", ".yml", ".json")) for path in changed_files):
            impacted_contracts = [str(item.get("name", "")) for item in snapshot.api_contracts.get("contracts", []) if item.get("name")][:20]
        return {
            "status": "ok",
            "projectDir": str(project_dir),
            "finalProjectRoot": str(final_project_root),
            "hasChanges": bool(change_set.get("has_changes", False)),
            "changeSet": change_set,
            "impactAnalysis": {
                "changedFileCount": len(changed_files),
                "changedFiles": sorted(changed_files)[:40],
                "impactedFlows": sorted({item for item in impacted_flows if item})[:20],
                "impactedEntrypoints": sorted({item for item in impacted_entrypoints if item})[:20],
                "impactedContracts": sorted({item for item in impacted_contracts if item})[:20],
            },
        }

    def refresh_project_memory(self, project_id: str) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Developer"}, "refresh project memory")
        project_dir = self._project_dir_by_id(project_id)
        project = self.project(project_id)
        if project_dir is None or project is None:
            raise KeyError(project_id)
        analysis = self._existing_project_analysis(
            project_dir=project_dir,
            name=str(project.get("name") or ""),
            stack_id=str(project.get("stackId") or ""),
            summary=str(project.get("summary") or ""),
            actor=self.current_actor(),
            persist_memory=True,
            source="web_control_plane_refresh",
        )
        self.record_audit(
            action="project.memory_refresh",
            actor=self.current_actor(),
            project_id=project_id,
            summary=f"Refreshed project memory for {project_id}.",
            details={"coreServiceUrl": self.core_service_url},
        )
        self.record_notification(
            kind="project.memory_refreshed",
            title=f"{project_id}: memory refreshed",
            detail=f"{self.current_actor()} refreshed the project knowledge snapshot.",
            project_id=project_id,
            severity="info",
        )
        self._invalidate_project_cache()
        self._sync_project_indexes(include_object_storage=False)
        return analysis

    def auto_refresh_project_memory(self, project_id: str) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Developer"}, "auto refresh project memory")
        project_dir = self._project_dir_by_id(project_id)
        project = self.project(project_id)
        if project_dir is None or project is None:
            raise KeyError(project_id)
        if self.core_service_url:
            result = self._core_service_request(
                "/api/projects/auto-refresh",
                self._existing_project_service_payload(
                    project_dir=project_dir,
                    name=str(project.get("name") or ""),
                    stack_id=str(project.get("stackId") or ""),
                    summary=str(project.get("summary") or ""),
                    actor=self.current_actor(),
                    persist_memory=True,
                    source="web_control_plane_auto_refresh",
                ),
            )
        else:
            result = self.project_change_summary(project_id)
            if result.get("hasChanges"):
                result["refreshed"] = self.refresh_project_memory(project_id)
        if result.get("hasChanges"):
            self.record_audit(
                action="project.auto_refresh",
                actor=self.current_actor(),
                project_id=project_id,
                summary=f"Auto-refreshed project memory for {project_id}.",
                details={"coreServiceUrl": self.core_service_url},
            )
            self.record_notification(
                kind="project.auto_refreshed",
                title=f"{project_id}: auto refresh completed",
                detail=f"{self.current_actor()} detected changes and refreshed project memory.",
                project_id=project_id,
                severity="info",
            )
        return result

    def _project_test_results(self, project_id: str, run_ids: set[str] | None = None) -> list[dict[str, Any]]:
        records = [item for item in self.metadata.fetch_scope("test_results") if item.get("projectId") == project_id]
        if run_ids is not None:
            records = [item for item in records if str(item.get("runId") or "") in run_ids]
        return records

    def _artifact_download_url(self, artifact_id: str) -> str:
        return f"/api/artifacts/{artifact_id}/download"

    def _detect_backend_ports(self, compose_path: Path) -> list[str]:
        if not compose_path.exists():
            return []
        matches = re.findall(r'["\']?(\d+:\d+)["\']?', compose_path.read_text(encoding="utf-8"))
        ordered: list[str] = []
        for item in matches:
            if item not in ordered:
                ordered.append(item)
        return ordered[:10]

    def project_delivery_evidence(self, project_id: str) -> list[dict[str, Any]]:
        project = self.project(project_id)
        project_dir = self._project_dir_by_id(project_id)
        if project is None or project_dir is None:
            raise KeyError(project_id)
        final_dir = project_dir / "final"
        category = str(project.get("category") or "").lower()
        stack_id = str(project.get("stackId") or "")
        evidence: list[dict[str, Any]] = []

        def append(item: dict[str, Any]) -> None:
            evidence.append({"projectId": project_id, **item})

        if stack_id == "web-nextjs" or "web" in category:
            append(
                {
                    "id": f"{project_id}:web-url",
                    "kind": "runtime-url",
                    "title": "Web runtime URL",
                    "status": "available" if project_id == "ai-agent-web" else "expected",
                    "summary": "Docker-backed review URL for the web surface." if project_id == "ai-agent-web" else "No live URL is attached to this project yet.",
                    "url": "http://localhost:3000" if project_id == "ai-agent-web" else "",
                    "path": "",
                    "ports": ["3000"] if project_id == "ai-agent-web" else [],
                    "downloadUrl": "",
                }
            )
            compose_file = final_dir / "docker-compose.yml"
            append(
                {
                    "id": f"{project_id}:compose",
                    "kind": "docker-compose",
                    "title": "Docker stack definition",
                    "status": "available" if compose_file.exists() else "missing",
                    "summary": "Container review path for this web project.",
                    "url": "",
                    "path": safe_relative(compose_file, self.repo_root) if compose_file.exists() else "",
                    "ports": ["3000", "8081", "9000", "9001"] if compose_file.exists() else [],
                    "downloadUrl": "",
                }
            )

        if stack_id == "backend-fastapi" or "backend" in category:
            compose_file = final_dir / "docker-compose.yml"
            append(
                {
                    "id": f"{project_id}:backend-runtime",
                    "kind": "service-runtime",
                    "title": "Backend runtime stack",
                    "status": "available" if compose_file.exists() else "missing",
                    "summary": "Docker compose runtime for backend services and supporting infrastructure.",
                    "url": "http://localhost:8080" if compose_file.exists() else "",
                    "path": safe_relative(compose_file, self.repo_root) if compose_file.exists() else "",
                    "ports": self._detect_backend_ports(compose_file),
                    "downloadUrl": "",
                }
            )

        if stack_id == "android-kotlin-compose" or "android" in category:
            apk_files = sorted(final_dir.glob("**/*.apk"))
            if apk_files:
                for apk_path in apk_files[:4]:
                    artifact_id = safe_relative(apk_path, self.repo_root).replace("/", ":")
                    append(
                        {
                            "id": f"{project_id}:{artifact_id}",
                            "kind": "apk",
                            "title": apk_path.name,
                            "status": "available",
                            "summary": "APK build output is available for download.",
                            "url": "",
                            "path": safe_relative(apk_path, self.repo_root),
                            "ports": [],
                            "downloadUrl": self._artifact_download_url(artifact_id),
                        }
                    )
            else:
                append(
                    {
                        "id": f"{project_id}:apk-missing",
                        "kind": "apk",
                        "title": "APK output",
                        "status": "missing",
                        "summary": "No APK build artifact is attached to this Android project yet.",
                        "url": "",
                        "path": "",
                        "ports": [],
                        "downloadUrl": "",
                    }
                )

        if stack_id == "kotlin-cli" or "cli" in category or str(project.get("discussionOnly", False)).lower() == "true":
            start_script = final_dir / "start.sh"
            append(
                {
                    "id": f"{project_id}:cli-bundle",
                    "kind": "run-bundle",
                    "title": "CLI run bundle",
                    "status": "available" if start_script.exists() else "expected",
                    "summary": "Use the bundled start script to execute the promoted CLI output." if start_script.exists() else "No runnable bundle is attached yet.",
                    "url": "",
                    "path": safe_relative(start_script, self.repo_root) if start_script.exists() else "",
                    "ports": [],
                    "downloadUrl": self._artifact_download_url(safe_relative(start_script, self.repo_root).replace("/", ":")) if start_script.exists() else "",
                }
            )

        if not evidence:
            append(
                {
                    "id": f"{project_id}:discussion",
                    "kind": "discussion",
                    "title": "Discussion-only surface",
                    "status": "expected",
                    "summary": "This project currently carries consultation or planning context without runtime delivery evidence.",
                    "url": "",
                    "path": "",
                    "ports": [],
                    "downloadUrl": "",
                }
            )
        return evidence

    def project_structure(self, project_id: str) -> dict[str, Any]:
        project = self.project(project_id)
        project_dir = self._project_dir_by_id(project_id)
        if project is None or project_dir is None:
            raise KeyError(project_id)
        final_dir = project_dir / "final"
        if not final_dir.exists():
            return {"projectId": project_id, "root": "", "tree": []}

        def walk(directory: Path, depth: int = 0) -> list[dict[str, Any]]:
            if depth > 4:
                return []
            entries: list[dict[str, Any]] = []
            for child in sorted(directory.iterdir(), key=lambda item: (item.is_file(), item.name.lower()))[:40]:
                if child.name in {".next", "node_modules", "test-results", ".DS_Store"}:
                    continue
                rel = safe_relative(child, final_dir)
                if child.is_dir():
                    entries.append(
                        {
                            "name": child.name,
                            "path": rel,
                            "type": "directory",
                            "children": walk(child, depth + 1),
                        }
                    )
                else:
                    entries.append({"name": child.name, "path": rel, "type": "file"})
            return entries

        return {
            "projectId": project_id,
            "root": safe_relative(final_dir, self.repo_root),
            "tree": walk(final_dir),
        }

    def project_file_preview(self, project_id: str, relative_path: str) -> dict[str, Any]:
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            raise KeyError(project_id)
        final_dir = (project_dir / "final").resolve()
        target = (final_dir / relative_path).resolve()
        if final_dir not in target.parents and target != final_dir:
            raise ValueError("File path is outside the project final root.")
        if not target.exists() or not target.is_file():
            raise KeyError(relative_path)
        try:
            content = target.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            content = "[binary or unsupported preview]"
        return {
            "projectId": project_id,
            "path": safe_relative(target, self.repo_root),
            "relativePath": safe_relative(target, final_dir),
            "content": content[:20000],
            "size": target.stat().st_size,
        }

    def runs(self) -> list[dict[str, Any]]:
        return self._cached_read("runs", self._run_records, ttl_seconds=10)

    def run(self, run_id: str) -> dict[str, Any] | None:
        return next((item for item in self._run_records() if item["id"] == run_id), None)

    def run_detail(self, run_id: str) -> dict[str, Any] | None:
        run_record = self.run(run_id)
        if not run_record:
            return None
        project_id = str(run_record.get("projectId") or self._project_id_from_location(str(run_record.get("projectDir") or "")) or "")
        report_path = self.runs_root / run_id / "final_report.json"
        report = read_json(report_path, {})
        generated_artifacts = [str(item) for item in report.get("generated_artifacts", [])]
        artifacts = [
            {
                "id": f"{run_id}:{path}",
                "name": Path(path).name,
                "path": path,
                "projectId": Path(run_record.get("projectDir", "")).name or "runtime",
                "project": Path(run_record.get("projectDir", "")).name.replace("-", " ").title() or "Runtime",
                "kind": "run-output",
                "source": "run",
            }
            for path in generated_artifacts[:20]
        ]
        if not artifacts and run_record.get("projectDir"):
            artifacts = self.artifacts(Path(run_record["projectDir"]).name)[:12]
        timeline = report.get("event_stream", {}).get("recent_events", [])
        normalized_timeline = [
            {
                "time": human_time(str(item.get("timestamp", ""))),
                "event": str(item.get("event_type", "") or item.get("phase", "runtime")),
            }
            for item in timeline[:12]
        ]
        if not normalized_timeline:
            normalized_timeline = [
                {"time": run_record.get("startedAt", "--:--"), "event": f"Run entered {run_record.get('phase', 'Execution')}"},
                {
                    "time": human_time(str(run_record.get("completedAt", ""))) if run_record.get("completedAt") else "--:--",
                    "event": f"Run status is {run_record.get('status', 'Unknown')}",
                },
            ]
        build_validation = report.get("build_validation", {})
        test_results = self._project_test_results(project_id, {run_id}) if project_id else []
        delivery_evidence = self.project_delivery_evidence(project_id) if project_id else []
        return {
            "run": run_record,
            "logTail": self.log_tail(run_id),
            "artifacts": artifacts,
            "timeline": normalized_timeline,
            "validation": {
                "status": str(build_validation.get("status", "unknown")),
                "summary": str(build_validation.get("summary", "No validation report is available for this run yet.")),
                "gaps": [str(item) for item in build_validation.get("verification_gaps", [])],
            },
            "testing": {
                "status": "passed" if test_results and all(str(item.get("status", "")).lower() == "passed" for item in test_results) else ("missing" if not test_results else "mixed"),
                "records": test_results,
            },
            "deliveryEvidence": delivery_evidence,
        }

    def approvals(self) -> list[dict[str, Any]]:
        return self._cached_read("approvals", lambda: [self._enrich_approval(item) for item in self._approval_records()], ttl_seconds=10)

    def artifacts(self, project_id: str | None = None) -> list[dict[str, Any]]:
        project_dir = self._project_dir_by_id(project_id) if project_id else None
        scope = f"artifacts:{project_id or 'all'}"
        return self._cached_read(scope, lambda: self._artifact_records(project_dir=project_dir), ttl_seconds=15)

    def artifact_download_path(self, artifact_id: str) -> Path:
        detail = self.artifact_detail(artifact_id)
        artifact = detail["artifact"]
        object_key = str(artifact.get("objectKey") or "")
        if object_key:
            local = self.object_store.local_path(object_key)
            if local is not None:
                return local
        path = Path(str(artifact["path"]))
        if not path.is_absolute():
            path = (self.repo_root / str(artifact["path"])).resolve()
        if not path.exists() or not path.is_file():
            raise KeyError(artifact_id)
        return path

    def artifact_detail(self, artifact_id: str) -> dict[str, Any]:
        for artifact in self.artifacts():
            if artifact["id"] != artifact_id:
                continue
            path = Path(artifact["path"])
            if not path.is_absolute():
                path = (self.repo_root / artifact["path"]).resolve()
            preview = ""
            if path.exists() and path.is_file():
                try:
                    preview = path.read_text(encoding="utf-8")[:8000]
                except UnicodeDecodeError:
                    preview = "[binary or unsupported preview]"
            return {
                "artifact": artifact,
                "preview": preview,
                "size": path.stat().st_size if path.exists() and path.is_file() else 0,
                "downloadUrl": f"/api/artifacts/{artifact_id}/download",
                "storage": {
                    "objectKey": artifact.get("objectKey", ""),
                    "objectUri": artifact.get("objectUri", ""),
                    "status": artifact.get("storageStatus", "pending"),
                },
            }
        raise KeyError(artifact_id)

    def set_approval(self, approval_id: str, decision: str, actor: str) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin", "Reviewer"}, "update approvals")
        approvals = self._approval_records()
        for item in approvals:
            if item["id"] == approval_id:
                normalized_status = decision.title()
                if normalized_status not in ALLOWED_APPROVAL_STATUSES:
                    raise ValueError(f"Unsupported approval decision `{decision}`.")
                item["status"] = normalized_status
                item["requestedBy"] = actor
                if item.get("approvalType") == "publish_brief" and item.get("projectId") and item.get("briefName"):
                    project_id = str(item.get("projectId"))
                    brief_name = str(item.get("briefName"))
                    target_version = str(item.get("targetVersion") or self.project_brief(project_id, brief_name).get("targetVersion", "v1"))
                    next_status = "approved" if decision == "approved" else "draft"
                    self._upsert_brief_registry_entry(
                        project_id,
                        brief_name,
                        status=next_status,
                        actor=actor,
                        target_version=target_version,
                    )
                write_json(self.approvals_file, approvals)
                self._sync_approvals(approvals)
                self._record_approval_action(
                    approval_id=approval_id,
                    decision=decision,
                    actor=actor,
                    note=f"{actor} marked approval as {normalized_status}.",
                )
                self.record_audit(
                    action="approval.update",
                    actor=actor,
                    summary=f"{decision.title()} approval {approval_id}.",
                    details={"approvalId": approval_id, "decision": decision},
                )
                self.record_notification(
                    kind="approval.updated",
                    title=f"Approval {normalized_status}",
                    detail=f"{actor} marked {approval_id} as {decision}.",
                    severity="warn" if decision == "rejected" else "info",
                )
                return self._enrich_approval(item)
        raise KeyError(approval_id)

    def memory(self) -> list[dict[str, Any]]:
        return self._memory_cards()

    def memory_search(self, query: str, limit: int = 8) -> list[dict[str, Any]]:
        if not query.strip():
            return []
        return self.metadata.search_memory_index(query, limit)

    def versions(self) -> list[dict[str, Any]]:
        def build() -> list[dict[str, Any]]:
            versions = self._version_records()
            version_rows = [{**item, "id": f"{item.get('projectId', 'project')}:{item.get('version', 'version')}"} for item in versions]
            self.metadata.replace_scope("versions", version_rows)
            return versions

        return self._cached_read("versions", build, ttl_seconds=20)

    def _version_manifest_entry(self, project_id: str, version: str) -> tuple[Path, dict[str, Any], dict[str, Any]]:
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            raise KeyError(project_id)
        src_root = self.repo_root / "src"
        if str(src_root) not in sys.path:
            sys.path.insert(0, str(src_root))
        from ai_engineering_agents.project_versions import ProjectVersionStore

        store = ProjectVersionStore(project_dir)
        manifest = store.load_manifest()
        entry = next((item for item in manifest.get("versions", []) if str(item.get("version_id", "")) == version), None)
        if entry is None:
            raise KeyError(version)
        return project_dir, manifest, entry

    def _version_gate_status(self, project_id: str, version: str, *, manifest_entry: dict[str, Any] | None = None) -> dict[str, Any]:
        project_dir, manifest, entry = self._version_manifest_entry(project_id, version) if manifest_entry is None else (
            self._project_dir_by_id(project_id),
            read_json((self._project_dir_by_id(project_id) or Path(".")) / ".ai-agent" / "version_manifest.json", {}),
            manifest_entry,
        )
        if project_dir is None:
            raise KeyError(project_id)
        brief_name = Path(str(entry.get("brief_source") or entry.get("source") or "")).name
        brief = None
        if brief_name:
            try:
                brief = self.project_brief(project_id, brief_name)
            except Exception:
                brief = None
        approvals = [
            item for item in self.approvals()
            if item.get("projectId") == project_id and item.get("targetVersion") == version
        ]
        runs = [
            item for item in self.runs()
            if item.get("projectId") == project_id and (
                str(item.get("problemFile") or "").endswith(f"/{brief_name}") or str(item.get("briefName") or "") == brief_name
            )
        ]
        test_results = [
            item for item in self.metadata.fetch_scope("test_results")
            if item.get("projectId") == project_id and any(str(item.get("runId") or "") == str(run.get("id") or "") for run in runs)
        ]
        brief_ok = brief is not None and str(brief.get("status") or "") in {"published", "executed", "superseded"}
        approval_ok = any(item.get("approvalType") == "promote_version" and item.get("status") == "Approved" for item in approvals)
        run_ok = bool(runs)
        testing_ok = bool(test_results)
        checks = [
            {
                "id": "brief_status",
                "label": "Brief status",
                "passed": brief_ok,
                "detail": f"{brief_name or 'Unknown brief'} is {brief.get('status') if brief else 'missing'}",
            },
            {
                "id": "approval",
                "label": "Promotion approval",
                "passed": approval_ok,
                "detail": "Approved promote_version record exists for this project version." if approval_ok else "No approved promote_version record exists yet.",
            },
            {
                "id": "run_evidence",
                "label": "Run evidence",
                "passed": run_ok,
                "detail": f"{len(runs)} related run(s) found." if run_ok else "No related run evidence is attached yet.",
            },
            {
                "id": "testing",
                "label": "Testing status",
                "passed": testing_ok,
                "detail": f"{len(test_results)} testing record(s) found." if testing_ok else "No testing result is attached yet.",
            },
        ]
        return {
            "projectId": project_id,
            "version": version,
            "briefName": brief_name,
            "briefStatus": "" if brief is None else brief.get("status", ""),
            "approvalsRequired": True,
            "promotable": all(item["passed"] for item in checks),
            "checks": checks,
            "runCount": len(runs),
            "testResultCount": len(test_results),
        }

    def version_detail(self, project_id: str, version: str) -> dict[str, Any]:
        project_dir, manifest, entry = self._version_manifest_entry(project_id, version)
        version_row = next((item for item in self.versions() if item.get("projectId") == project_id and item.get("version") == version), None)
        if version_row is None:
            raise KeyError(version)
        project = self.project(project_id)
        brief_name = Path(str(entry.get("brief_source") or entry.get("source") or "")).name
        brief = None if not brief_name else self.project_brief(project_id, brief_name)
        approvals = [
            item for item in self.approvals()
            if item.get("projectId") == project_id and item.get("targetVersion") == version
        ]
        runs = [
            item for item in self.runs()
            if item.get("projectId") == project_id and (
                str(item.get("problemFile") or "").endswith(f"/{brief_name}") or str(item.get("briefName") or "") == brief_name
            )
        ]
        run_ids = {str(item.get("id") or "") for item in runs}
        test_results = [
            item for item in self.metadata.fetch_scope("test_results")
            if item.get("projectId") == project_id and str(item.get("runId") or "") in run_ids
        ]
        artifacts = [
            item for item in self.artifacts(project_id)
            if item.get("source") in {"final", ".ai-agent"} or str(item.get("name") or "") == brief_name
        ][:20]
        approval_actions = [
            item for item in self._approval_action_records()
            if any(str(item.get("approvalId") or "") == str(approval.get("id") or "") for approval in approvals)
        ][:20]
        gate = self._version_gate_status(project_id, version, manifest_entry=entry)
        return {
            "project": project,
            "version": version_row,
            "manifestEntry": entry,
            "brief": brief,
            "approvals": approvals,
            "approvalActions": approval_actions,
            "runs": runs,
            "artifacts": artifacts,
            "testResults": test_results,
            "promotionGate": gate,
            "downloadUrl": f"/api/versions/{project_id}/{version}/download",
            "manifestActiveVersion": manifest.get("active_version", ""),
            "projectId": project_id,
            "deliveryEvidence": self.project_delivery_evidence(project_id),
        }

    def version_download_path(self, project_id: str, version: str) -> Path:
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            raise KeyError(version)
        version_record = next((item for item in self.versions() if item.get("projectId") == project_id and item.get("version") == version), None)
        if version_record is None:
            raise KeyError(version)
        archive_key = str(version_record.get("snapshotArchiveObjectKey") or "")
        if archive_key:
            local = self.object_store.local_path(archive_key)
            if local is not None:
                return local
        manifest = read_json(project_dir / ".ai-agent" / "version_manifest.json", {})
        manifest_entry = next((item for item in manifest.get("versions", []) if str(item.get("version_id") or "") == version), None)
        snapshot_rel = "" if manifest_entry is None else str(manifest_entry.get("snapshot_path") or "")
        snapshot_path = project_dir / snapshot_rel if snapshot_rel else project_dir / ".ai-agent" / "snapshots" / version / "final"
        if snapshot_path.exists() and snapshot_path.is_dir():
            archive_dir = self.data_root / "downloads" / project_id
            archive_dir.mkdir(parents=True, exist_ok=True)
            archive_path = archive_dir / f"{version}.tar.gz"
            with tarfile.open(archive_path, "w:gz") as handle:
                handle.add(snapshot_path, arcname="final")
            return archive_path
        raise KeyError(version)

    def compare_versions(self, project_id: str, from_version: str, to_version: str) -> dict[str, Any]:
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            raise KeyError(project_id)
        src_root = self.repo_root / "src"
        if str(src_root) not in sys.path:
            sys.path.insert(0, str(src_root))
        from ai_engineering_agents.project_versions import ProjectVersionStore

        store = ProjectVersionStore(project_dir)
        manifest = store.load_manifest()
        versions = {str(item.get("version_id", "")): item for item in manifest.get("versions", [])}
        left = versions.get(from_version)
        right = versions.get(to_version)
        if left is None or right is None:
            raise ValueError("Version compare target is missing.")
        left_brief = project_dir / str(left.get("brief_source") or left.get("source") or "")
        right_brief = project_dir / str(right.get("brief_source") or right.get("source") or "")
        left_lines = left_brief.read_text(encoding="utf-8").splitlines() if left_brief.exists() else []
        right_lines = right_brief.read_text(encoding="utf-8").splitlines() if right_brief.exists() else []
        diff_lines = list(
            difflib.unified_diff(
                left_lines,
                right_lines,
                fromfile=from_version,
                tofile=to_version,
                lineterm="",
            )
        )
        additions = sum(1 for line in diff_lines if line.startswith("+") and not line.startswith("+++"))
        removals = sum(1 for line in diff_lines if line.startswith("-") and not line.startswith("---"))
        return {
            "projectId": project_id,
            "fromVersion": from_version,
            "toVersion": to_version,
            "fromEntry": left,
            "toEntry": right,
            "summary": {
                "additions": additions,
                "removals": removals,
                "changed": additions + removals,
            },
            "diff": diff_lines,
        }

    def restore_version(self, project_id: str, version: str) -> dict[str, Any]:
        self.ensure_role({"Owner", "Admin"}, "restore versions")
        project_dir = self._project_dir_by_id(project_id)
        if project_dir is None:
            raise KeyError(project_id)
        src_root = self.repo_root / "src"
        if str(src_root) not in sys.path:
            sys.path.insert(0, str(src_root))
        from ai_engineering_agents.project_versions import ProjectVersionStore

        store = ProjectVersionStore(project_dir)
        restored_from = "filesystem"
        try:
            result = store.restore_version(version)
        except FileNotFoundError:
            version_record = next((item for item in self.versions() if item.get("projectId") == project_id and item.get("version") == version), None)
            archive_key = "" if version_record is None else str(version_record.get("snapshotArchiveObjectKey") or "")
            if not archive_key:
                raise
            extracted_root = self.object_store.extract_snapshot_archive(
                archive_key,
                self.data_root / "restores" / project_id / version,
            )
            if extracted_root is None:
                raise
            final_root = project_dir / "final"
            if final_root.exists():
                shutil.rmtree(final_root)
            shutil.copytree(extracted_root, final_root)
            manifest = store.load_manifest()
            manifest["active_version"] = version
            store.save_manifest(manifest)
            result = {
                "project_root": project_dir.as_posix(),
                "final_root": final_root.as_posix(),
                "active_version": version,
            }
            restored_from = "object_storage"
        self._invalidate_project_cache()
        self.record_audit(
            action="version.restore",
            actor=self.current_actor(),
            project_id=project_id,
            summary=f"Restored {version} into final.",
            details={"version": version},
        )
        self.record_notification(
            kind="version.restored",
            title=f"{project_id}: {version} restored",
            detail=f"{self.current_actor()} restored {version} into final.",
            project_id=project_id,
            severity="warn",
        )
        self.record_approval(
            approval_type="restore_version",
            title=f"{project_id}: {version} restored",
            reason="Restore actions stay visible in governance history.",
            policy="Owner/Admin",
            requested_by=self.current_actor(),
            status="Approved",
            project_id=project_id,
            target_version=version,
            change_summary=f"Restored promoted snapshot {version} into final.",
            testing_status="Uses previously verified snapshot content.",
        )
        self._sync_project_indexes()
        self._invalidate_read_cache()
        return {
            "projectId": project_id,
            "version": version,
            "finalRoot": result.get("final_root", ""),
            "activeVersion": result.get("active_version", version),
            "restoredFrom": restored_from,
            "downloadUrl": f"/api/versions/{project_id}/{version}/download",
        }

    def persist_run(self, record: dict[str, Any]) -> None:
        write_json(self.runs_dir / f"{record['id']}.json", record)
        self.metadata.upsert("runs", str(record["id"]), record)
        self._invalidate_read_cache("runs", "dashboard", "workspace", "versions")

    def append_log(self, run_id: str, line: str) -> None:
        log_path = self.logs_dir / f"{run_id}.log"
        log_path.parent.mkdir(parents=True, exist_ok=True)
        with log_path.open("a", encoding="utf-8") as handle:
            handle.write(line)

    def log_tail(self, run_id: str, lines: int = 30) -> list[str]:
        log_path = self.logs_dir / f"{run_id}.log"
        if not log_path.exists():
            return []
        return log_path.read_text(encoding="utf-8").splitlines()[-lines:]

    def health_summary(self) -> dict[str, Any]:
        filesystem_ok = self.project_root.exists() and self.data_root.exists()
        metadata = self.metadata.health()
        redis_health = self.redis_runtime.health()
        return {
            "web": {"status": "ok"},
            "controlPlane": {"status": "ok"},
            "database": {
                "status": "ok" if metadata["available"] else ("not_configured" if not metadata["configured"] else "degraded"),
                "mode": metadata["mode"],
                "lastError": metadata["lastError"],
            },
            "cache": redis_health,
            "filesystem": {
                "status": "ok" if filesystem_ok else "degraded",
                "projectRoot": self.project_root.as_posix(),
                "workspaceRoot": self.workspace_root.as_posix(),
            },
            "objectStorage": self.object_store.health(),
            "sync": self.sync_posture(),
        }


class SandboxRunner:
    def __init__(self, repo_root: Path, store: RepoStore) -> None:
        self.repo_root = repo_root
        self.store = store
        self.default_mode = os.getenv("AI_AGENT_RUNNER_MODE", "process")
        self.max_active_runs = max(1, int(os.getenv("AI_AGENT_RUNNER_MAX_ACTIVE", "1")))
        self.sandbox_image = os.getenv("AI_AGENT_SANDBOX_IMAGE", "python:3.12-slim")
        self.core_service_url = os.getenv("AI_AGENT_CORE_SERVICE_URL", "").strip()
        self.active_processes: dict[str, subprocess.Popen[str]] = {}
        self.run_queue: queue.Queue[dict[str, Any]] = queue.Queue()
        self.queue_lock = threading.Lock()
        self.queued_run_ids: set[str] = set()
        self.cancelled_run_ids: set[str] = set()
        self.worker_thread = threading.Thread(target=self._worker_loop, name="ai-agent-core-run-worker", daemon=True)
        self.worker_thread.start()

    def health(self) -> dict[str, Any]:
        running_ids = self._active_run_ids()
        queued_runs = self._queued_run_summaries()
        return {
            "status": "ok",
            "defaultMode": self.default_mode,
            "maxActiveRuns": self.max_active_runs,
            "sandboxImage": self.sandbox_image,
            "executionTarget": "ai-agent-core-service" if self.core_service_url else "embedded-control-plane",
            "coreServiceUrl": self.core_service_url,
            "activeRuns": running_ids,
            "activeCount": len(running_ids),
            "queuedRuns": self._queued_run_ids(),
            "queuedCount": len(self._queued_run_ids()),
            "workerAlive": self.worker_thread.is_alive(),
            "queueDetails": queued_runs,
            "activeProjectIds": sorted(
                {
                    str((self.store.run(run_id) or {}).get("projectId", ""))
                    for run_id in running_ids
                    if str((self.store.run(run_id) or {}).get("projectId", "")).strip()
                }
            ),
            "policies": {
                "projectMutualExclusion": True,
                "retryAllowed": True,
                "cancelAllowed": True,
                "maxActiveRuns": self.max_active_runs,
            },
        }

    def start(self, request: RunCreateRequest) -> dict[str, Any]:
        run_id = f"web-run-{uuid.uuid4().hex[:8]}"
        project_path = Path(request.project_dir)
        if not project_path.is_absolute():
            project_path = (self.repo_root / request.project_dir).resolve()
        problem_path = Path(request.problem_file) if request.problem_file else None
        if problem_path and not problem_path.is_absolute():
            problem_path = (self.repo_root / request.problem_file).resolve()
        config_path = Path(request.config_file)
        if not config_path.is_absolute():
            config_path = (self.repo_root / request.config_file).resolve()
        project_id = self.store._project_id_from_location(project_path.as_posix()) or project_path.name
        active_or_queued = self._active_or_queued_project_runs(project_id)
        if active_or_queued:
            raise PermissionError(
                f"Project `{project_id}` already has an active or queued run (`{active_or_queued[0]}`). Cancel or finish it before launching another one."
            )
        self.store.ensure_role({"Owner", "Admin", "Developer"}, "run pipelines")
        if problem_path:
            brief = self.store.project_brief(project_path.name, problem_path.name)
            if brief.get("status") != "published":
                raise PermissionError(f"Brief `{problem_path.name}` must be published before it can be executed.")
        queue_position = len(self._queued_run_ids()) + len(self._active_run_ids()) + 1

        record = {
          "id": run_id,
          "name": f"Manual run for {project_path.name}",
          "workflow": "feature_generation",
          "phase": "Queued",
          "risk": "Medium",
          "status": "Queued",
          "startedAt": human_time(now_iso()),
          "owner": self.store.current_actor(),
          "projectId": project_id,
          "projectDir": project_path.as_posix(),
          "problemFile": problem_path.as_posix() if problem_path else "",
          "configFile": config_path.as_posix(),
          "runnerMode": request.runner_mode or self.default_mode,
          "queuePosition": queue_position,
          "createdAt": now_iso(),
          "briefName": "" if problem_path is None else problem_path.name,
        }
        self.store.persist_run(record)
        self.store.record_audit(
            action="run.launch",
            actor=self.store.current_actor(),
            project_id=project_path.name,
            summary=f"Launched run {run_id}.",
            details={"brief": record.get("briefName", ""), "runnerMode": record["runnerMode"]},
        )
        self.store.record_notification(
            kind="run.launched",
            title=f"{project_path.name}: run queued",
            detail=f"{self.store.current_actor()} launched {record['briefName'] or 'a workflow run'}.",
            project_id=project_path.name,
        )
        self.store.record_approval(
            approval_type="run_pipeline",
            title=f"{project_path.name}: run queued",
            reason="Pipeline launches should be visible in approval history even when policy permits immediate execution.",
            policy="Owner/Admin/Developer",
            requested_by=self.store.current_actor(),
            status="Approved",
            project_id=project_path.name,
            brief_name=str(record.get("briefName") or ""),
            target_version=str(brief.get("targetVersion") if problem_path else ""),
            change_summary=f"Queued pipeline run {run_id} from {record['briefName'] or 'manual selection'}.",
            testing_status="Execution queued; testing status will update after validation.",
        )
        with self.queue_lock:
            self.queued_run_ids.add(run_id)
        self.run_queue.put(record)
        return record

    def retry(self, run_id: str) -> dict[str, Any]:
        self.store.ensure_role({"Owner", "Admin", "Developer"}, "retry runs")
        record = self.store.run(run_id)
        if record is None:
            raise KeyError(run_id)
        payload = RunCreateRequest(
            project_dir=str(record.get("projectDir", "")),
            problem_file=str(record.get("problemFile", "")) or None,
            config_file=str(record.get("configFile", "config/system.mytest.toml")),
            runner_mode=(str(record.get("runnerMode", "")) or None),
        )
        return self.start(payload)

    def cancel(self, run_id: str) -> dict[str, Any]:
        self.store.ensure_role({"Owner", "Admin", "Developer"}, "cancel runs")
        record = self.store.run(run_id)
        if record is None:
            raise KeyError(run_id)
        if record.get("status") in {"Completed", "Failed", "Cancelled"}:
            return record
        queued_run_ids = set(self._queued_run_ids())
        if run_id in queued_run_ids:
            with self.queue_lock:
                self.cancelled_run_ids.add(run_id)
        process = self.active_processes.get(run_id)
        if process is not None and process.poll() is None:
            process.terminate()
        record["status"] = "Cancelled"
        record["phase"] = "Cancelled"
        record["completedAt"] = now_iso()
        self.store.persist_run(record)
        self.store.record_audit(
            action="run.cancel",
            actor=self.store.current_actor(),
            project_id=Path(str(record.get("projectDir", ""))).name,
            summary=f"Cancelled run {run_id}.",
        )
        self.store.record_notification(
            kind="run.cancelled",
            title=f"{run_id} cancelled",
            detail=f"{self.store.current_actor()} cancelled the run before completion.",
            project_id=Path(str(record.get("projectDir", ""))).name,
            severity="warn",
        )
        return record

    def _queued_run_ids(self) -> list[str]:
        with self.queue_lock:
            return sorted(self.queued_run_ids)

    def _active_run_ids(self) -> list[str]:
        return [
            run_id
            for run_id, process in self.active_processes.items()
            if process.poll() is None
        ]

    def _active_or_queued_project_runs(self, project_id: str) -> list[str]:
        if not project_id.strip():
            return []
        conflicting: list[str] = []
        for run in self.store.runs():
            if str(run.get("projectId", "")).strip() != project_id:
                continue
            if str(run.get("status", "")) in {"Queued", "Running"}:
                conflicting.append(str(run.get("id", "")))
        return [item for item in conflicting if item]

    def _queued_run_summaries(self) -> list[dict[str, Any]]:
        summaries: list[dict[str, Any]] = []
        for index, run_id in enumerate(self._queued_run_ids(), start=1):
            run = self.store.run(run_id) or {}
            summaries.append(
                {
                    "id": run_id,
                    "projectId": str(run.get("projectId", "")),
                    "name": str(run.get("name", "")),
                    "status": str(run.get("status", "")),
                    "queuePosition": index,
                    "runnerMode": str(run.get("runnerMode", "")),
                }
            )
        return summaries

    def _mark_queue_complete(self, run_id: str) -> None:
        with self.queue_lock:
            self.queued_run_ids.discard(run_id)
            self.cancelled_run_ids.discard(run_id)

    def _worker_loop(self) -> None:
        while True:
            record = self.run_queue.get()
            try:
                run_id = str(record.get("id", ""))
                if run_id and str((self.store.run(run_id) or {}).get("status", "")) == "Cancelled":
                    continue
                while len(self._active_run_ids()) >= self.max_active_runs:
                    time.sleep(0.1)
                self._execute(record)
            finally:
                run_id = str(record.get("id", ""))
                if run_id:
                    self._mark_queue_complete(run_id)
                self.run_queue.task_done()

    def _command(self, record: dict[str, Any]) -> list[str]:
        base = [
            "python3",
            "main.py",
            "run",
            "--config",
            record["configFile"],
            "--project-dir",
            record["projectDir"],
        ]
        if record.get("problemFile"):
            base.extend(["--problem-file", record["problemFile"]])

        if record["runnerMode"] == "docker":
            return [
                "docker",
                "run",
                "--rm",
                "-v",
                f"{self.repo_root.as_posix()}:/workspace",
                "-w",
                "/workspace",
                self.sandbox_image,
                *base,
            ]
        return base

    def _execute_via_core_service(self, record: dict[str, Any]) -> dict[str, Any]:
        if not self.core_service_url:
            raise RuntimeError("AI_AGENT_CORE service URL is not configured.")
        payload = {
            "project_dir": str(record.get("projectDir", "")),
            "problem_file": str(record.get("problemFile", "")) or None,
            "config_file": str(record.get("configFile", "")),
            "runner_mode": str(record.get("runnerMode", "")) or self.default_mode,
        }
        request = urllib.request.Request(
            f"{self.core_service_url.rstrip('/')}/api/run",
            data=json.dumps(payload).encode("utf-8"),
            headers={"content-type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=3600) as response:
                return json.loads(response.read().decode("utf-8", errors="replace"))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"AI_AGENT_CORE service returned {exc.code}: {body}") from exc
        except urllib.error.URLError as exc:
            raise RuntimeError(f"Unable to reach AI_AGENT_CORE service at {self.core_service_url}: {exc}") from exc

    def _execute(self, record: dict[str, Any]) -> None:
        latest_record = self.store.run(record["id"]) or record
        if latest_record.get("status") == "Cancelled":
            return
        record["status"] = "Running"
        record["phase"] = "Execution"
        record["queuePosition"] = 0
        self.store.persist_run(record)
        process_returncode = 1
        try:
            if self.core_service_url:
                self.store.append_log(record["id"], f"$ {self.core_service_url.rstrip('/')}/api/run\n")
                result = self._execute_via_core_service(record)
                command = [str(item) for item in result.get("command", [])]
                if command:
                    self.store.append_log(record["id"], f"# {' '.join(command)}\n")
                stdout = str(result.get("stdout", ""))
                stderr = str(result.get("stderr", ""))
                if stdout:
                    for line in stdout.splitlines():
                        self.store.append_log(record["id"], f"{line}\n")
                if stderr:
                    for line in stderr.splitlines():
                        self.store.append_log(record["id"], f"{line}\n")
                process_returncode = int(result.get("returncode", 1))
            else:
                command = self._command(record)
                self.store.append_log(record["id"], f"$ {' '.join(command)}\n")
                env = os.environ.copy()
                process = subprocess.Popen(
                    command,
                    cwd=self.repo_root,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    text=True,
                    env=env,
                )
                self.active_processes[record["id"]] = process
                assert process.stdout is not None
                for line in process.stdout:
                    self.store.append_log(record["id"], line)
                process.wait()
                if (self.store.run(record["id"]) or {}).get("status") == "Cancelled":
                    self.active_processes.pop(record["id"], None)
                    return
                process_returncode = process.returncode
        except Exception as exc:
            self.store.append_log(record["id"], f"ERROR: {exc}\n")
            process_returncode = 1
        finally:
            self.active_processes.pop(record["id"], None)

        record["status"] = "Completed" if process_returncode == 0 else "Failed"
        record["phase"] = "Completed" if process_returncode == 0 else "Failed"
        record["completedAt"] = now_iso()
        self.store.persist_run(record)
        if process_returncode == 0 and record.get("briefName"):
            self.store.mark_brief_executed(Path(str(record.get("projectDir", ""))).name, str(record["briefName"]), self.store.current_actor())
        self.store.record_audit(
            action="run.complete" if process_returncode == 0 else "run.failed",
            actor=self.store.current_actor(),
            project_id=Path(str(record.get("projectDir", ""))).name,
            summary=f"Run {record['id']} finished with status {record['status']}.",
            details={"runnerMode": record.get("runnerMode", ""), "coreServiceUrl": self.core_service_url},
        )
        self.store.record_notification(
            kind="run.completed" if process_returncode == 0 else "run.failed",
            title=f"{record['id']} {record['status'].lower()}",
            detail=f"The runtime finished {record['id']} with status {record['status']}.",
            project_id=Path(str(record.get("projectDir", ""))).name,
            severity="warn" if process_returncode != 0 else "info",
        )


DEFAULT_REPO_ROOT = Path(__file__).resolve()
for _ in range(6):
    if DEFAULT_REPO_ROOT.parent == DEFAULT_REPO_ROOT:
        break
    DEFAULT_REPO_ROOT = DEFAULT_REPO_ROOT.parent

REPO_ROOT = Path(os.getenv("AI_AGENT_REPO_ROOT") or DEFAULT_REPO_ROOT)
DATA_ROOT = Path(os.getenv("AI_AGENT_CONTROL_PLANE_DATA") or (Path(__file__).resolve().parents[1] / "data"))
STORE = RepoStore(REPO_ROOT, DATA_ROOT)
RUNNER = SandboxRunner(REPO_ROOT, STORE)

app = FastAPI(title="AI-Agent Control Plane", version="0.1.0")
allowed_origins = [
    item.strip()
    for item in (os.getenv("AI_AGENT_ALLOWED_ORIGINS") or "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if item.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def api_authentication(request: Request, call_next):
    if request.method == "OPTIONS":
        return await call_next(request)
    if request.url.path == "/health" or request.url.path == "/api/session/login":
        return await call_next(request)
    if request.url.path.startswith("/api"):
        service_token = None
        try:
            internal_token = request.headers.get(AUTH_HEADER_NAME, "")
            if STORE.is_internal_service_token(internal_token):
                service_token = SERVICE_AUTH_CONTEXT.set(True)
            STORE.validate_api_request(request)
            return await call_next(request)
        except PermissionError as exc:
            return JSONResponse(status_code=401, content={"detail": str(exc)})
        except RuntimeError as exc:
            return JSONResponse(status_code=503, content={"detail": str(exc)})
        finally:
            if service_token is not None:
                SERVICE_AUTH_CONTEXT.reset(service_token)
    return await call_next(request)


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "repoRoot": str(REPO_ROOT),
        "platformHealth": STORE.health_summary(),
        "runner": RUNNER.health(),
    }


@app.get("/api/session")
def session() -> dict[str, Any]:
    try:
        return {"session": STORE.session_record_for_auth()}
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/api/session/login")
def session_login(payload: SessionLoginRequest, response: Response) -> dict[str, Any]:
    try:
        session = STORE.authenticate(payload.username, payload.password)
        response.set_cookie(
            AUTH_COOKIE_NAME,
            STORE.issue_session_token(session),
            httponly=True,
            secure=False,
            samesite="lax",
            max_age=AUTH_TOKEN_TTL_SECONDS,
            path="/",
        )
        return {"session": session}
    except (KeyError, ValueError, PermissionError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/api/session/logout")
def session_logout(response: Response) -> dict[str, Any]:
    try:
        session = STORE.clear_session()
        response.delete_cookie(AUTH_COOKIE_NAME, path="/")
        return {"session": session}
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/account")
def account() -> dict[str, Any]:
    try:
        return STORE.account_summary()
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/accounts")
def accounts() -> list[dict[str, Any]]:
    return STORE.list_accounts()


@app.post("/api/accounts", status_code=201)
def create_account(payload: AccountCreateRequest) -> dict[str, Any]:
    try:
        return {"account": STORE.create_account(payload)}
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.patch("/api/accounts/{username}")
def update_account(username: str, payload: AccountUpdateRequest) -> dict[str, Any]:
    try:
        return {"account": STORE.update_account(username, payload)}
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Account not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/accounts/{username}/password")
def update_account_password(username: str, payload: AccountPasswordRequest) -> dict[str, Any]:
    try:
        return {"account": STORE.set_account_password(username, payload.password)}
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Account not found") from exc


@app.get("/api/dashboard")
def dashboard() -> dict[str, Any]:
    return STORE.dashboard()


@app.get("/api/workspaces")
def workspaces() -> list[dict[str, Any]]:
    return [
        {
            "id": "core-runtime",
            "name": "Engineering Factory / Core Runtime",
            "projects": len(STORE.projects()),
            "runs": len(STORE.runs()),
        }
    ]


@app.get("/api/catalogs")
def catalogs() -> dict[str, Any]:
    return STORE.catalogs()


@app.get("/api/workspace")
def workspace() -> dict[str, Any]:
    return STORE.workspace()


@app.get("/api/projects")
def projects() -> list[dict[str, Any]]:
    return STORE.projects()


@app.post("/api/projects/analyze")
def analyze_project(payload: ProjectIntakeAnalyzeRequest) -> dict[str, Any]:
    try:
        return {"analysis": STORE.analyze_project_intake(payload)}
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/projects", status_code=201)
def create_project(payload: ProjectCreateRequest) -> dict[str, Any]:
    try:
        project_record = STORE.create_project(payload)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"project": project_record}


@app.post("/api/projects/register", status_code=201)
def register_project(payload: ProjectRegisterRequest) -> dict[str, Any]:
    try:
        project_record = STORE.register_project(payload)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"project": project_record}


@app.get("/api/projects/{project_id}")
def project(project_id: str) -> dict[str, Any]:
    project_record = STORE.project(project_id)
    if not project_record:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"project": project_record}


@app.get("/api/projects/{project_id}/context")
def project_context(project_id: str) -> dict[str, Any]:
    try:
        return STORE.project_context(project_id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/projects/{project_id}/refresh-memory")
def refresh_project_memory(project_id: str) -> dict[str, Any]:
    try:
        return STORE.refresh_project_memory(project_id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/projects/{project_id}/change-summary")
def project_change_summary(project_id: str) -> dict[str, Any]:
    try:
        return STORE.project_change_summary(project_id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/projects/{project_id}/auto-refresh")
def auto_refresh_project_memory(project_id: str) -> dict[str, Any]:
    try:
        return STORE.auto_refresh_project_memory(project_id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/projects/{project_id}/delivery-evidence")
def project_delivery_evidence(project_id: str) -> list[dict[str, Any]]:
    project_record = STORE.project(project_id)
    if not project_record:
        raise HTTPException(status_code=404, detail="Project not found")
    return STORE.project_delivery_evidence(project_id)


@app.get("/api/projects/{project_id}/structure")
def project_structure(project_id: str) -> dict[str, Any]:
    project_record = STORE.project(project_id)
    if not project_record:
        raise HTTPException(status_code=404, detail="Project not found")
    return STORE.project_structure(project_id)


@app.get("/api/projects/{project_id}/file")
def project_file(project_id: str, path: str) -> dict[str, Any]:
    project_record = STORE.project(project_id)
    if not project_record:
        raise HTTPException(status_code=404, detail="Project not found")
    try:
        return STORE.project_file_preview(project_id, path)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/projects/{project_id}/artifacts")
def project_artifacts(project_id: str) -> list[dict[str, Any]]:
    project_record = STORE.project(project_id)
    if not project_record:
        raise HTTPException(status_code=404, detail="Project not found")
    return STORE.artifacts(project_id)


@app.get("/api/projects/{project_id}/briefs")
def project_briefs(project_id: str) -> list[dict[str, Any]]:
    project_record = STORE.project(project_id)
    if not project_record:
        raise HTTPException(status_code=404, detail="Project not found")
    return STORE.project_briefs(project_id)


@app.post("/api/projects/{project_id}/briefs", status_code=201)
def create_project_brief(project_id: str, payload: BriefCreateRequest) -> dict[str, Any]:
    try:
        brief = STORE.create_brief(project_id, payload)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"brief": brief}


@app.get("/api/projects/{project_id}/briefs/diff")
def project_brief_diff(project_id: str, from_brief: str, to_brief: str) -> dict[str, Any]:
    try:
        payload = STORE.brief_diff(project_id, from_brief, to_brief)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return payload


@app.get("/api/projects/{project_id}/briefs/{brief_name}")
def project_brief(project_id: str, brief_name: str) -> dict[str, Any]:
    try:
        brief = STORE.project_brief(project_id, brief_name)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return {"brief": brief}


@app.put("/api/projects/{project_id}/briefs/{brief_name}")
def update_project_brief(project_id: str, brief_name: str, payload: BriefUpdateRequest) -> dict[str, Any]:
    try:
        brief = STORE.update_brief(project_id, brief_name, payload.content)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"brief": brief}


@app.post("/api/projects/{project_id}/briefs/{brief_name}/publish")
def publish_project_brief(project_id: str, brief_name: str, payload: BriefPublishRequest) -> dict[str, Any]:
    try:
        actor = payload.actor or STORE.current_actor()
        brief = STORE.publish_brief(project_id, brief_name, actor)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"brief": brief}


@app.post("/api/projects/{project_id}/briefs/{brief_name}/submit-review")
def submit_project_brief_review(project_id: str, brief_name: str, payload: BriefReviewRequest) -> dict[str, Any]:
    try:
        actor = payload.actor or STORE.current_actor()
        brief = STORE.submit_brief_for_review(project_id, brief_name, actor)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"brief": brief}


@app.get("/api/projects/{project_id}/audit")
def project_audit(project_id: str) -> list[dict[str, Any]]:
    project_record = STORE.project(project_id)
    if not project_record:
        raise HTTPException(status_code=404, detail="Project not found")
    return STORE.audit(project_id)


@app.get("/api/runs")
def runs() -> list[dict[str, Any]]:
    return STORE.runs()


@app.get("/api/runner/health")
def runner_health() -> dict[str, Any]:
    return RUNNER.health()


@app.post("/api/runs", status_code=202)
def create_run(payload: RunCreateRequest) -> dict[str, Any]:
    try:
        record = RUNNER.start(payload)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"run": record}


@app.post("/api/runs/{run_id}/retry", status_code=202)
def retry_run(run_id: str) -> dict[str, Any]:
    try:
        record = RUNNER.retry(run_id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Run not found") from exc
    return {"run": record}


@app.post("/api/runs/{run_id}/cancel")
def cancel_run(run_id: str) -> dict[str, Any]:
    try:
        record = RUNNER.cancel(run_id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Run not found") from exc
    return {"run": record}


@app.get("/api/runs/{run_id}")
def run_detail(run_id: str) -> dict[str, Any]:
    detail = STORE.run_detail(run_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Run not found")
    return detail


@app.get("/api/runs/{run_id}/events")
async def run_events(run_id: str) -> StreamingResponse:
    async def event_stream():
        while True:
            detail = STORE.run_detail(run_id)
            if not detail:
                yield "event: error\ndata: {\"message\":\"run not found\"}\n\n"
                return
            yield f"data: {json.dumps(detail)}\n\n"
            run_record = detail.get("run") or {}
            if run_record.get("status") in {"Completed", "Failed"}:
                return
            await asyncio.sleep(1.5)

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.get("/api/approvals")
def approvals() -> list[dict[str, Any]]:
    return STORE.approvals()


@app.get("/api/approvals/{approval_id}")
def approval_detail(approval_id: str) -> dict[str, Any]:
    try:
        return STORE.approval_detail(approval_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Approval not found") from exc


@app.post("/api/approvals/{approval_id}")
def approval_decision(approval_id: str, payload: ApprovalDecisionRequest) -> dict[str, Any]:
    try:
        actor = payload.actor or STORE.current_actor()
        updated = STORE.set_approval(approval_id, payload.decision, actor)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Approval not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"approval": updated}


@app.get("/api/memory")
def memory() -> list[dict[str, Any]]:
    return STORE.memory()


@app.get("/api/memory/search")
def memory_search(q: str, limit: int = 8) -> list[dict[str, Any]]:
    return STORE.memory_search(q, limit)


@app.get("/api/notifications")
def notifications() -> list[dict[str, Any]]:
    return STORE.notifications()


@app.get("/api/versions")
def versions() -> list[dict[str, Any]]:
    return STORE.versions()


@app.get("/api/versions/{project_id}/{version}")
def version_detail(project_id: str, version: str) -> dict[str, Any]:
    try:
        return STORE.version_detail(project_id, version)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Version not found") from exc


@app.post("/api/versions/restore")
def restore_version(payload: VersionRestoreRequest) -> dict[str, Any]:
    try:
        result = STORE.restore_version(payload.project_id, payload.version)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"restore": result}


@app.get("/api/versions/{project_id}/{version}/download")
def download_version_snapshot(project_id: str, version: str) -> FileResponse:
    try:
        target = STORE.version_download_path(project_id, version)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Version snapshot not found") from exc
    return FileResponse(target, filename=target.name, media_type="application/gzip")


@app.get("/api/artifacts")
def artifacts() -> list[dict[str, Any]]:
    return STORE.artifacts()


@app.get("/api/artifacts/{artifact_id}")
def artifact_detail(artifact_id: str) -> dict[str, Any]:
    try:
        return STORE.artifact_detail(artifact_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Artifact not found") from exc


@app.get("/api/artifacts/{artifact_id}/download")
def download_artifact(artifact_id: str) -> FileResponse:
    try:
        target = STORE.artifact_download_path(artifact_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Artifact not found") from exc
    return FileResponse(target, filename=target.name)


@app.get("/api/storage/health")
def storage_health() -> dict[str, Any]:
    return {
        "database": STORE.metadata_health(),
        "objectStorage": STORE.object_store.health(),
        "sync": STORE.sync_posture(),
    }


@app.get("/api/audit")
def audit(project_id: str | None = None) -> list[dict[str, Any]]:
    return STORE.audit(project_id)


@app.get("/api/versions/compare")
def compare_versions(project_id: str, from_version: str, to_version: str) -> dict[str, Any]:
    try:
        return STORE.compare_versions(project_id, from_version, to_version)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Project not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
