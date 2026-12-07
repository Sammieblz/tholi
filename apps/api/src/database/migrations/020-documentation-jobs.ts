import { organizationPilot } from "./018-organization-pilot";
import { extendFileFunctions } from "./010-saved-data";

export const documentationJobs = `
CREATE TABLE tholi.organization_crawls (
 workspace_id uuid NOT NULL, id uuid NOT NULL, account_id uuid NOT NULL,
 input jsonb NOT NULL CHECK(jsonb_typeof(input)='object' AND octet_length(input::text)<4096),
 checkpoint jsonb NOT NULL CHECK(jsonb_typeof(checkpoint)='object' AND octet_length(checkpoint::text)<=131072),
 source_ids uuid[] NOT NULL DEFAULT '{}',
 expires_at timestamptz NOT NULL DEFAULT now()+interval '90 days',
 PRIMARY KEY(workspace_id,id),
 FOREIGN KEY(workspace_id,id) REFERENCES tholi.jobs(workspace_id,id) ON DELETE CASCADE,
 CHECK(cardinality(source_ids)<=8)
);
ALTER TABLE tholi.organization_crawls ENABLE ROW LEVEL SECURITY;
CREATE POLICY organization_crawl_read ON tholi.organization_crawls FOR SELECT
 USING(tholi.organization_access(workspace_id) AND account_id=tholi.actor_account_id());
CREATE POLICY organization_crawl_insert ON tholi.organization_crawls FOR INSERT
 WITH CHECK(tholi.organization_access(workspace_id) AND account_id=tholi.actor_account_id()
   AND tholi.current_member_role(workspace_id) IN('owner','admin'));

-- Both direct imports and fenced workers use one bounded source-write owner.
CREATE FUNCTION tholi.store_organization_source(workspace uuid, document jsonb, chunks jsonb) RETURNS jsonb
 LANGUAGE plpgsql SET search_path=pg_catalog AS $$
 DECLARE existing jsonb; source_count integer; source_bytes bigint;
 BEGIN
  IF NOT tholi.organization_access(workspace) OR tholi.current_member_role(workspace) NOT IN('owner','admin')
    OR NOT EXISTS(SELECT FROM tholi.organization_policies WHERE workspace_id=workspace
      AND policy->'allowedOrigins' ? (document->>'origin')) THEN
    RAISE EXCEPTION 'The organization import is unavailable.' USING ERRCODE='42501';
  END IF;
  SELECT s.metadata INTO existing FROM tholi.organization_knowledge_sources s
    WHERE s.workspace_id=workspace AND s.metadata->>'origin'=document->>'origin'
      AND s.metadata->>'title'=document->>'title' AND s.metadata->>'sha256'=document->>'sha256'
      AND s.metadata->>'sourceUrl' IS NOT DISTINCT FROM document->>'sourceUrl'
      AND s.deleted_at IS NULL AND s.expires_at>clock_timestamp() LIMIT 1;
  IF existing IS NOT NULL THEN RETURN existing; END IF;
  SELECT count(*),COALESCE(sum(pg_column_size(s.chunks)),0) INTO source_count,source_bytes
    FROM tholi.organization_knowledge_sources s WHERE s.workspace_id=workspace AND s.deleted_at IS NULL;
  IF source_count>=100 OR source_bytes+octet_length(chunks::text)>10485760 THEN
    RAISE EXCEPTION 'The organization source limit was reached.' USING ERRCODE='P4406';
  END IF;
  INSERT INTO tholi.organization_knowledge_sources(workspace_id,id,revision,metadata,chunks)
    VALUES(workspace,(document->>'id')::uuid,1,document,chunks);
  INSERT INTO tholi.security_audit(account_id,workspace_id,subject_id,kind,details)
    VALUES(tholi.actor_account_id(),workspace,(document->>'id')::uuid,'organization.source.changed','{}');
  RETURN document;
 END $$;
REVOKE ALL ON FUNCTION tholi.store_organization_source(uuid,jsonb,jsonb) FROM PUBLIC;

-- A worker receives only its exact live job, never organization table grants.
CREATE FUNCTION tholi.organization_crawl_step(workspace uuid,actor uuid,job uuid,fence uuid,
 expected integer,next_state jsonb,metadata jsonb,chunks jsonb) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
 DECLARE current tholi.organization_crawls; source jsonb;
 BEGIN
  IF tholi.actor_account_id() IS DISTINCT FROM actor OR tholi.actor_workspace_id() IS DISTINCT FROM workspace THEN
    RAISE EXCEPTION 'The crawl actor changed.' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM tholi.accounts WHERE id=actor AND status='active' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'The crawl actor is unavailable.' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM tholi.workspaces WHERE id=workspace FOR UPDATE;
  IF NOT tholi.organization_access(workspace) OR tholi.current_member_role(workspace) NOT IN('owner','admin') THEN
    RAISE EXCEPTION 'The organization crawl is unavailable.' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM tholi.jobs WHERE workspace_id=workspace AND id=job AND account_id=actor
    AND kind='organization.documentation-crawl' AND version=1 AND status='running' AND claim_token=fence
    AND cancel_requested_at IS NULL AND lease_expires_at>clock_timestamp() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'The crawl lease expired.' USING ERRCODE='40001'; END IF;
  SELECT * INTO current FROM tholi.organization_crawls WHERE workspace_id=workspace AND id=job
    AND account_id=actor AND expires_at>clock_timestamp() FOR UPDATE;
  IF current.id IS NULL OR NOT EXISTS(SELECT FROM tholi.organization_policies WHERE workspace_id=workspace
    AND policy->'allowedOrigins' ? (current.input->>'origin')) THEN
    RAISE EXCEPTION 'The crawl is unavailable.' USING ERRCODE='42501'; END IF;
  IF next_state IS NOT NULL THEN
    IF expected IS NULL OR (current.checkpoint->>'revision')::integer<>expected
      OR (next_state->>'revision')::integer<>expected+1
      OR (next_state->>'pages')::integer NOT BETWEEN 0 AND 8
      OR jsonb_array_length(next_state->'visited')>128 OR jsonb_array_length(next_state->'frontier')>64
      OR octet_length(next_state::text)>131072 THEN
      RAISE EXCEPTION 'The crawl checkpoint changed.' USING ERRCODE='40001'; END IF;
    IF metadata IS NOT NULL THEN
      IF metadata->>'origin' IS DISTINCT FROM current.input->>'origin' THEN
        RAISE EXCEPTION 'The crawl source is outside its scope.' USING ERRCODE='23514'; END IF;
      source:=tholi.store_organization_source(workspace,metadata,chunks);
      IF NOT (source->>'id')::uuid=ANY(current.source_ids) THEN
        current.source_ids:=array_append(current.source_ids,(source->>'id')::uuid); END IF;
    END IF;
    UPDATE tholi.organization_crawls SET checkpoint=next_state,source_ids=current.source_ids
      WHERE workspace_id=workspace AND id=job;
    current.checkpoint:=next_state;
  END IF;
  RETURN jsonb_build_object('input',current.input,'checkpoint',current.checkpoint,'sourceIds',to_jsonb(current.source_ids));
 END $$;
REVOKE ALL ON FUNCTION tholi.organization_crawl_step(uuid,uuid,uuid,uuid,integer,jsonb,jsonb,jsonb) FROM PUBLIC;
${extendFileFunctions(
  organizationPilot,
  ["prune_organization_content"],
  [
    [
      "batch:=LEAST(batch,100);",
      `batch:=LEAST(batch,100);
 DELETE FROM tholi.organization_crawls c WHERE (c.workspace_id,c.id) IN(
   SELECT p.workspace_id,p.id FROM tholi.organization_crawls p JOIN tholi.accounts a ON a.id=p.account_id
   JOIN tholi.workspaces w ON w.id=p.workspace_id JOIN tholi.accounts owner ON owner.id=w.owner_account_id
   WHERE p.expires_at<=clock_timestamp() OR a.status IN('deletion_pending','deleted')
     OR owner.status IN('deletion_pending','deleted')
   ORDER BY p.expires_at LIMIT batch);`,
    ],
  ],
)}
`;
