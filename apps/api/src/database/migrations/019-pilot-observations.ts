// Publication-history retention removes its pilot evidence in the same transaction.
export const pilotObservations = `
CREATE TABLE tholi.organization_pilot_observations (
  workspace_id uuid NOT NULL, id uuid NOT NULL, revision bigint NOT NULL, attempt_id uuid NOT NULL,
  engagement text NOT NULL CHECK (engagement IN ('unseen','viewed','followed')),
  outcome text NOT NULL CHECK (outcome IN ('unverified','abandoned','destination-record','destination-state')),
  stale boolean NOT NULL,
  PRIMARY KEY (workspace_id,attempt_id),
  FOREIGN KEY (workspace_id,id,revision)
    REFERENCES tholi.organization_workflow_versions(workspace_id,id,revision) ON DELETE CASCADE
);
CREATE INDEX pilot_observation_publication ON tholi.organization_pilot_observations(workspace_id,id,revision);
ALTER TABLE tholi.organization_pilot_observations ENABLE ROW LEVEL SECURITY;
CREATE POLICY pilot_observer_read ON tholi.organization_pilot_observations FOR SELECT
  USING (tholi.organization_access(workspace_id));
CREATE POLICY pilot_observer_write ON tholi.organization_pilot_observations FOR INSERT
  WITH CHECK (tholi.organization_access(workspace_id) AND tholi.current_member_role(workspace_id) IN ('owner','admin')
    AND EXISTS (SELECT FROM tholi.organization_workflow_versions v WHERE v.workspace_id=organization_pilot_observations.workspace_id
      AND v.id=organization_pilot_observations.id AND v.revision=organization_pilot_observations.revision AND v.action='publish'));
`;
