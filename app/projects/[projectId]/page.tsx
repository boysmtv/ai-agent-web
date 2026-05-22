import { ProjectBootstrap } from "../../_components/project-bootstrap";
import { ProjectDetailSurface } from "../../_components/project-detail-surface";
import {
  getArtifacts,
  getAudit,
  getProjectChangeSummary,
  getProject,
  getProjectBriefs,
  getProjectContext,
  getProjectDeliveryEvidence,
  getRunnerHealth,
  getProjectStructure,
  getRuns,
  getVersions,
} from "../../_lib/control-plane";
import { requireSession } from "../../_lib/session";

type PageProps = {
  params: {
    projectId: string;
  };
  searchParams?: {
    tab?: string;
  };
};

export default async function ProjectDetailPage({ params, searchParams }: PageProps) {
  await requireSession();
  const [project, versions, artifacts, briefs, auditEntries, runs, deliveryEvidence, structure, projectContext, changeSummary, runnerHealth] = await Promise.all([
    getProject(params.projectId),
    getVersions(),
    getArtifacts(params.projectId),
    getProjectBriefs(params.projectId),
    getAudit(params.projectId),
    getRuns(),
    getProjectDeliveryEvidence(params.projectId),
    getProjectStructure(params.projectId),
    getProjectContext(params.projectId),
    getProjectChangeSummary(params.projectId),
    getRunnerHealth(),
  ]);

  if (!project) {
    return <ProjectBootstrap projectId={params.projectId} />;
  }

  return (
    <ProjectDetailSurface
      project={project}
      versions={versions}
      artifacts={artifacts}
      briefs={briefs}
      auditEntries={auditEntries}
      runs={runs}
      deliveryEvidence={deliveryEvidence}
      structure={structure}
      projectContext={projectContext}
      changeSummary={changeSummary}
      runnerHealth={runnerHealth}
      activeTab={searchParams?.tab}
    />
  );
}
